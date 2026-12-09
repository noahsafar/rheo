import { useState } from 'react';
import { useLab } from '../App.jsx';
import { suggestions, guessOwner, fmtDate, CATEGORY } from '../record.js';
import { CategorySelect, MemberSelect } from './bits.jsx';
import { digestMailto } from '../outputs.js';

export default function Digest() {
  const { lab, me, act, busy } = useLab();
  const [edits, setEdits] = useState({}); // fileId -> { req, owner }
  const items = lab.inventions.flatMap((inv) => suggestions(lab, inv, 12).map((s) => ({ ...s, inv, invTitle: inv.title })));
  // One file can suggest itself for two inventions; show it once, under the stronger match.
  const seen = new Set();
  const list = items.sort((a, b) => b.score - a.score).filter((s) => !seen.has(s.file.id) && seen.add(s.file.id));
  const meEmail = lab.members.find((m) => m.id === me.id)?.email || me.email;

  const decide = (s, status) => {
    const e = edits[s.file.id] || {};
    return act((l) => {
      l.matches[s.inv.id] = l.matches[s.inv.id] || {};
      l.matches[s.inv.id][s.file.id] = {
        status,
        req: e.req || s.req,
        owner: e.owner !== undefined ? e.owner : guessOwner(s.file, l.members),
        by: me.id,
        at: new Date().toISOString(),
      };
      return l;
    }, status === 'confirmed' ? `confirmed ${s.file.name} for ${s.inv.title}` : null);
  };

  const confirmAll = () =>
    act((l) => {
      for (const s of list) {
        const e = edits[s.file.id] || {};
        l.matches[s.inv.id] = l.matches[s.inv.id] || {};
        l.matches[s.inv.id][s.file.id] = { status: 'confirmed', req: e.req || s.req, owner: e.owner !== undefined ? e.owner : guessOwner(s.file, l.members), by: me.id, at: new Date().toISOString() };
      }
      return l;
    }, `confirmed ${list.length} records`);

  return (
    <div className="page">
      <div className="page-head with-action">
        <div>
          <h1>This week's digest</h1>
          <p className="muted">Files Rheo thinks belong to an invention. Nothing joins the record until someone confirms it. Fix the type or the person if Rheo guessed wrong.</p>
        </div>
        {list.length > 0 && (
          <a className="btn small" href={digestMailto({ lab, items: list, to: meEmail, appUrl: location.origin + location.pathname })}>
            Email this digest
          </a>
        )}
      </div>

      {lab.inventions.length === 0 ? (
        <div className="callout">
          <p>Name an invention first, so Rheo knows what to look for.</p>
          <a className="btn primary" href="#/new">Name an invention</a>
        </div>
      ) : list.length === 0 ? (
        <div className="callout done">
          <p><b>All caught up.</b> {lab.files.length ? 'No new files match your inventions. Connect more folders, or add keywords to an invention, to find more.' : 'Connect your files so Rheo has something to look through.'}</p>
          <div className="row">
            {lab.inventions.map((inv) => (
              <a key={inv.id} className="btn" href={`#/inv/${inv.id}`}>See {inv.title}</a>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className="small muted">{list.length} to review · about {Math.max(1, Math.round(list.length / 2.5))} minutes</p>
          <ul className="digest">
            {list.map((s) => {
              const e = edits[s.file.id] || {};
              const owner = e.owner !== undefined ? e.owner : guessOwner(s.file, lab.members);
              return (
                <li key={s.inv.id + s.file.id} className="digest-item">
                  <div className="digest-main">
                    <div className="file-name">
                      {s.file.webUrl ? <a href={s.file.webUrl} target="_blank" rel="noreferrer">{s.file.name}</a> : s.file.name}
                    </div>
                    <div className="muted small">
                      {s.file.folder || 'Top folder'} · {fmtDate(s.file.modified)}
                      {s.file.author ? ` · ${s.file.author}` : ''}
                    </div>
                    <div className="small why">
                      For <b>{s.invTitle}</b>: {s.why.join(', and ')}. Looks like: {CATEGORY[e.req || s.req]}.
                    </div>
                  </div>
                  <div className="digest-edit">
                    <CategorySelect value={e.req || s.req} onChange={(v) => setEdits({ ...edits, [s.file.id]: { ...e, req: v } })} />
                    <MemberSelect members={lab.members} value={owner} onChange={(v) => setEdits({ ...edits, [s.file.id]: { ...e, owner: v } })} />
                  </div>
                  <div className="digest-actions">
                    <button className="btn primary small" disabled={busy} onClick={() => decide(s, 'confirmed')}>Confirm</button>
                    <button className="btn quiet small" disabled={busy} onClick={() => decide(s, 'skipped')}>Not this</button>
                  </div>
                </li>
              );
            })}
          </ul>
          {list.length > 1 && (
            <div className="row end">
              <button className="btn" disabled={busy} onClick={confirmAll}>Confirm all {list.length}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
