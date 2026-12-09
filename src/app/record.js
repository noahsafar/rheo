// The invention record: which files belong to an invention, what each one proves,
// how ready the disclosure is, and what is still missing.
// Everything here is computed from file names, folders, dates and authors, plus what the lab confirms.
// No browser APIs in this file, so it runs under `npm test`.

export const DAY = 86400000;

export const REQS = [
  { id: 'conception', label: 'Dated record of the idea', weight: 20, min: 1,
    help: 'The earliest dated note, sketch, message or proposal that shows the idea and who had it.',
    fix: 'Confirm the earliest file that shows the idea, or log a "New idea" entry in the work log.' },
  { id: 'data', label: 'Data showing it works', weight: 20, min: 3,
    help: 'Results that show the invention does what you claim: raw data, analysis, figures.',
    fix: 'Confirm data, analysis or figure files from the digest, or add the folder that holds them.' },
  { id: 'protocol', label: 'Methods someone else could repeat', weight: 15, min: 1,
    help: 'Protocols or methods for making and testing it.',
    fix: 'Confirm a protocol or methods file, or log a "Protocol change" entry describing the method.' },
  { id: 'contributors', label: 'Every contributor accounted for', weight: 15, min: 1,
    help: 'Each person who worked on it has a confirmed record or a described contribution. Inventorship itself is decided by patent counsel.',
    fix: "Set who made each confirmed file, or describe each person's part in the disclosure questions." },
  { id: 'public', label: 'Public disclosures listed', weight: 10, min: 0,
    help: 'Talks, posters, abstracts, theses and preprints that mention the work, with dates. Public disclosure can limit patent rights.',
    fix: 'Confirm any abstract, poster, talk or preprint, or answer "Has anyone outside the lab seen it?" in the disclosure questions.' },
  { id: 'funding', label: 'Funding sources', weight: 10, min: 1,
    help: 'Grants and sponsors that paid for the work, since sponsors can have rights.',
    fix: 'Confirm a grant file, or name the funding in the disclosure questions.' },
  { id: 'mta', label: 'Outside materials and agreements', weight: 10, min: 1,
    help: 'Material transfer agreements, licenses or collaborations for anything from outside the lab.',
    fix: 'Confirm the agreement file, or answer in the disclosure questions that no outside materials were used.' },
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

// Words too common in file names to say anything about which invention a file belongs to.
const STOP = new Set(
  'a an and the of for to in on with by from at as is are be or our new using based via into its it this that we lab study project final draft copy v1 v2 v3 rev'.split(' ')
);
// Words that sound specific in a title but match half of any lab's drive.
const BROAD = new Set(
  'novel method methods system systems device devices approach improved platform technique tool use uses data analysis test tests results'.split(' ')
);

// "calibrationRun" is two words, but "siRNA", "qPCR" and "mRNA" are one.
const splitCamel = (s) => s.replace(/([a-z]{3})(?=[A-Z][a-z])/g, '$1 ');

export function tokens(s) {
  return splitCamel(s || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOP.has(t) && !/^\d+$/.test(t));
}

// Light English stemming so "hydrogels" matches "hydrogel" and "printing" matches "printed".
export function stem(t) {
  let s = t.replace(/ies$/, 'y').replace(/(ss|x|ch|sh)es$/, '$1').replace(/([^s])s$/, '$1');
  const cut = s.replace(/(ing|ed)$/, '');
  if (cut.length >= 4) s = cut;
  return s;
}

// Folder names like "Data" or "Protocols" say what kind of file is inside, not which project it belongs to.
const HOUSEKEEPING = new Set('admin misc old archive archived docs documents files notes reading shared general folder backup temp tmp other stuff sample samples lab labs team group people personal desktop downloads onedrive drive'.split(' '));
export function isGenericWord(t) {
  return STOP.has(t) || BROAD.has(t) || HOUSEKEEPING.has(t) || RULES.some(([, re]) => re.test(t));
}

export function suggestKeywords(title) {
  // Title words only: words from a description pull in too many unrelated files.
  const seen = new Set();
  return tokens(title)
    .filter((t) => t.length > 2 && !BROAD.has(t) && !seen.has(t) && seen.add(t))
    .slice(0, 8);
}

const DATA_EXT = new Set(
  'csv xlsx xls tsv mat h5 hdf5 fcs czi nd2 lif tif tiff raw dat json npy sav pzfx jmp ab1 fasta fastq xml txt png jpg jpeg svg ipynb py r m rmd stl step stp sldprt sldasm f3d dwg dxf iges igs'.split(' ')
);

// Checked in order: the first rule that matches the folder and file name wins.
const RULES = [
  ['mta', /\b(mta|cda|nda)\b|material transfer|\bagreements?\b|\blicen[sc]e|\bcontracts?\b|collaborat/],
  ['funding', /\b(grants?|nih|nsf|darpa|doe|award|budget|r01|r21|r35|k99|sbir|sttr|sponsor|funding|blavatnik)\b|progress report|specific aims/],
  ['public', /\b(abstract|poster|talk|preprint|biorxiv|medrxiv|arxiv|thesis|dissertation|conference|symposium|seminar|manuscript|published|publication)\b/],
  ['protocol', /\b(protocols?|sop|sops|methods?|procedure|recipe|workflow)\b|how to/],
  ['conception', /\b(ideas?|concept|sketch|sketches|brainstorm|proposal|invention|whiteboard|napkin)\b/],
  ['data', /\b(data|raw|results?|assay|measurements?|analysis|figures?|fig|plots?|run|runs|trial|trials|test|tests|experiments?|images?|imaging|scan|scans|qpcr|elisa|western|facs|sem|tem|cad)\b/],
];

export function categorize(file) {
  const base = splitCamel(file.folder + ' ' + file.name).toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  // Also try with letters and digits split apart, so "Fig2" reads as "fig 2" while "R01" still reads as "r01".
  const text = base + ' ' + base.replace(/([a-z])(\d)/g, '$1 $2');
  for (const [cat, re] of RULES) if (re.test(text)) return cat;
  return DATA_EXT.has(file.ext) ? 'data' : 'other';
}

// A bare date ("2026-12-09") is a calendar day, not UTC midnight, so it shows the same day in every time zone.
const asDate = (iso) => new Date(/^\d{4}-\d\d-\d\d$/.test(iso) ? iso + 'T12:00:00' : iso);
export const fmtDate = (iso, opts = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  iso ? asDate(iso).toLocaleDateString('en-US', opts) : '';
export const isoDay = (iso) => {
  if (!iso) return '';
  if (/^\d{4}-\d\d-\d\d$/.test(iso)) return iso;
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Guess who made a file: an author from Microsoft 365, or the member whose name sits closest to the file in its path.
// The top folder is skipped because it usually carries the lab's own name ("Marsh Lab"), which would credit the PI for everything.
export function guessOwner(file, members) {
  if (file.author) {
    const a = file.author.toLowerCase();
    const m = members.find((x) => x.name.toLowerCase() === a || (x.email && x.email.toLowerCase() === a));
    if (m) return m.id;
  }
  const segs = file.path.toLowerCase().split('/');
  const rest = segs.length > 1 ? segs.slice(1).join('/') : segs[0];
  let best = null;
  let bestAt = -1;
  for (const m of members) {
    for (const part of m.name.toLowerCase().split(/\s+/).filter((p) => p.length > 2)) {
      const re = new RegExp(`(?<![a-z])${escapeRe(part)}(?![a-z])`, 'g');
      for (const hit of rest.matchAll(re)) {
        if (hit.index > bestAt) {
          bestAt = hit.index;
          best = m.id;
        }
      }
    }
  }
  return best;
}

const tokenCache = new Map();
function fileTokens(file) {
  let t = tokenCache.get(file.path);
  if (!t) {
    t = { name: new Set(tokens(file.name).map(stem)), folder: new Set(tokens(file.folder).map(stem)) };
    if (tokenCache.size > 60000) tokenCache.clear();
    tokenCache.set(file.path, t);
  }
  return t;
}

const quoteList = (xs) => xs.map((x) => `"${x}"`).join(', ');

// Score one file against one invention, with the reasons a person can check.
// 2 or more means "worth suggesting": a keyword in the folder (2), in the name (3), or a folder the lab picked (4).
export function scoreFile(file, inv) {
  const kws = (inv.keywords || []).map((k) => k.toLowerCase().trim()).filter(Boolean);
  const t = fileTokens(file);
  const inName = [];
  const inFolder = [];
  const why = [];
  let score = 0;
  const picked = (inv.folders || []).find((f) => file.path.startsWith(f + '/'));
  if (picked) {
    score += 4;
    why.push(`it is in "${picked.split('/').pop()}", a folder you picked`);
  }
  for (const k of kws) {
    const ks = tokens(k).map(stem);
    if (!ks.length) continue;
    if (ks.every((x) => t.name.has(x))) {
      score += 3;
      inName.push(k);
    } else if (ks.every((x) => t.folder.has(x))) {
      score += 2;
      inFolder.push(k);
    } else if (ks.some((x) => t.name.has(x) || t.folder.has(x))) {
      score += 0.5;
    }
  }
  if (inName.length) why.push(`the name mentions ${quoteList(inName)}`);
  if (inFolder.length) why.push(`it sits in a folder about ${quoteList(inFolder)}`);
  if (score >= 2 && inv.started && file.modified && new Date(file.modified) >= new Date(inv.started).getTime() - 30 * DAY) {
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

// Every waiting suggestion across the lab's inventions. A file that fits two inventions appears once, under the stronger match.
export function allSuggestions(lab) {
  const best = new Map();
  for (const inv of lab.inventions) {
    for (const s of suggestions(lab, inv, Infinity)) {
      const prev = best.get(s.file.id);
      if (!prev || s.score > prev.score) best.set(s.file.id, { ...s, inv });
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score || new Date(a.file.modified) - new Date(b.file.modified));
}

export function pendingCount(lab, inv) {
  return suggestions(lab, inv, Infinity).length;
}

const ENTRY_REQ = { idea: 'conception', experiment: 'data', protocol: 'protocol', note: 'other' };

// Confirmed evidence: confirmed files plus work entries tagged to this invention, oldest first.
// "Only me" entries never reach the record.
export function evidence(lab, inv) {
  const m = matchesFor(lab, inv.id);
  const byId = Object.fromEntries(lab.files.map((f) => [f.id, f]));
  const files = Object.entries(m)
    .filter(([id, v]) => v.status === 'confirmed' && byId[id])
    .map(([id, v]) => ({ kind: 'file', id, file: byId[id], req: v.req, owner: v.owner, date: byId[id].modified, title: byId[id].name, where: byId[id].folder, link: byId[id].webUrl, confirmedBy: v.by, confirmedAt: v.at }));
  const entries = (lab.entries || [])
    .filter((e) => e.invention === inv.id && e.visibility !== 'me')
    .map((e) => ({ kind: 'entry', id: e.id, entry: e, req: ENTRY_REQ[e.type] || 'other', owner: e.author, date: e.date, title: e.did, where: 'Work log', link: null }));
  return [...files, ...entries].sort((a, b) => asDate(a.date) - asDate(b.date));
}

export function readiness(lab, inv) {
  const ev = evidence(lab, inv);
  const a = lab.answers?.[inv.id] || {};
  const memberById = Object.fromEntries(lab.members.map((x) => [x.id, x]));
  const contributors = (inv.contributors || []).filter((id) => memberById[id]);
  const checks = REQS.map((base) => {
    const req = { ...base };
    const items = ev.filter((e) => e.req === req.id);
    let status = items.length >= req.min ? 'done' : items.length ? 'partial' : 'gap';
    let detail = items.length ? `${items.length} confirmed record${items.length === 1 ? '' : 's'}` : 'Nothing confirmed yet';
    if (req.id === 'data' && status === 'partial') detail += `, ${req.min} needed`;
    if (req.id === 'contributors') {
      const missing = contributors.filter((c) => !ev.some((e) => e.owner === c) && !(a.contrib?.[c] || '').trim());
      if (!contributors.length) {
        status = 'gap';
        detail = 'No contributors named yet';
      } else {
        status = missing.length === 0 ? 'done' : missing.length < contributors.length ? 'partial' : 'gap';
        // Anyone with a confirmed record counts as a contributor too, even if nobody named them.
        const everyone = new Set([...contributors, ...ev.map((e) => e.owner).filter((id) => memberById[id])]).size;
        detail = missing.length
          ? `${missing.map((c) => memberById[c].name).join(', ')} ${missing.length === 1 ? 'has' : 'have'} no confirmed record or described contribution`
          : everyone === 1 ? 'The one contributor is accounted for' : `All ${everyone} contributors are accounted for`;
      }
      return { ...req, status, detail, items: [], missing };
    }
    if (req.id === 'public') {
      if (items.length) {
        const graceEnds = new Date(asDate(items[0].date).getTime() + 365 * DAY);
        status = 'done';
        detail = `${items.length} listed. First: ${items[0].title} (${fmtDate(items[0].date)})`;
        req.warn = `If this was shared outside the lab on ${fmtDate(items[0].date)}, a US patent must be filed within a year of that date, by ${fmtDate(graceEnds.toISOString())}${graceEnds < new Date() ? ', which has passed' : ''}. Most other countries allow no grace period. Tell Yale Ventures now.`;
      } else if (a.publicNone) {
        status = 'done';
        detail = 'PI says nothing has been made public';
      } else if ((a.publicText || '').trim()) {
        status = 'done';
        detail = 'Described in the disclosure answers';
      } else {
        status = 'gap';
        detail = 'Not answered: has anyone outside the lab seen it?';
      }
    }
    if (req.id === 'funding' && status !== 'done' && (a.funding || '').trim()) {
      status = 'done';
      detail = 'Named in the disclosure answers';
    }
    if (req.id === 'mta' && status !== 'done' && (a.mtaNone || (a.mtaText || '').trim())) {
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
  return [...rows.entries()]
    .filter(([id]) => lab.members.some((x) => x.id === id))
    .map(([id, items]) => {
      const m = lab.members.find((x) => x.id === id);
      return { id, member: m, items, first: items[0]?.date, last: items[items.length - 1]?.date, cats: [...new Set(items.map((i) => CATEGORY[i.req]))] };
    });
}

export function earliest(ev, req) {
  const xs = ev.filter((e) => !req || e.req === req);
  return xs.length ? xs[0] : null;
}

// Folders (up to three levels deep) with how many files sit under each, for picking the ones that belong to an invention.
export function folderTree(files, depth = 3) {
  const count = new Map();
  for (const f of files) {
    const segs = f.path.split('/').slice(0, -1);
    for (let d = 1; d <= Math.min(depth, segs.length); d++) {
      const key = segs.slice(0, d).join('/');
      count.set(key, (count.get(key) || 0) + 1);
    }
  }
  return [...count.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([path, n]) => ({ path, n, depth: path.split('/').length, name: path.split('/').pop() }));
}
