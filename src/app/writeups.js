// Write-ups a person gets back from their own work log entries: a weekly update for the PI
// and a methods draft. Like the job materials, nothing is invented: each line is an entry, lightly arranged.
// No browser APIs in this file, so it runs under `npm test`.

import { fmtDate, isoDay } from './record.js';
import { clean, lowerFirst, upperFirst, chrono } from './jobs.js';

export const UPDATE_RANGES = [
  ['7', 'Last 7 days'],
  ['14', 'Last 14 days'],
  ['30', 'Last 30 days'],
];

// Entries are dated by the person's own calendar day, so ranges are counted in local time too.
const day = (d) => isoDay(d.toISOString());
const short = (iso) => fmtDate(iso, { month: 'short', day: 'numeric' });
const projectOf = (lab, e) => lab.inventions.find((i) => i.id === e.invention)?.title || 'Other lab work';
const outcome = (e) => (e.worked === 'no' ? ' (did not work)' : e.worked === 'partly' ? ' (partly worked)' : '');
const line = (e) => `- ${upperFirst(clean(e.did))}${clean(e.result) ? `: ${lowerFirst(clean(e.result))}` : ''}${outcome(e)}`;

// One person's entries from the last N days. "Only me" entries stay out: an update is for someone else to read.
export function updateEntries(lab, memberId, days = 7, now = new Date()) {
  const from = day(new Date(now.getTime() - (Number(days) - 1) * 86400000));
  const to = day(now);
  const mine = (lab.entries || []).filter((e) => e.author === memberId && e.date >= from && e.date <= to);
  return { from, to, entries: chrono(mine.filter((e) => e.visibility !== 'me')), kept: mine.filter((e) => e.visibility === 'me').length };
}

// A weekly update: what was done, by project, then what did not work and what comes next.
// Returns the subject and body separately so it can open as an email draft.
export function weeklyUpdate({ lab, member, entries, from, to }) {
  if (!entries.length) return null;
  const pi = lab.members.find((m) => m.role === 'pi');
  const toPI = pi && pi.id !== member.id;
  const first = (member.name || '').split(' ')[0];
  const subject = `Weekly update, ${from === to ? short(from) : `${short(from)} to ${short(to)}`} (${member.name})`;
  const out = [`Hi ${toPI ? pi.name.split(' ')[0] : 'all'},`, '', `Here is what I did ${from === to ? 'today' : `from ${short(from)} to ${short(to)}`}.`];

  const groups = new Map();
  for (const e of entries) {
    const k = projectOf(lab, e);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  // Named projects first, "Other lab work" last.
  const names = [...groups.keys()].sort((a, b) => (a === 'Other lab work') - (b === 'Other lab work'));
  for (const name of names) out.push('', name, ...groups.get(name).map(line));

  const stuck = entries.filter((e) => e.worked === 'no' || e.worked === 'partly');
  if (stuck.length) out.push('', 'Where I could use input', ...stuck.map((e) => `- ${upperFirst(clean(e.did))}${clean(e.result) ? `: ${lowerFirst(clean(e.result))}` : ''}`));
  const next = entries.filter((e) => clean(e.next));
  out.push('', 'Next', ...(next.length ? next.map((e) => `- ${upperFirst(clean(e.next))}`) : ['- ']));
  out.push('', first);
  return { subject, body: out.join('\n'), text: `Subject: ${subject}\n\n${out.join('\n')}` };
}

// The draft as the person left it, opened as an email: the first line is the subject, the rest is the body.
// It goes to the PI unless the PI wrote it. Nothing is sent until they press send in their own mail app.
export function updateMailto(text, lab, member) {
  const pi = lab.members.find((m) => m.role === 'pi');
  const to = pi && pi.id !== member.id ? pi.email || '' : '';
  const [first, ...rest] = text.split('\n');
  const hasSubject = /^Subject:/i.test(first);
  const subject = hasSubject ? first.replace(/^Subject:\s*/i, '') : 'Weekly update';
  const body = (hasSubject ? rest : [first, ...rest]).join('\n').trim();
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// Entries that describe a method: a protocol change, or any entry that names the technique used.
export const methodEntries = (entries) => chrono(entries.filter((e) => e.type === 'protocol' || clean(e.process)));

// A methods draft: entries grouped under the technique they name, in the order the techniques were first used.
// What worked is the method; what did not work is kept underneath, since that is what the next person needs.
export function methodsDraft({ lab, member, entries, project = 'all' }) {
  const list = methodEntries(entries).filter((e) => project === 'all' || (e.invention || '') === project);
  if (!list.length) return '';
  const title = project === 'all' ? '' : lab.inventions.find((i) => i.id === project)?.title || 'Other lab work';
  const groups = new Map();
  for (const e of list) {
    const key = clean(e.process).toLowerCase() || 'protocol changes';
    if (!groups.has(key)) groups.set(key, { name: clean(e.process) ? upperFirst(clean(e.process)) : 'Protocol changes', items: [] });
    groups.get(key).items.push(e);
  }
  const out = [`Methods draft${title ? `: ${title}` : ''}`, `From ${member.name}'s work log, ${fmtDate(list[0].date)} to ${fmtDate(list[list.length - 1].date)}`];
  for (const g of groups.values()) {
    out.push('', g.name);
    const good = g.items.filter((e) => e.worked !== 'no');
    const bad = g.items.filter((e) => e.worked === 'no');
    for (const e of good) out.push(`- ${upperFirst(clean(e.did))} (${fmtDate(e.date)})${clean(e.result) ? `. Result: ${lowerFirst(clean(e.result))}` : ''}${e.worked === 'partly' ? '. Partly worked' : ''}.`);
    for (const e of bad) out.push(`- Did not work: ${lowerFirst(clean(e.did))} (${fmtDate(e.date)})${clean(e.result) ? `. ${upperFirst(clean(e.result))}` : ''}.`);
  }
  return out.join('\n');
}
