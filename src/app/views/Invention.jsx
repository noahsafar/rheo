import { useState } from 'react';
import { useLab, go } from '../App.jsx';
import { readiness, ledger, pendingCount, fmtDate, CATEGORY, categorize, guessOwner } from '../record.js';
import { Score, CategorySelect, MemberSelect } from './bits.jsx';

export default function Invention({ id }) {
  const { lab, me, act, busy } = useLab();
  const [tab, setTab] = useState('timeline');
  const [q, setQ] = useState('');
  const inv = lab.inventions.find((i) => i.id === id);
  if (!inv) return <div className="page"><p>That invention isn't in this lab. <a href="#/">Go home</a></p></div>;
  const r = readiness(lab, inv);
  const led = ledger(lab, inv);
  const pending = pendingCount(lab, inv);
  const mine = lab.matches?.[inv.id] || {};

  const setMatch = (fileId, patch, note) =>
    act((l) => {
      l.matches[inv.id] = l.matches[inv.id] || {};
      l.matches[inv.id][fileId] = { ...(l.matches[inv.id][fileId] || {}), ...patch, by: me.id, at: new Date().toISOString() };
      return l;
    }, note);
  const unconfirm = (fileId) =>
    act((l) => {
      l.matches[inv.id][fileId] = { ...l.matches[inv.id][fileId], status: 'skipped' };
      return l;
    });

  const found = q.trim().length > 1
    ? lab.files.filter((f) => mine[f.id]?.status !== 'confirmed' && (f.path.toLowerCase().includes(q.toLowerCase()))).slice(0, 12)
    : [];

  const removeInv = async () => {
    if (!confirm(`Remove ${inv.title} and its confirmed records from Rheo? Your files are not touched.`)) return;
    await act((l) => {
      l.inventions = l.inventions.filter((i) => i.id !== inv.id);
      delete l.matches[inv.id];
      if (l.answers) delete l.answers[inv.id];
      l.entries = (l.entries || []).map((e) => (e.invention === inv.id ? { ...e, invention: '' } : e));
      return l;
    }, `removed ${inv.title}`);
    go('');
  };

  return (
    <div className="page">
      <div className="inv-head">
        <Score value={r.score} size={84} />
        <div>
          <h1>{inv.title}</h1>
          {inv.summary && <p className="muted">{inv.summary}</p>}
          <p className="small muted">
            {r.evidence.length} record{r.evidence.length === 1 ? '' : 's'} · {led.length} contributor{led.length === 1 ? '' : 's'}
            {inv.keywords?.length ? ` · looks for: ${inv.keywords.join(', ')}` : ''}
            {inv.folders?.length ? ` · ${inv.folders.length} folder${inv.folders.length === 1 ? '' : 's'} picked` : ''} · <a href={`#/edit/${inv.id}`}>Edit</a>
          </p>
        </div>
        <div className="inv-actions">
          <a className="btn primary" href={`#/disclose/${inv.id}`}>Disclose and export</a>
          {pending > 0 && <a className="btn" href="#/digest">{pending} to confirm</a>}
        </div>
      </div>

      <section className="card">
        <h2>Readiness for disclosure</h2>
        <p className="muted small">Mirrors what the disclosure form asks for. Each gap says how to close it.</p>
        <ul className="checklist">
          {r.checks.map((c) => (
            <li key={c.id} className={c.status}>
              <span className="mark">{c.status === 'done' ? '✓' : c.status === 'partial' ? '◐' : '○'}</span>
              <div>
                <b>{c.label}</b> <span className="muted small">· {c.weight} pts</span>
                <div className="small">{c.detail}</div>
                {c.status !== 'done' && <div className="small amber">{c.fix}</div>}
                {c.warn && <div className="small warn">⚠ {c.warn}</div>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="tabs" role="tablist">
        {[['timeline', `Timeline (${r.evidence.length})`], ['people', `Contributors (${led.length})`], ['add', 'Add a file Rheo missed']].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === 'timeline' && (
        r.evidence.length === 0 ? (
          <p className="muted">No confirmed records yet. <a href="#/digest">Open the digest</a> to confirm what Rheo found.</p>
        ) : (
          <ol className="timeline">
            {r.evidence.map((e) => (
              <li key={e.kind + e.id} className={`cat-${e.req}`}>
                <div className="t-date">{fmtDate(e.date)}</div>
                <div className="t-body">
                  <div>
                    <span className={`tag tag-${e.req}`}>{CATEGORY[e.req]}</span>{' '}
                    {e.link ? <a href={e.link} target="_blank" rel="noreferrer">{e.title}</a> : <b>{e.title}</b>}
                  </div>
                  <div className="muted small">{e.where}{e.kind === 'entry' && e.entry.result ? ` · ${e.entry.result}` : ''}</div>
                  {e.kind === 'file' && (
                    <div className="row small t-edit">
                      <CategorySelect value={e.req} onChange={(v) => setMatch(e.id, { req: v })} />
                      <MemberSelect members={lab.members} value={e.owner} onChange={(v) => setMatch(e.id, { owner: v })} />
                      <button className="link small" disabled={busy} onClick={() => unconfirm(e.id)}>Remove</button>
                    </div>
                  )}
                  {e.kind === 'entry' && <div className="muted small">Logged by {lab.members.find((m) => m.id === e.owner)?.name}</div>}
                </div>
              </li>
            ))}
          </ol>
        )
      )}

      {tab === 'people' && (
        <table className="table">
          <thead>
            <tr><th>Person</th><th>Records</th><th>Dates</th><th>What they contributed</th></tr>
          </thead>
          <tbody>
            {led.map((l) => (
              <tr key={l.id}>
                <td><b>{l.member.name}</b>{l.member.status === 'left' && <span className="tag gone">left</span>}</td>
                <td>{l.items.length || <span className="amber">none</span>}</td>
                <td className="small">{l.first ? `${fmtDate(l.first)} to ${fmtDate(l.last)}` : '—'}</td>
                <td className="small">{l.cats.join(', ') || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'add' && (
        <section>
          <p className="muted small">Search every connected file by name or folder and add it to this invention.</p>
          <input className="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files" autoFocus />
          <ul className="found">
            {found.map((f) => (
              <li key={f.id}>
                <div>
                  <b>{f.name}</b>
                  <div className="muted small">{f.folder} · {fmtDate(f.modified)}</div>
                </div>
                <button className="btn small" disabled={busy} onClick={() => setMatch(f.id, { status: 'confirmed', req: categorize(f), owner: guessOwner(f, lab.members) }, `added ${f.name} to ${inv.title}`)}>
                  Add
                </button>
              </li>
            ))}
            {q.trim().length > 1 && found.length === 0 && <li className="muted">No files match.</li>}
          </ul>
        </section>
      )}

      <p className="danger-zone"><button className="link small" onClick={removeInv}>Remove this invention</button></p>
    </div>
  );
}
