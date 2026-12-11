import { useEffect, useRef, useState } from 'react';
import { useLab } from '../App.jsx';
import { readiness, ledger, earliest, fmtDate, isoDay } from '../record.js';
import { STAGES, exportPackage, previewPackage } from '../outputs.js';
import { Score } from './bits.jsx';

export default function Disclose({ id }) {
  const { lab, me, act } = useLab();
  const inv = lab.inventions.find((i) => i.id === id);
  const saved = lab.answers?.[id] || {};
  const [a, setA] = useState(saved);
  const [status, setStatus] = useState('');
  const [exported, setExported] = useState(false);
  const [exporting, setExporting] = useState(false);
  const timer = useRef();
  const latest = useRef(a);
  latest.current = a;

  // Answers save as you type (a moment after you stop).
  const save = (next) =>
    act((l) => {
      l.answers = l.answers || {};
      l.answers[id] = next;
      return l;
    }).then(() => setStatus('Saved'));
  useEffect(() => () => {
    if (timer.current) {
      clearTimeout(timer.current);
      save(latest.current);
    }
  }, []);
  const set = (patch) => {
    const next = { ...latest.current, ...patch };
    setA(next);
    setStatus('Saving…');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      save(next);
    }, 700);
  };

  if (!inv) return <div className="page"><p>Not found. <a href="#/">Go home</a></p></div>;
  const live = { ...lab, answers: { ...lab.answers, [id]: a } };
  const r = readiness(live, inv);
  const led = ledger(live, inv);
  const first = earliest(r.evidence, 'conception') || earliest(r.evidence);
  const pub = r.evidence.filter((e) => e.req === 'public');
  const fund = r.evidence.filter((e) => e.req === 'funding');
  const mta = r.evidence.filter((e) => e.req === 'mta');

  const doExport = async () => {
    clearTimeout(timer.current);
    setExporting(true);
    try {
      const next = await act((l) => {
        l.answers = l.answers || {};
        l.answers[id] = latest.current;
        l.exports = [{ invId: id, at: new Date().toISOString(), by: me.id, score: r.score }, ...(l.exports || [])];
        return l;
      }, `exported the disclosure package for ${inv.title} (readiness ${r.score})`);
      setStatus('Saved');
      await exportPackage({ ...lab, ...next, entries: lab.entries }, inv);
      setExported(true);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page narrow">
      <div className="inv-head">
        <Score value={r.score} />
        <div>
          <h1>Disclose {inv.title}</h1>
          <p className="muted small">The questions a university invention disclosure asks, filled in from your record where Rheo can. Every answer can be "not sure". {status && <span className="saved">{status}</span>}</p>
        </div>
      </div>

      <form className="card form" onSubmit={(e) => e.preventDefault()}>
        <Q n="1" title="What is it called?">
          <input value={a.title ?? inv.title} onChange={(e) => set({ title: e.target.value })} />
        </Q>
        <Q n="2" title="What is it, and what problem does it solve?" hint="Plain words are fine. Two or three sentences.">
          <textarea rows={4} value={a.summary ?? inv.summary ?? ''} onChange={(e) => set({ summary: e.target.value })} data-demo="A printed patch that reads lactate from sweat during exercise." />
        </Q>
        <Q n="3" title="Why is it better than what exists today?">
          <textarea rows={3} value={a.advantages || ''} onChange={(e) => set({ advantages: e.target.value })} />
        </Q>
        <Q n="4" title="Who worked on it, and what did each person do?" hint="From the confirmed records. Patent counsel decides who counts as an inventor.">
          {led.length === 0 && <p className="small amber">No contributors yet. <a href={`#/edit/${id}`}>Add them to the invention</a>.</p>}
          {led.map((l) => (
            <label key={l.id} className="field inline">
              <span>
                <b>{l.member.name}</b>{l.member.status === 'left' ? ' (left)' : ''}{' '}
                <span className="muted small">{l.items.length} record{l.items.length === 1 ? '' : 's'}{l.cats.length ? `: ${l.cats.join(', ')}` : ''}</span>
              </span>
              <input value={a.contrib?.[l.id] || ''} onChange={(e) => set({ contrib: { ...(a.contrib || {}), [l.id]: e.target.value } })} placeholder={l.cats.length ? `e.g. ${l.cats.join(', ').toLowerCase()}` : 'What they did'} />
            </label>
          ))}
        </Q>
        <Q n="5" title="When did the idea start?" hint={first ? `Earliest confirmed record: ${first.title}, ${fmtDate(first.date)}.` : 'No dated record confirmed yet.'}>
          <div className="row">
            <input type="date" value={a.conceived || ''} onChange={(e) => set({ conceived: e.target.value })} />
            {first && !a.conceived && <button type="button" className="btn small" onClick={() => set({ conceived: isoDay(first.date) })}>Use {fmtDate(first.date)}</button>}
          </div>
        </Q>
        <Q n="6" title="How far along is it?">
          <select value={a.stage || ''} onChange={(e) => set({ stage: e.target.value })}>
            <option value="">Not sure</option>
            {STAGES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Q>
        <Q n="7" title="Has anyone outside the lab seen it?" hint="Talks, posters, abstracts, theses, preprints, conversations with companies. Public disclosure can limit patent rights, so list everything.">
          {pub.length > 0 && (
            <ul className="prefill">
              {pub.map((e) => <li key={e.id}>{fmtDate(e.date)}: {e.title}</li>)}
            </ul>
          )}
          {pub.length === 0 && (
            <label className="check">
              <input type="checkbox" checked={!!a.publicNone} onChange={(e) => set({ publicNone: e.target.checked })} /> No, nothing has been shared outside the lab
            </label>
          )}
          <textarea rows={2} value={a.publicText || ''} onChange={(e) => set({ publicText: e.target.value })} placeholder="Anything else, with dates" />
          <input value={a.planned || ''} onChange={(e) => set({ planned: e.target.value })} placeholder="Anything planned? e.g. paper submission in March" />
        </Q>
        <Q n="8" title="Who paid for the work?" hint="Grants and sponsors can have rights to the invention.">
          {fund.length > 0 && <ul className="prefill">{fund.map((e) => <li key={e.id}>{e.title}</li>)}</ul>}
          <input value={a.funding || ''} onChange={(e) => set({ funding: e.target.value })} placeholder="e.g. NIH R21 EB012345" />
        </Q>
        <Q n="9" title="Did you use materials, data or help from outside the lab?">
          {mta.length > 0 && <ul className="prefill">{mta.map((e) => <li key={e.id}>{e.title}</li>)}</ul>}
          {mta.length === 0 && (
            <label className="check">
              <input type="checkbox" checked={!!a.mtaNone} onChange={(e) => set({ mtaNone: e.target.checked })} /> No outside materials, agreements or collaborators
            </label>
          )}
          <input value={a.mtaText || ''} onChange={(e) => set({ mtaText: e.target.value })} placeholder="e.g. PEDOT ink from Acme under an MTA" />
        </Q>
        <Q n="10" title="Who could use it? Any companies interested?">
          <textarea rows={2} value={a.applications || ''} onChange={(e) => set({ applications: e.target.value })} />
        </Q>
      </form>

      <section className="card export">
        <h2>Your package</h2>
        <p className="small">
          A readable disclosure you can print to PDF, an index of every record with where it lives, and the same answers as structured data. Readiness {r.score}/100.
        </p>
        {r.checks.some((c) => c.status !== 'done') && (
          <p className="small amber">Still open: {r.checks.filter((c) => c.status !== 'done').map((c) => c.label.toLowerCase()).join('; ')}. You can export now and Yale Ventures will see what's missing.</p>
        )}
        <div className="row">
          <button className="btn primary" onClick={doExport} disabled={exporting}>{exporting ? 'Building…' : 'Download package (.zip)'}</button>
          <button className="btn" onClick={() => previewPackage(live, inv)}>Preview</button>
        </div>
        {exported && (
          <div className="callout done" role="status">
            <p>
              <b>Package downloaded.</b> Open the .html file inside to read or print it. To file it, start a submission with{' '}
              <a href="https://ventures.yale.edu/yale-technologies/have-idea" target="_blank" rel="noreferrer">Yale Ventures</a> and attach the package, or paste your answers into their form.
            </p>
            <p className="small">
              Want Rheo kept up to date for your whole lab? <a href="#/plan">See the founding lab pilot</a>.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function Q({ n, title, hint, children }) {
  return (
    <fieldset className="q">
      <legend>
        <span className="qn">{n}</span> {title}
      </legend>
      {hint && <p className="muted small">{hint}</p>}
      {children}
    </fieldset>
  );
}
