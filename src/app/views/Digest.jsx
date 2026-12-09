import { useMemo, useState } from 'react';
import { useLab } from '../App.jsx';
import { allSuggestions, guessOwner, fmtDate, CATEGORY } from '../record.js';
import { CategorySelect, MemberSelect } from './bits.jsx';
import { digestMailto } from '../outputs.js';

const BATCH = 12;

export default function Digest() {
  const { lab, me, act, busy } = useLab();
  const [edits, setEdits] = useState({}); // fileId -> { req, owner }
  const [justDone, setJustDone] = useState(0);
  const all = useMemo(() => allSuggestions(lab), [lab.files, lab.inventions, lab.matches]);
  const list = all.slice(0, BATCH);
  const rest = all.slice(BATCH);
  const meEmail = lab.members.find((m) => m.id === me.id)?.email || me.email;
  const confirmedTotal = Object.values(lab.matches || {}).reduce((n, m) => n + Object.values(m).filter((x) => x.status === 'confirmed').length, 0);

  // The rest, grouped by invention and folder, so a whole folder can be settled at once.
  const groups = useMemo(() => {
    const g = new Map();
    for (const s of rest) {
      const key = s.inv.id + '|' + s.file.folder;
      if (!g.has(key)) g.set(key, { key, inv: s.inv, folder: s.file.folder, items: [] });
      g.get(key).items.push(s);
    }
    return [...g.values()].sort((a, b) => b.items.length - a.items.length);
  }, [rest]);

  const record = (l, s, status) => {
    const e = edits[s.file.id] || {};
    l.matches[s.inv.id] = l.matches[s.inv.id] || {};
    l.matches[s.inv.id][s.file.id] = {
      status,
      req: e.req || s.req,
      owner: e.owner !== undefined ? e.owner : guessOwner(s.file, l.members),
      by: me.id,
      at: new Date().toISOString(),
    };
  };

  const decide = async (items, status, note) => {
    await act((l) => {
      for (const s of items) record(l, s, status);
      return l;
    }, status === 'confirmed' ? note : null);
    if (status === 'confirmed') setJustDone((n) => n + items.length);
  };

  return (
    <div className="page">
      <div className="page-head with-action">
        <div>
          <h1>This week's digest</h1>
          <p className="muted">Files Rheo thinks belong to an invention. Nothing joins the record until a person confirms it. If Rheo guessed the type or the person wrong, fix it before you confirm.</p>
        </div>
        {list.length > 0 && (
          <a className="btn small" href={digestMailto({ lab, items: all, to: meEmail, appUrl: location.origin + location.pathname })}>
            Email this digest
          </a>
        )}
      </div>

      {lab.inventions.length === 0 ? (
        <div className="callout">
          <p>Name an invention first, so Rheo knows what to look for.</p>
          <a className="btn primary" href="#/new">Name an invention</a>
        </div>
      ) : lab.files.length === 0 ? (
        <div className="callout">
          <p>Connect your lab's files so Rheo has something to look through.</p>
          <a className="btn primary" href="#/connect">Connect files</a>
        </div>
      ) : all.length === 0 ? (
        <div className="callout done" role="status">
          <p>
            <b>All caught up.</b>{' '}
            {confirmedTotal
              ? `${confirmedTotal.toLocaleString()} record${confirmedTotal === 1 ? '' : 's'} confirmed so far. Rheo will suggest more when new files appear.`
              : 'No files match your inventions yet. Add words or folders to an invention to help Rheo find its files.'}
          </p>
          <div className="row">
            {lab.inventions.map((inv) => (
              <a key={inv.id} className="btn" href={`#/inv/${inv.id}`}>See {inv.title}</a>
            ))}
          </div>
        </div>
      ) : (
        <>
          <p className="small muted" role="status">
            {all.length.toLocaleString()} to review{all.length > BATCH ? `, best ${BATCH} first` : ''} · about {Math.max(1, Math.round(list.length / 2.5))} minute{list.length > 3 ? 's' : ''}
            {justDone > 0 ? ` · ${justDone.toLocaleString()} confirmed just now` : ''}
          </p>
          <ul className="digest">
            {list.map((s) => {
              const e = edits[s.file.id] || {};
              const owner = e.owner !== undefined ? e.owner : guessOwner(s.file, lab.members);
              return (
                <li key={s.file.id} className="digest-item">
                  <div className="digest-main">
                    <div className="file-name">
                      {s.file.webUrl ? <a href={s.file.webUrl} target="_blank" rel="noreferrer">{s.file.name}</a> : s.file.name}
                    </div>
                    <div className="muted small">
                      {s.file.folder || 'Top folder'} · {fmtDate(s.file.modified)}
                      {s.file.author ? ` · ${s.file.author}` : ''}
                    </div>
                    <div className="small why">
                      For <b>{s.inv.title}</b>: {s.why.join(', and ')}.
                    </div>
                  </div>
                  <div className="digest-edit">
                    <label>
                      <span className="sr">What {s.file.name} shows</span>
                      <CategorySelect value={e.req || s.req} onChange={(v) => setEdits({ ...edits, [s.file.id]: { ...e, req: v } })} />
                    </label>
                    <label>
                      <span className="sr">Who made {s.file.name}</span>
                      <MemberSelect members={lab.members} value={owner} onChange={(v) => setEdits({ ...edits, [s.file.id]: { ...e, owner: v } })} />
                    </label>
                  </div>
                  <div className="digest-actions">
                    <button className="btn primary small" disabled={busy} onClick={() => decide([s], 'confirmed', `confirmed ${s.file.name} for ${s.inv.title}`)} aria-label={`Confirm ${s.file.name}`}>Confirm</button>
                    <button className="btn quiet small" disabled={busy} onClick={() => decide([s], 'skipped')} aria-label={`${s.file.name} does not belong`}>Not this</button>
                  </div>
                </li>
              );
            })}
          </ul>
          {list.length > 1 && (
            <div className="row end">
              <button className="btn" disabled={busy} onClick={() => decide(list, 'confirmed', `confirmed ${list.length} records`)}>
                Confirm {list.length === all.length ? `all ${list.length}` : `these ${list.length}`}
              </button>
            </div>
          )}

          {groups.length > 0 && (
            <section className="card">
              <h2>{rest.length.toLocaleString()} more, by folder</h2>
              <p className="muted small">Settle a whole folder at once when you know what is in it. Rheo fills in the type and the person from each file's name; you can change them later on the invention's page.</p>
              <ul className="folder-groups">
                {groups.slice(0, 30).map((g) => (
                  <li key={g.key}>
                    <div>
                      <b>{g.folder || 'Top folder'}</b>
                      <div className="muted small">
                        {g.items.length.toLocaleString()} file{g.items.length === 1 ? '' : 's'} for {g.inv.title} · e.g. {g.items.slice(0, 2).map((s) => s.file.name).join(', ')}
                      </div>
                    </div>
                    <div className="row">
                      <button className="btn small" disabled={busy} onClick={() => decide(g.items, 'confirmed', `confirmed ${g.items.length} records in ${g.folder || 'the top folder'} for ${g.inv.title}`)}>
                        Confirm all {g.items.length.toLocaleString()}
                      </button>
                      <button className="btn quiet small" disabled={busy} onClick={() => decide(g.items, 'skipped')}>None of these</button>
                    </div>
                  </li>
                ))}
              </ul>
              {groups.length > 30 && <p className="muted small">Showing the 30 largest folders.</p>}
            </section>
          )}
        </>
      )}
    </div>
  );
}
