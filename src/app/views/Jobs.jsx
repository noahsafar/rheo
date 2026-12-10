import { useState } from 'react';
import { useLab } from '../App.jsx';
import { downloadBlob, safeName } from '../util.js';
import { JOB_KINDS, JOB_RANGES, jobEntries, jobText, jobTips, jobProfile, undisclosed } from '../jobs.js';
import { MemberSelect } from './bits.jsx';

// "Jobs": turn the work a person logged into job materials.
// In a shared lab each person sees only their own. In a lab kept in one browser, whoever keeps it can pick the person.
export default function Jobs() {
  const { lab, me, act, busy, shared } = useLab();
  const count = (id) => (lab.entries || []).filter((e) => e.author === id).length;
  // Start with yourself, or with whoever has logged the most if you have logged nothing yet.
  const busiest = [...lab.members].sort((a, b) => count(b.id) - count(a.id))[0];
  const [who, setWho] = useState(shared || count(me.id) || !count(busiest?.id) ? me.id : busiest.id);
  const [kind, setKind] = useState('cv');
  const [range, setRange] = useState('any');
  const [edited, setEdited] = useState(null);
  const [copied, setCopied] = useState(false);

  const member = lab.members.find((m) => m.id === who) || lab.members.find((m) => m.id === me.id);
  const own = member.id === me.id;
  const all = jobEntries(lab, member.id);
  const entries = jobEntries(lab, member.id, range);
  const k = JOB_KINDS.find((x) => x.id === kind);
  const text = jobText(kind, { lab, member, entries });
  const key = `${member.id}|${kind}|${range}|${text}`;
  const [last, setLast] = useState(key);
  // A new person, kind, range or entry starts the draft over. Edits are kept until then.
  if (key !== last) {
    setLast(key);
    setEdited(null);
  }
  const value = edited ?? text;
  const warn = undisclosed(lab, entries);
  const tips = jobTips(entries);
  const whose = own ? 'your' : `${jobProfile(lab, member).first}'s`;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Jobs</h1>
        <p className="muted">
          Turn logged work into job materials: a CV entry, a research summary, a cover letter paragraph, a short bio and a skills list.
          Rheo uses only {shared ? 'your own' : "one person's own"} entries and only what they say.
        </p>
      </div>

      <div className="two-col jobs">
        <section className="card">
          <div className="tabs" role="group" aria-label="What to write">
            {JOB_KINDS.map((x) => (
              <button key={x.id} type="button" className={kind === x.id ? 'on' : ''} aria-pressed={kind === x.id} onClick={() => setKind(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
          <p className="muted small">{k.about}</p>

          {all.length === 0 ? (
            <div className="callout">
              <span>
                <b>No entries yet{own ? '' : ` for ${member.name}`}.</b> Log what you did in a sentence, and it turns into job materials here.
              </span>
              <a className="btn primary" href="#/log">Go to the work log</a>
            </div>
          ) : !text ? (
            <p className="callout">
              {kind === 'skills'
                ? `No techniques noted ${range === 'any' ? 'yet' : 'in this period'}. Add "Technique used" to an entry in the work log and the skills appear here.`
                : 'No entries in this period. Pick a longer one.'}
            </p>
          ) : (
            <>
              {warn.length > 0 && (
                <p className="callout warnbox" role="note">
                  <b>Check before you send this.</b> Some of this work belongs to {warn.join(' and ')}, which {warn.length > 1 ? 'have' : 'has'} no disclosure package yet.
                  Job materials sent outside the lab can count as a public disclosure and limit patent rights, so ask your PI before sharing unpublished results.
                </p>
              )}
              <textarea
                className="draft"
                rows={Math.min(22, Math.max(5, value.split('\n').reduce((n, line) => n + 1 + Math.floor(line.length / 70), 1)))}
                value={value}
                onChange={(e) => setEdited(e.target.value)}
                aria-label="Draft you can edit"
              />
              <div className="row">
                <button
                  className="btn primary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(value);
                    } catch {
                      /* clipboard blocked: the text can still be selected and copied by hand */
                    }
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                >
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button className="btn" onClick={() => downloadBlob(`${safeName(member.name)} - ${k.file}.txt`, new Blob([value + '\n'], { type: 'text/plain' }))}>
                  Download (.txt)
                </button>
                {edited !== null && (
                  <button className="link small" onClick={() => setEdited(null)}>Start over from the entries</button>
                )}
              </div>
              <p className="muted small">
                Built from {whose} {entries.length} {entries.length === 1 ? 'entry' : 'entries'}. Add publications, talks and awards yourself.
              </p>
              {tips.length > 0 && (
                <ul className="tips small muted">
                  {tips.map((t) => <li key={t}>{t}</li>)}
                </ul>
              )}
            </>
          )}
        </section>

        <aside className="card form">
          <h2>{own ? 'About you' : `About ${member.name}`}</h2>
          {!shared && lab.members.length > 1 && (
            <label className="field">
              Whose materials
              <MemberSelect members={lab.members} value={member.id === me.id ? '' : member.id} onChange={(v) => setWho(v || me.id)} empty={`${lab.members.find((m) => m.id === me.id)?.name || 'Me'} (you)`} />
            </label>
          )}
          <label className="field">
            Covering
            <select value={range} onChange={(e) => setRange(e.target.value)}>
              {JOB_RANGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <Profile key={member.id} member={member} act={act} busy={busy} />
        </aside>
      </div>
    </div>
  );
}

// The three things a lab record does not know about a person but a CV line needs.
function Profile({ member, act, busy }) {
  const saved = { position: member.position || '', department: member.department || '', since: member.since || '' };
  const [f, setF] = useState(saved);
  const changed = Object.keys(saved).some((x) => f[x].trim() !== saved[x]);
  const save = async (e) => {
    e.preventDefault();
    const since = /^\d{4}-\d\d$/.test(f.since.trim()) ? f.since.trim() : '';
    await act((l) => {
      l.members = l.members.map((m) => (m.id === member.id ? { ...m, position: f.position.trim(), department: f.department.trim(), since } : m));
      return l;
    });
    setF((x) => ({ ...x, since }));
  };
  return (
    <form className="form" onSubmit={save}>
      <label className="field">
        Position
        <input value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} placeholder={member.role === 'pi' ? 'Principal investigator' : 'PhD student'} />
      </label>
      <label className="field">
        Department
        <input value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} placeholder="Biomedical Engineering" />
      </label>
      <label className="field">
        In the lab since
        <input type="month" value={f.since} onChange={(e) => setF({ ...f, since: e.target.value })} placeholder="2025-09" pattern="\d{4}-\d{2}" title="Year and month, like 2025-09" />
      </label>
      <button className="btn" disabled={busy || !changed}>Save</button>
    </form>
  );
}
