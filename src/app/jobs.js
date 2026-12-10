// Job materials written from one person's own work log entries: a CV entry, a research summary,
// a cover letter paragraph, a short bio and a skills list.
// Nothing is invented. Every line comes from an entry, the person's profile or the lab's name,
// so the output is only as good as what was logged.
// No browser APIs in this file, so it runs under `npm test`.

import { tokens, stem, fmtDate, isoDay } from './record.js';

export const JOB_KINDS = [
  { id: 'cv', label: 'CV entry', file: 'CV entry', about: 'Your position, then bullets on what you achieved and the skills you used. Paste it under Research experience.' },
  { id: 'summary', label: 'Research summary', file: 'Research summary', about: 'A summary paragraph, highlights, techniques, your ideas and problems you solved. A start for a research statement.' },
  { id: 'cover', label: 'Cover letter', file: 'Cover letter paragraph', about: 'One paragraph about your lab work. Fill in the role and the organization.' },
  { id: 'bio', label: 'Short bio', file: 'Short bio', about: 'Two or three sentences for LinkedIn, a personal website or a conference program.' },
  { id: 'skills', label: 'Skills', file: 'Skills', about: 'Every technique you noted, how often and how recently you used it. Handy for interviews too.' },
];

export const JOB_RANGES = [
  ['any', 'Everything logged'],
  ['30', 'Last 30 days'],
  ['90', 'Last 3 months'],
  ['365', 'Last 12 months'],
];

export const clean = (s) => (s || '').trim().replace(/[.\s]+$/, '');
// Lowercase only an ordinary capitalized first word, so "Ran qPCR" becomes "ran qPCR" but "PEDOT", "PhD" and "qPCR" stay.
export const lowerFirst = (s) => (/^(A|An|[A-Z][a-z]+)\b/.test(s) && !/^[A-Z][a-z]*[A-Z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
export const upperFirst = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const chrono = (xs) => [...xs].sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')));
const monthYear = (iso, month = 'short') => fmtDate(/^\d{4}-\d\d$/.test(iso || '') ? `${iso}-15` : iso, { month, year: 'numeric' });
const listOf = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const ideaText = (e) => clean(e.did).replace(/^(new )?idea:\s*/i, '');
// "an MS student", "an undergraduate", "a PhD student".
const article = (s) => {
  const first = (s.match(/^[A-Za-z]+/) || [''])[0];
  if (first.length > 1 && first === first.toUpperCase()) return /^[AEFHILMNORSX]/.test(first) ? 'an' : 'a';
  return /^[aeiou]/i.test(first) ? 'an' : 'a';
};

// Who the materials are about. A lab knows a person's name and whether they are the PI;
// the position, department and start month are filled in on the Jobs page.
export function jobProfile(lab, member) {
  return {
    name: member?.name || 'Someone',
    first: (member?.name || 'Someone').split(' ')[0],
    position: clean(member?.position) || (member?.role === 'pi' ? 'Principal investigator' : 'Researcher'),
    department: clean(member?.department),
    since: /^\d{4}-\d\d$/.test(member?.since || '') ? member.since : '',
    left: member?.status === 'left',
    lab: lab.name,
    institution: clean(lab.institution),
  };
}

// The entries job materials may use: one person's own, inside the chosen time range.
export function jobEntries(lab, memberId, range = 'any', now = new Date()) {
  const mine = (lab.entries || []).filter((e) => e.author === memberId);
  if (range === 'any') return chrono(mine);
  // Entries are dated by the person's own calendar day, so the range is counted in local time too.
  const from = isoDay(new Date(now.getTime() - Number(range) * 86400000).toISOString());
  return chrono(mine.filter((e) => e.date >= from));
}

// Techniques, read from the "Technique used" field: "Chronoamperometry, enzyme immobilization" gives two.
export function techniques(entries) {
  const seen = new Map();
  for (const e of chrono(entries)) {
    for (const raw of (e.process || '').split(/[,;\n]/)) {
      const part = clean(raw);
      if (part.length < 2 || part.length > 40) continue;
      const key = part.toLowerCase();
      const cur = seen.get(key) || { name: /^[a-z][a-z-]*$/.test(part.split(/\s/)[0]) ? upperFirst(part) : part, n: 0, latest: null };
      cur.n += 1;
      cur.latest = e;
      seen.set(key, cur);
    }
  }
  return [...seen.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

// Verbs and fillers that show up in every entry and say nothing about what the work was.
const COMMON = new Set('ran run tried try did made make used use test tested again repeat repeated redo first second third time step'.split(' '));
const words = (e) => new Set(tokens(`${e.did} ${e.process || ''}`).map(stem).filter((t) => !COMMON.has(t)));

// Something that didn't work, paired with later work on the same project that did.
// The two must share a technique or a meaningful word, so unrelated wins are not claimed as fixes.
export function problemsSolved(entries) {
  const list = chrono(entries);
  const used = new Set();
  const out = [];
  list.forEach((f, i) => {
    if (f.worked !== 'no' && f.worked !== 'partly') return;
    const fw = words(f);
    let best = null;
    for (const x of list.slice(i + 1)) {
      if (x.worked !== 'yes' || used.has(x.id) || (x.invention || '') !== (f.invention || '')) continue;
      const overlap = [...words(x)].filter((t) => fw.has(t)).length;
      if (overlap > (best?.overlap || 0)) best = { x, overlap };
    }
    if (best) {
      used.add(best.x.id);
      out.push({ problem: f, fix: best.x });
    }
  });
  return out;
}

// The inventions these entries are tagged to, most-logged first.
export function jobProjects(lab, entries) {
  const count = new Map();
  for (const e of entries) {
    const title = lab.inventions.find((i) => i.id === e.invention)?.title;
    if (title) count.set(title, (count.get(title) || 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([title]) => title);
}

// Results worth a bullet: marked as worked, newest first, notes left out.
const wins = (entries, skip = new Set()) => chrono(entries).filter((e) => e.worked === 'yes' && e.type !== 'note' && e.type !== 'idea' && !skip.has(e.id)).reverse();
const bullet = (e) => `${upperFirst(clean(e.did))}${clean(e.result) ? `: ${lowerFirst(clean(e.result))}` : ''}.`;
const inline = (e) => `${lowerFirst(clean(e.did))}${clean(e.result) ? ` (${lowerFirst(clean(e.result))})` : ''}`;
// Most entries start with what the person did: "Ran…", "Wrote…", "Designed…". Those can follow "I" in a sentence.
const PAST = new Set('ran wrote made built got found did took gave set grew froze spun cut put read sent held kept led drew chose began saw taught bought brought fit split spent swept wove shook stuck hung dug fed met lost won beat bound bred dealt drove flew froze hid lit rode rose sank sang shot shut slid spoke stood stole swam swore threw tore wore wound'.split(' '));
const verbFirst = (e) => {
  const first = (clean(e.did).match(/^[A-Za-z]+/) || [''])[0].toLowerCase();
  return PAST.has(first) || (/ed$/.test(first) && first.length > 3);
};
// "Not everything worked the first time: I ran X without success, then repeated it with Y (result)."
const turnaround = ({ problem, fix }) =>
  verbFirst(problem) && verbFirst(fix)
    ? `I ${lowerFirst(clean(problem.did))} without success, then ${inline(fix)}`
    : `"${clean(problem.did)}" did not work, and "${clean(fix.did)}" did${clean(fix.result) ? ` (${lowerFirst(clean(fix.result))})` : ''}`;
const where = (p) => `the ${p.lab}${p.department ? ` (${p.department})` : ''}${p.institution ? ` at ${p.institution}` : ''}`;
const workOn = (projects) => (projects.length ? `work on ${listOf(projects)}` : '');

// A CV entry: position line and dates, the projects, achievement bullets, then skills.
export function cvEntry({ lab, member, entries }) {
  const list = chrono(entries);
  if (!list.length) return '';
  const p = jobProfile(lab, member);
  const from = monthYear(p.since || list[0].date);
  const to = p.left ? monthYear(list[list.length - 1].date) : 'present';
  const out = [`${[upperFirst(p.position), p.lab, p.department, p.institution].filter(Boolean).join(', ')}    ${from === to ? from : `${from} – ${to}`}`];
  const projects = jobProjects(lab, list);
  if (projects.length) out.push(`${projects.length > 1 ? 'Projects' : 'Project'}: ${projects.join('; ')}`);

  const bullets = [];
  const solved = problemsSolved(list);
  for (const { problem, fix } of solved.slice(-2).reverse())
    bullets.push(`Solved a failed step (${lowerFirst(clean(problem.did))}): ${lowerFirst(clean(fix.did))}${clean(fix.result) ? `, ${lowerFirst(clean(fix.result))}` : ''}.`);
  for (const e of wins(list, new Set(solved.map((s) => s.fix.id))).slice(0, 4)) bullets.push(bullet(e));
  // Nothing marked as worked yet: fall back to the latest things done, so the entry is never empty.
  if (!bullets.length) for (const e of [...list].reverse().filter((e) => e.worked !== 'no' && e.type !== 'idea').slice(0, 3)) bullets.push(bullet(e));
  const idea = list.filter((e) => e.type === 'idea').pop();
  if (idea) bullets.push(`Proposed ${lowerFirst(ideaText(idea))}.`);
  out.push(...bullets.map((b) => `- ${b}`));

  const tech = techniques(list).slice(0, 8);
  if (tech.length) out.push(`Skills: ${tech.map((t) => t.name).join(', ')}`);
  return out.join('\n');
}

// A longer first-person summary: a paragraph, then highlights, techniques, ideas and problems solved.
export function researchSummary({ lab, member, entries }) {
  const list = chrono(entries);
  if (!list.length) return '';
  const p = jobProfile(lab, member);
  const projects = jobProjects(lab, list);
  const tech = techniques(list);
  const solved = problemsSolved(list);
  const ideas = list.filter((e) => e.type === 'idea');
  const done = wins(list);
  const para = [
    `I am ${article(p.position)} ${lowerFirst(p.position)} in ${where(p)}${projects.length ? `, where I ${workOn(projects)}` : ''}.`,
    tech.length ? `My work uses ${listOf(tech.slice(0, 4).map((t) => lowerFirst(t.name)))}${tech.length > 4 ? ', among other methods' : ''}.` : '',
    solved.length ? `Not everything worked the first time: ${turnaround(solved[solved.length - 1])}.` : '',
    ideas.length ? `I also proposed new directions, including ${lowerFirst(ideaText(ideas[ideas.length - 1]))}.` : '',
  ].filter(Boolean);
  const out = ['Research summary', '', para.join(' '), ''];
  out.push('Highlights');
  out.push(...(done.length ? done.slice(0, 6).map((e) => `- ${bullet(e)}`) : ['- Mark entries as worked in the work log and they show up here.']));
  if (tech.length) out.push('', 'Techniques', `- ${tech.map((t) => (t.n > 1 ? `${t.name} (${t.n}x)` : t.name)).join(', ')}`);
  if (ideas.length) out.push('', 'Ideas I originated', ...ideas.map((e) => `- ${upperFirst(ideaText(e))} (${monthYear(e.date)})`));
  if (solved.length) out.push('', 'Problems I solved', ...solved.slice(-4).map(({ problem, fix }) => `- Did not work: ${lowerFirst(clean(problem.did))}. What did: ${inline(fix)}.`));
  const a = monthYear(list[0].date, 'long');
  const b = monthYear(list[list.length - 1].date, 'long');
  out.push('', `Based on ${list.length} ${list.length === 1 ? 'entry' : 'entries'} from ${a === b ? a : `${a} to ${b}`}.`);
  return out.join('\n');
}

// One paragraph for a cover letter, with blanks for the job.
export function coverLetter({ lab, member, entries }) {
  const list = chrono(entries);
  if (!list.length) return '';
  const p = jobProfile(lab, member);
  const projects = jobProjects(lab, list);
  const solved = problemsSolved(list).pop();
  const recent = wins(list, new Set(solved ? [solved.fix.id] : [])).slice(0, 2).reverse();
  const tech = techniques(list).slice(0, 3).map((t) => lowerFirst(t.name));
  const parts = [projects.length ? `As ${article(p.position)} ${lowerFirst(p.position)} in ${where(p)}, I ${workOn(projects)}.` : `I am ${article(p.position)} ${lowerFirst(p.position)} in ${where(p)}.`];
  if (recent.length) parts.push(recent.every(verbFirst) ? `Recently I ${listOf(recent.map(inline))}.` : `Recent work: ${recent.map(inline).join('; ')}.`);
  if (solved) parts.push(`Not everything worked the first time: ${turnaround(solved)}.`);
  if (tech.length) parts.push(`This work has given me hands-on experience with ${listOf(tech)}.`);
  parts.push('I would bring the same approach to [the role] at [the organization].');
  return parts.join(' ');
}

// A short third-person bio. It uses the person's first name instead of a pronoun.
export function shortBio({ lab, member, entries }) {
  const list = chrono(entries);
  if (!list.length) return '';
  const p = jobProfile(lab, member);
  const projects = jobProjects(lab, list);
  const tech = techniques(list).slice(0, 3).map((t) => lowerFirst(t.name));
  const out = [`${p.name} ${p.left ? 'was' : 'is'} ${article(p.position)} ${lowerFirst(p.position)} in ${where(p)}${projects.length ? `, working on ${listOf(projects)}` : ''}.`];
  if (tech.length) out.push(`${p.first}'s work uses ${listOf(tech)}.`);
  const idea = list.filter((e) => e.type === 'idea').pop();
  if (idea) out.push(`${p.first} ${p.left ? 'proposed' : 'is exploring'} ${lowerFirst(ideaText(idea))}.`);
  return out.join(' ');
}

// Every technique with how often and how recently it was used: for a skills section,
// or to answer "how much experience do you have with X?" in an interview.
export function skillsList({ entries }) {
  const tech = techniques(entries);
  if (!tech.length) return '';
  return ['Skills and techniques', ...tech.map((t) => `- ${t.name}: used ${t.n} ${t.n === 1 ? 'time' : 'times'}, most recently ${monthYear(t.latest.date)} (${lowerFirst(clean(t.latest.did))})`)].join('\n');
}

const MAKERS = { cv: cvEntry, summary: researchSummary, cover: coverLetter, bio: shortBio, skills: skillsList };
export const jobText = (kind, args) => (MAKERS[kind] || cvEntry)(args);

// What would make the materials stronger, in the order it helps most.
export function jobTips(entries) {
  const tips = [];
  if (!entries.some((e) => e.worked === 'yes')) tips.push('Answer "Did it work?" on your entries. The ones that worked become your bullets.');
  if (!entries.some((e) => clean(e.result))) tips.push('Add a result to an entry, such as a number, and the bullet says what you achieved.');
  if (!entries.some((e) => clean(e.process))) tips.push('Add the technique you used to an entry and it joins your skills.');
  return tips;
}

// Inventions in these entries that have no disclosure package yet.
// A CV or cover letter sent outside the lab can count as a public disclosure, so the person should check first.
export function undisclosed(lab, entries) {
  const exported = new Set((lab.exports || []).map((x) => x.invId));
  const ids = [...new Set(entries.map((e) => e.invention).filter(Boolean))];
  return ids.filter((id) => !exported.has(id)).map((id) => lab.inventions.find((i) => i.id === id)?.title).filter(Boolean);
}
