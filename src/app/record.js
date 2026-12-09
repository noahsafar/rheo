// The invention record: which files belong to an invention, what each one proves,
// how ready the disclosure is, and what is still missing.
// Everything here is computed from file names, folders, dates and authors, plus what the lab confirms.

export const DAY = 86400000;

export const REQS = [
  { id: 'conception', label: 'Dated record of the idea', weight: 20, min: 1,
    help: 'The earliest dated note, sketch, message or proposal that shows the idea and who had it.',
    fix: 'Confirm the earliest file that shows the idea, or log an "Idea" entry with the date it started.' },
  { id: 'data', label: 'Data showing it works', weight: 20, min: 3,
    help: 'Results that show the invention does what you claim: raw data, analysis, figures.',
    fix: 'Confirm data, analysis or figure files from the digest, or point Rheo at the folder that holds them.' },
  { id: 'protocol', label: 'Methods someone else could repeat', weight: 15, min: 1,
    help: 'Protocols or methods for making and testing it.',
    fix: 'Confirm a protocol or methods file, or log a "Protocol" entry describing the method.' },
  { id: 'contributors', label: 'Every contributor accounted for', weight: 15, min: 1,
    help: 'Each person who worked on it has at least one confirmed record. Inventorship itself is decided by patent counsel.',
    fix: 'Set who made each confirmed file, or remove people who did not work on it.' },
  { id: 'public', label: 'Public disclosures listed', weight: 10, min: 0,
    help: 'Talks, posters, abstracts, theses and preprints that mention the work, with dates. Public disclosure can limit patent rights.',
    fix: 'Confirm any abstract, poster, talk or preprint, or answer "Who has seen it?" in the disclosure questions.' },
  { id: 'funding', label: 'Funding sources', weight: 10, min: 1,
    help: 'Grants and sponsors that paid for the work, since sponsors can have rights.',
    fix: 'Confirm a grant file or name the funding in the disclosure questions.' },
  { id: 'mta', label: 'Outside materials and agreements', weight: 10, min: 1,
    help: 'Material transfer agreements, licenses or collaborations for anything from outside the lab.',
    fix: 'Confirm the agreement file, or answer that no outside materials were used.' },
];

export const CATEGORY = {
  conception: 'Idea',
  data: 'Data',
  protocol: 'Method',
  public: 'Public disclosure',
  funding: 'Funding',
  mta: 'Agreement',
  other: 'Other',
};

const STOP = new Set(
  'a an and the of for to in on with by from at as is are be or our new using based via into its it this that we lab study project final draft copy v1 v2 v3 rev'.split(' ')
);

export function tokens(s) {
  return (s || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOP.has(t) && !/^\d+$/.test(t));
}

// Crude English stemming so "hydrogels" matches "hydrogel" and "sensing" matches "sensor".
const stem = (t) => t.replace(/(ings|ing|ers|er|es|s|ed)$/, '').slice(0, 7);

export function suggestKeywords(title, summary = '') {
  const seen = new Set();
  // Title words only: summary words ("measures", "wearable") pull in too many unrelated files.
  return tokens(title).filter((t) => !seen.has(t) && seen.add(t)).slice(0, 8);
}

const EXT = {
  data: ['csv', 'xlsx', 'xls', 'tsv', 'mat', 'h5', 'hdf5', 'fcs', 'czi', 'nd2', 'lif', 'tif', 'tiff', 'raw', 'dat', 'json', 'npy', 'sav', 'pzfx', 'jmp', 'ab1', 'fasta', 'fastq', 'xml', 'txt', 'png', 'jpg', 'jpeg', 'svg', 'ipynb', 'py', 'r', 'm', 'rmd'],
  docs: ['docx', 'doc', 'pdf', 'md', 'rtf', 'odt', 'pages', 'tex'],
  slides: ['pptx', 'ppt', 'key'],
  cad: ['stl', 'step', 'stp', 'sldprt', 'sldasm', 'f3d', 'dwg', 'dxf', 'iges', 'igs'],
};

const RULES = [
  ['mta', /\b(mta|material transfer|agreement|license|licence|cda|nda|contract|collaborat)/],
  ['funding', /\b(grant|nih|nsf|darpa|award|budget|r01|r21|k99|sponsor|funding|progress report|blavatnik|aims page|specific aims)/],
  ['public', /\b(abstract|poster|talk|preprint|biorxiv|arxiv|thesis|dissertation|conference|symposium|seminar|manuscript|submission|paper|published|presentation)/],
  ['protocol', /\b(protocol|sop|method|procedure|recipe|synthesis steps|how to|workflow)/],
  ['conception', /\b(idea|concept|sketch|brainstorm|proposal|invention|disclosure|whiteboard|napkin|notebook|aims)/],
  ['data', /\b(data|raw|result|assay|measurement|analysis|figure|fig|plot|run|trial|test|exp|experiment|image|imaging|scan|qpcr|elisa|western|facs|sem|tem)/],
];

export function categorize(file) {
  const text = ' ' + (file.folder + ' ' + file.name).toLowerCase().replace(/[_\-.]+/g, ' ') + ' ';
  for (const [cat, re] of RULES) if (re.test(text)) return cat;
  if (EXT.data.includes(file.ext) || EXT.cad.includes(file.ext)) return 'data';
  if (EXT.slides.includes(file.ext)) return 'public';
  return 'other';
}


// A bare date ("2026-12-09") is a calendar day, not UTC midnight, so it shows the same day in every time zone.
const asDate = (iso) => new Date(/^\d{4}-\d\d-\d\d$/.test(iso) ? iso + 'T12:00:00' : iso);
export const fmtDate = (iso, opts = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  iso ? asDate(iso).toLocaleDateString('en-US', opts) : '';
export const isoDay = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

// Guess who made a file: an author from Microsoft 365, or a member's name in its path.
export function guessOwner(file, members) {
  if (file.author) {
    const a = file.author.toLowerCase();
    const m = members.find((x) => x.name.toLowerCase() === a || (x.email && x.email.toLowerCase() === a));
    if (m) return m.id;
  }
  const path = file.path.toLowerCase();
  for (const m of members) {
    const parts = m.name.toLowerCase().split(/\s+/).filter((p) => p.length > 2);
    if (parts.some((p) => new RegExp(`(^|[^a-z])${p}([^a-z]|$)`).test(path))) return m.id;
  }
  return null;
}

// Score one file against one invention, with the reasons a person can check.
export function scoreFile(file, inv) {
  const kws = (inv.keywords || []).map((k) => k.toLowerCase().trim()).filter(Boolean);
  if (!kws.length) return { score: 0, why: [] };
  const folderToks = new Set(tokens(file.folder).map(stem));
  const nameToks = new Set(tokens(file.name).map(stem));
  const inName = [];
  const inFolder = [];
  let score = 0;
  for (const k of kws) {
    const ks = tokens(k).map(stem);
    if (!ks.length) continue;
    if (ks.every((t) => nameToks.has(t))) {
      score += 3;
      inName.push(`"${k}"`);
    } else if (ks.every((t) => folderToks.has(t))) {
      score += 2;
      inFolder.push(`"${k}"`);
    } else if (ks.some((t) => nameToks.has(t) || folderToks.has(t))) {
      score += 0.5;
    }
  }
  const why = [];
  if (inName.length) why.push(`the name mentions ${inName.join(', ')}`);
  if (inFolder.length) why.push(`it sits in a folder about ${inFolder.join(', ')}`);
  if (score >= 2 && inv.started && file.modified && new Date(file.modified) >= new Date(inv.started) - 30 * DAY) {
    score += 0.5;
  }
  return { score, why };
}

export function matchesFor(lab, invId) {
  return lab.matches?.[invId] || {};
}

// Files Rheo suggests for an invention that nobody has reviewed yet, best first.
export function suggestions(lab, inv, limit = 12) {
  const decided = matchesFor(lab, inv.id);
  return lab.files
    .filter((f) => !decided[f.id])
    .map((f) => ({ file: f, ...scoreFile(f, inv) }))
    .filter((s) => s.score >= 2)
    .sort((a, b) => b.score - a.score || new Date(a.file.modified) - new Date(b.file.modified))
    .slice(0, limit)
    .map((s) => ({ ...s, req: categorize(s.file) }));
}

export function pendingCount(lab, inv) {
  return suggestions(lab, inv, 999).length;
}

const ENTRY_REQ = { idea: 'conception', experiment: 'data', protocol: 'protocol', note: 'other' };

// Confirmed evidence: confirmed files plus work entries tagged to this invention.
export function evidence(lab, inv) {
  const m = matchesFor(lab, inv.id);
  const byId = Object.fromEntries(lab.files.map((f) => [f.id, f]));
  const files = Object.entries(m)
    .filter(([, v]) => v.status === 'confirmed')
    .map(([id, v]) => byId[id] && { kind: 'file', id, file: byId[id], req: v.req, owner: v.owner, date: byId[id].modified, title: byId[id].name, where: byId[id].folder, link: byId[id].webUrl, confirmedBy: v.by, confirmedAt: v.at })
    .filter(Boolean);
  const entries = (lab.entries || [])
    .filter((e) => e.invention === inv.id && e.visibility !== 'me')
    .map((e) => ({ kind: 'entry', id: e.id, entry: e, req: ENTRY_REQ[e.type] || 'other', owner: e.author, date: e.date, title: e.did, where: 'Work log', link: null }));
  return [...files, ...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
}

export function readiness(lab, inv) {
  const ev = evidence(lab, inv);
  const a = lab.answers?.[inv.id] || {};
  const memberById = Object.fromEntries(lab.members.map((x) => [x.id, x]));
  const contributors = (inv.contributors || []).filter((id) => memberById[id]);
  const checks = REQS.map((baseReq) => {
    let req = baseReq;
    const items = ev.filter((e) => e.req === req.id);
    let status = items.length >= req.min ? 'done' : items.length ? 'partial' : 'gap';
    let detail = items.length ? `${items.length} confirmed record${items.length === 1 ? '' : 's'}` : 'Nothing confirmed yet';
    if (req.id === 'contributors') {
      const missing = contributors.filter((c) => !ev.some((e) => e.owner === c));
      if (!contributors.length) {
        status = 'gap';
        detail = 'No contributors named yet';
      } else {
        status = missing.length === 0 ? 'done' : missing.length < contributors.length ? 'partial' : 'gap';
        detail = missing.length
          ? `${missing.map((c) => memberById[c].name).join(', ')} ${missing.length === 1 ? 'has' : 'have'} no confirmed records`
          : `All ${contributors.length} contributors have confirmed records`;
      }
      return { ...req, status, detail, items: [], missing };
    }
    if (req.id === 'public') {
      if (items.length) {
        status = 'done';
        const graceEnds = new Date(new Date(items[0].date).getTime() + 365 * DAY);
        detail = `${items.length} listed. First: ${items[0].title} (${fmtDate(items[0].date)})`;
        req = { ...req, warn: `Made public on ${fmtDate(items[0].date)}. In the US a patent must be filed within a year of that, by ${fmtDate(graceEnds.toISOString())}${graceEnds < new Date() ? ', which has passed' : ''}; most other countries allow no grace period. Tell Yale Ventures now.` };
      } else if (a.publicNone) {
        status = 'done';
        detail = 'PI says nothing has been made public';
      } else if (a.publicText) {
        status = 'done';
        detail = 'Described in the disclosure answers';
      } else {
        status = 'gap';
        detail = 'Not answered: has anyone outside the lab seen it?';
      }
    }
    if (req.id === 'funding' && status !== 'done' && a.funding) {
      status = 'done';
      detail = 'Named in the disclosure answers';
    }
    if (req.id === 'mta' && status !== 'done' && (a.mtaNone || a.mtaText)) {
      status = 'done';
      detail = a.mtaNone ? 'PI says no outside materials or agreements' : 'Described in the disclosure answers';
    }
    if (req.id === 'conception' && status !== 'done' && a.conceived) {
      status = 'partial';
      detail = `Date given (${fmtDate(a.conceived)}) but no dated record confirmed`;
    }
    return { ...req, status, detail, items };
  });
  const credit = { done: 1, partial: 0.5, gap: 0 };
  const score = Math.round(checks.reduce((s, c) => s + c.weight * credit[c.status], 0));
  return { score, checks, evidence: ev };
}

export function ledger(lab, inv) {
  const ev = evidence(lab, inv);
  const rows = new Map();
  for (const id of inv.contributors || []) rows.set(id, []);
  for (const e of ev) if (e.owner) rows.set(e.owner, [...(rows.get(e.owner) || []), e]);
  return [...rows.entries()].map(([id, items]) => {
    const m = lab.members.find((x) => x.id === id) || { name: 'Unknown', role: '' };
    const dates = items.map((i) => i.date).sort();
    return { id, member: m, items, first: dates[0], last: dates[dates.length - 1], cats: [...new Set(items.map((i) => CATEGORY[i.req]))] };
  });
}

export function earliest(ev, req) {
  const xs = ev.filter((e) => !req || e.req === req);
  return xs.length ? xs[0] : null;
}
