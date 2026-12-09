import { useLab } from '../App.jsx';
import { readiness, pendingCount, fmtDate } from '../record.js';
import { Score } from './bits.jsx';

export default function Home() {
  const { lab, me, isPI, pending } = useLab();
  const confirmed = Object.values(lab.matches || {}).reduce((n, m) => n + Object.values(m).filter((x) => x.status === 'confirmed').length, 0);
  const steps = [
    { done: lab.files.length > 0, title: 'Connect your lab\'s files', text: lab.files.length ? `${lab.files.length.toLocaleString()} files from ${lab.sources.length} source${lab.sources.length === 1 ? '' : 's'}` : 'Pick a folder or sign in to OneDrive. Rheo reads names and dates only.', href: '#/connect', cta: 'Connect files' },
    { done: lab.inventions.length > 0, title: 'Name an invention', text: lab.inventions.length ? lab.inventions.map((i) => i.title).join(', ') : 'Give it a name and a few keywords. Rheo looks for files that match.', href: '#/new', cta: 'Name an invention' },
    { done: lab.inventions.length > 0 && pending === 0 && confirmed > 0, title: 'Confirm what Rheo found', text: pending ? `${pending.toLocaleString()} suggestion${pending === 1 ? '' : 's'} waiting. The best 12 take about five minutes.` : confirmed ? `${confirmed.toLocaleString()} record${confirmed === 1 ? '' : 's'} confirmed` : 'Rheo shows the files it thinks belong, and you confirm or skip each one.', href: '#/digest', cta: 'Open this week\'s digest' },
    { done: (lab.exports || []).length > 0, title: 'Answer the questions and export', text: (lab.exports || []).length ? `Last package downloaded ${fmtDate(lab.exports[0].at)}` : 'Rheo fills in what it knows. You download a package for Yale Ventures.', href: lab.inventions[0] ? `#/disclose/${lab.inventions[0].id}` : '#/new', cta: 'Answer and export' },
  ];
  const next = steps.find((s) => !s.done);

  return (
    <div className="page">
      <div className="page-head">
        <h1>{greeting()}, {me.name.split(' ')[0]}</h1>
        <p className="muted">{lab.name} · {lab.institution}</p>
      </div>

      {isPI && (
        <section className="card">
          <h2>{next ? 'Next step' : 'You\'re set up'}</h2>
          <ol className="steps">
            {steps.map((s, i) => (
              <li key={i} className={s.done ? 'done' : s === next ? 'next' : ''}>
                <span className="dot">{s.done ? '✓' : i + 1}</span>
                <div>
                  <b>{s.title}</b>
                  <p className="muted small">{s.text}</p>
                </div>
                {s === next && <a className="btn primary" href={s.href}>{s.cta}</a>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>Inventions</h2>
          <a className="btn small" href="#/new">+ Name an invention</a>
        </div>
        {lab.inventions.length === 0 && <p className="muted">No inventions yet. Name one and Rheo starts looking for its files.</p>}
        <div className="inv-grid">
          {lab.inventions.map((inv) => {
            const r = readiness(lab, inv);
            const p = pendingCount(lab, inv);
            const gaps = r.checks.filter((c) => c.status !== 'done');
            return (
              <a key={inv.id} className="inv-card" href={`#/inv/${inv.id}`}>
                <Score value={r.score} />
                <div>
                  <h3>{inv.title}</h3>
                  <p className="muted small">
                    {r.evidence.length} records{p ? ` · ${p} to confirm` : ''}
                  </p>
                  {gaps.length > 0 && <p className="small amber">Missing: {gaps.slice(0, 2).map((g) => g.label.toLowerCase()).join('; ')}{gaps.length > 2 ? ` and ${gaps.length - 2} more` : ''}</p>}
                </div>
              </a>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h2>Log work</h2>
          <a className="btn small" href="#/log">Open work log</a>
        </div>
        <p className="muted small">Log what you did in a sentence. Entries become dated records on the invention, and turn into your lab meeting slides.</p>
      </section>

      {(lab.activity || []).length > 0 && (
        <section>
          <h2>Recent activity</h2>
          <ul className="activity">
            {lab.activity.slice(0, 6).map((a, i) => (
              <li key={i}>
                <span className="muted small">{fmtDate(a.at, { month: 'short', day: 'numeric' })}</span> {lab.members.find((m) => m.id === a.by)?.name || 'Someone'} {a.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
