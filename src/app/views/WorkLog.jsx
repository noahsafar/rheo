import { useState } from 'react';
import { useLab } from '../App.jsx';
import { uid, today, safeName } from '../util.js';
import { fmtDate } from '../record.js';
import { makeSlides } from '../outputs.js';
import { MemberSelect, Draft } from './bits.jsx';
import { UPDATE_RANGES, updateEntries, weeklyUpdate, updateMailto, methodEntries, methodsDraft } from '../writeups.js';

const TYPES = [
  ['experiment', 'Experiment'],
  ['idea', 'New idea'],
  ['protocol', 'Protocol change'],
  ['note', 'Note'],
];
const OUTS = [
  ['slides', 'Lab meeting slides'],
  ['update', 'Weekly update'],
  ['methods', 'Methods draft'],
];
const VIS = [
  ['lab', 'Whole lab'],
  ['pi', 'Me and the PI'],
  ['me', 'Only me'],
];

export default function WorkLog() {
  const { lab, me, act, busy, shared } = useLab();
  const blank = { did: '', result: '', worked: '', process: '', type: 'experiment', invention: '', visibility: 'lab', date: today(), next: '', author: me.id };
  const [e, setE] = useState(blank);
  const [more, setMore] = useState(false);
  const [who, setWho] = useState(me.id); // whose slides
  const [picked, setPicked] = useState(null);
  const [making, setMaking] = useState(false);
  const [out, setOut] = useState('slides'); // what to make from the entries

  // The lab from context already holds only the entries this person may see.
  const entries = [...(lab.entries || [])].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
  const slideSource = entries.filter((x) => x.author === who);
  // Start with the last two weeks ticked: what a lab meeting usually covers.
  const recent = slideSource.filter((x) => new Date(x.date) >= new Date(Date.now() - 14 * 864e5)).map((x) => x.id);
  const chosen = picked ?? recent;
  const nameOf = (id) => lab.members.find((m) => m.id === id)?.name || 'Someone';

  const add = async (ev) => {
    ev.preventDefault();
    if (!e.did.trim()) return;
    const entry = { ...e, id: uid('e_'), did: e.did.trim(), result: e.result.trim(), process: e.process.trim(), next: e.next.trim(), createdAt: new Date().toISOString(), author: shared ? me.id : e.author };
    await act((l) => {
      l.entries = [...(l.entries || []), entry];
      return l;
    }, entry.visibility === 'me' ? null : `logged work: ${entry.did}`);
    setE({ ...blank, type: e.type, invention: e.invention, visibility: e.visibility, author: e.author });
    setPicked(null);
  };

  const remove = (id) => {
    if (!confirm("Delete this entry? This can't be undone.")) return;
    return act((l) => {
      l.entries = l.entries.filter((x) => x.id !== id);
      return l;
    });
  };

  const slides = async () => {
    setMaking(true);
    try {
      await makeSlides(lab, slideSource.filter((x) => chosen.includes(x.id)), { author: nameOf(who), title: `Lab meeting, ${fmtDate(new Date().toISOString())}` });
    } finally {
      setMaking(false);
    }
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Work log</h1>
        <p className="muted">One sentence is enough. Entries turn into your lab meeting slides and your <a href="#/jobs">job materials</a>, and the ones tagged to an invention become dated records on it.</p>
      </div>

      <div className="two-col">
        <form className="card form" onSubmit={add}>
          <h2>Log work</h2>
          {!shared && lab.members.length > 1 && (
            <label className="field">
              Who
              <MemberSelect members={lab.members.filter((m) => m.status !== 'left')} value={e.author} onChange={(v) => setE({ ...e, author: v || me.id })} empty="Me" />
            </label>
          )}
          <label className="field">
            What did you do?
            <textarea required rows={2} value={e.did} onChange={(x) => setE({ ...e, did: x.target.value })} placeholder="Ran lactate calibration on the new electrodes" data-demo="Ran lactate calibration on the rev D electrodes" />
          </label>
          <div className="seg" role="radiogroup" aria-label="Did it work?">
            <span className="small muted">Did it work?</span>
            {[['yes', 'Yes'], ['partly', 'Partly'], ['no', 'No']].map(([k, v]) => (
              <button type="button" key={k} className={e.worked === k ? 'on' : ''} aria-pressed={e.worked === k} onClick={() => setE({ ...e, worked: e.worked === k ? '' : k })}>{v}</button>
            ))}
          </div>
          <label className="field">
            Project
            <select value={e.invention} onChange={(x) => setE({ ...e, invention: x.target.value })}>
              <option value="">Other lab work</option>
              {lab.inventions.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
            </select>
          </label>
          {!more ? (
            <button type="button" className="link small" onClick={() => setMore(true)}>Add result, technique, next step, type, date or who can see it</button>
          ) : (
            <>
              <label className="field">
                Result
                <textarea rows={2} value={e.result} onChange={(x) => setE({ ...e, result: x.target.value })} placeholder="Linear from 0 to 20 mM, R² 0.98" data-demo="Linear from 0 to 20 mM, R² 0.98" />
              </label>
              <label className="field">
                Technique used
                <input value={e.process} onChange={(x) => setE({ ...e, process: x.target.value })} placeholder="Chronoamperometry, screen printing" data-demo="Chronoamperometry, screen printing" />
              </label>
              <label className="field">
                Next step
                <input value={e.next} onChange={(x) => setE({ ...e, next: x.target.value })} />
              </label>
              <div className="row">
                <label className="field">
                  Type
                  <select value={e.type} onChange={(x) => setE({ ...e, type: x.target.value })}>
                    {TYPES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <label className="field">
                  Date
                  <input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} />
                </label>
                <label className="field">
                  Who can see it
                  <select value={e.visibility} onChange={(x) => setE({ ...e, visibility: x.target.value })}>
                    {VIS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
            </>
          )}
          <button className="btn primary" disabled={busy || !e.did.trim()}>Save entry</button>
        </form>

        <section className="card outputs">
          <h2>From your entries</h2>
          <div className="tabs" role="group" aria-label="What to make from entries">
            {OUTS.map(([k, v]) => (
              <button type="button" key={k} className={out === k ? 'on' : ''} aria-pressed={out === k} onClick={() => setOut(k)}>{v}</button>
            ))}
          </div>
          {!shared && lab.members.length > 1 && (
            <label className="field">
              {out === 'slides' ? 'Whose slides' : 'Whose entries'}
              <MemberSelect members={lab.members} value={who} onChange={(v) => { setWho(v || me.id); setPicked(null); }} empty="Mine" />
            </label>
          )}
          {out === 'update' && <Update lab={lab} member={lab.members.find((m) => m.id === who) || me} />}
          {out === 'methods' && <Methods lab={lab} member={lab.members.find((m) => m.id === who) || me} />}
          {out !== 'slides' ? null : slideSource.length === 0 ? (
            <p className="small muted">No entries yet. Log a few and your slides appear here.</p>
          ) : (
            <>
              <p className="muted small">A real PowerPoint: a summary slide, one slide per entry, and open questions. Pick the entries to cover.</p>
              <ul className="pick">
                {slideSource.slice(0, 20).map((x) => (
                  <li key={x.id}>
                    <label className="check">
                      <input type="checkbox" checked={chosen.includes(x.id)} onChange={(ev) => setPicked(ev.target.checked ? [...chosen, x.id] : chosen.filter((y) => y !== x.id))} />
                      <span><span className="muted small">{fmtDate(x.date, { month: 'short', day: 'numeric' })}</span> {x.did}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <button className="btn primary" disabled={!chosen.length || making} onClick={slides}>
                {making ? 'Making slides…' : `Download slides (${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'})`}
              </button>
            </>
          )}
          <p className="small muted">The same entries are also your <a href="#/jobs">job materials</a>.</p>
        </section>
      </div>

      <section>
        <h2>Entries</h2>
        {entries.length === 0 && <p className="muted">Nothing logged yet.</p>}
        <ul className="entries">
          {entries.map((x) => (
            <li key={x.id}>
              <div className="muted small">
                {fmtDate(x.date)} · {nameOf(x.author)} · {TYPES.find((t) => t[0] === x.type)?.[1]}
                {x.invention ? ` · ${lab.inventions.find((i) => i.id === x.invention)?.title || ''}` : ''} · {VIS.find((v) => v[0] === x.visibility)?.[1]}
              </div>
              <div>
                <b>{x.did}</b>
                {x.worked && <span className={`tag worked-${x.worked}`}>{{ yes: 'worked', partly: 'partly', no: "didn't work" }[x.worked]}</span>}
              </div>
              {x.result && <div className="small">{x.result}</div>}
              {x.process && <div className="small muted">Technique: {x.process}</div>}
              {x.next && <div className="small muted">Next: {x.next}</div>}
              {(x.author === me.id || !shared) && <button className="link small" onClick={() => remove(x.id)}>Delete</button>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

// An update for the PI, written from what the person logged, opened as an email they send themselves.
function Update({ lab, member }) {
  const [days, setDays] = useState('7');
  const { from, to, entries, kept } = updateEntries(lab, member.id, days);
  const u = weeklyUpdate({ lab, member, entries, from, to });
  return (
    <>
      <p className="muted small">An update for the PI, written from what was logged. It opens as an email in your own mail app, and nothing is sent until you press send.</p>
      <label className="field">
        Covering
        <select value={days} onChange={(e) => setDays(e.target.value)}>
          {UPDATE_RANGES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      {!u ? (
        <p className="small muted">Nothing logged in the {UPDATE_RANGES.find((r) => r[0] === days)[1].toLowerCase()}{kept ? ', apart from "Only me" entries' : ''}. Log what you did and the update writes itself.</p>
      ) : (
        <Draft key={`${member.id}|${days}`} text={u.text} fileName={`${safeName(member.name)} - weekly update.txt`} mailto={(v) => updateMailto(v, lab, member)}>
          <p className="muted small">
            Built from {entries.length} {entries.length === 1 ? 'entry' : 'entries'}. Check "Next" before you send.
            {kept > 0 ? ` ${kept} "Only me" ${kept === 1 ? 'entry was' : 'entries were'} left out.` : ''}
          </p>
        </Draft>
      )}
    </>
  );
}

// A methods draft from entries that name a technique or record a protocol change.
function Methods({ lab, member }) {
  const [project, setProject] = useState('all');
  const mine = (lab.entries || []).filter((e) => e.author === member.id);
  const all = methodEntries(mine);
  const projects = [...new Set(all.map((e) => e.invention || ''))];
  const pick = project === 'all' || projects.includes(project) ? project : 'all';
  const text = methodsDraft({ lab, member, entries: mine, project: pick });
  if (!all.length)
    return <p className="small muted">No methods yet. Add "Technique used" to an entry, or log a "Protocol change", and the methods draft builds up here.</p>;
  return (
    <>
      <p className="muted small">What was done, grouped by technique, with what did not work kept underneath. A start for a methods section or a protocol to hand on.</p>
      {projects.length > 1 && (
        <label className="field">
          Project
          <select value={pick} onChange={(e) => setProject(e.target.value)}>
            <option value="all">All projects</option>
            {projects.map((id) => <option key={id} value={id}>{lab.inventions.find((i) => i.id === id)?.title || 'Other lab work'}</option>)}
          </select>
        </label>
      )}
      <Draft key={`${member.id}|${pick}`} text={text} fileName={`${safeName(member.name)} - methods draft.txt`}>
        <p className="muted small">Check reagents, amounts and instruments against your notebook. Rheo only knows what the entries say.</p>
      </Draft>
    </>
  );
}
