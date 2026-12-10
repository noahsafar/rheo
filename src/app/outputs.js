// What Rheo hands back: the disclosure package, lab meeting slides and the weekly digest email.
// Everything is built only from the lab's confirmed records, entries and answers.

import { readiness, ledger, CATEGORY, fmtDate, isoDay, earliest } from './record.js';
import { downloadBlob, safeName } from './util.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const csvCell = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;

export const STAGES = [
  'Idea only',
  'Early lab results',
  'Working prototype in the lab',
  'Tested in animals or on people',
  'Ready for a partner to develop',
];

// Sections follow the usual university invention disclosure form. Not yet checked field by field against
// Yale Ventures' own form, which sits behind Yale sign-in.
export function disclosureSections(lab, inv) {
  const a = lab.answers?.[inv.id] || {};
  const r = readiness(lab, inv);
  const led = ledger(lab, inv);
  const ev = r.evidence;
  const first = earliest(ev, 'conception') || earliest(ev);
  const firstData = earliest(ev, 'data');
  const publicEv = ev.filter((e) => e.req === 'public');
  const fundingEv = ev.filter((e) => e.req === 'funding');
  const mtaEv = ev.filter((e) => e.req === 'mta');
  return [
    { id: 'title', label: '1. Title of the invention', text: a.title || inv.title },
    { id: 'summary', label: '2. What it is and the problem it solves', text: a.summary || inv.summary || '' },
    { id: 'advantages', label: '3. What makes it better than what exists', text: a.advantages || '' },
    {
      id: 'contributors',
      label: '4. Contributors and what each did',
      text: led
        .map((l) => {
          const span = !l.first ? '' : isoDay(l.first) === isoDay(l.last) ? fmtDate(l.first) : `${fmtDate(l.first)} to ${fmtDate(l.last)}`;
          return `${l.member.name}${l.member.role === 'pi' ? ' (PI)' : ''}${l.member.status === 'left' ? ' (has left the lab)' : ''}: ${(a.contrib?.[l.id] || '').trim() || (l.cats.length ? `records of ${l.cats.join(', ').toLowerCase()}` : 'contribution not described')}${l.first ? `. ${l.items.length} record${l.items.length === 1 ? '' : 's'}, ${span}` : ''}`;
        })
        .join('\n'),
      note: 'Inventorship is decided by patent counsel. This lists everyone with confirmed records.',
    },
    {
      id: 'dates',
      label: '5. Key dates',
      text: [
        `Idea first recorded: ${a.conceived ? fmtDate(a.conceived) : first ? fmtDate(first.date) : 'unknown'}${first ? ` (${first.title})` : ''}`,
        `First data showing it works: ${firstData ? `${fmtDate(firstData.date)} (${firstData.title})` : 'none confirmed yet'}`,
      ].join('\n'),
    },
    { id: 'stage', label: '6. Stage of development', text: a.stage || '' },
    {
      id: 'public',
      label: '7. Public disclosures (past and planned)',
      text: [
        ...publicEv.map((e) => `${fmtDate(e.date)}: ${e.title}`),
        a.publicText || '',
        a.publicNone && !publicEv.length ? 'None. Nothing about this invention has been shared outside the lab.' : '',
        a.planned ? `Planned: ${a.planned}` : '',
      ].filter(Boolean).join('\n'),
    },
    {
      id: 'funding',
      label: '8. Funding and sponsors',
      text: [a.funding || '', ...fundingEv.map((e) => `Record: ${e.title} (${fmtDate(e.date)})`)].filter(Boolean).join('\n'),
    },
    {
      id: 'mta',
      label: '9. Outside materials, agreements and collaborators',
      text: [a.mtaText || '', ...mtaEv.map((e) => `Record: ${e.title} (${fmtDate(e.date)})`), a.mtaNone && !mtaEv.length ? 'None.' : ''].filter(Boolean).join('\n'),
    },
    { id: 'applications', label: '10. Possible uses and interested companies', text: a.applications || '' },
  ];
}

function packageHtml(lab, inv) {
  const r = readiness(lab, inv);
  const secs = disclosureSections(lab, inv);
  const gaps = r.checks.filter((c) => c.status !== 'done');
  const rows = r.evidence
    .map(
      (e, i) =>
        `<tr><td>${i + 1}</td><td>${esc(fmtDate(e.date))}</td><td>${e.link ? `<a href="${esc(e.link)}">${esc(e.title)}</a>` : esc(e.title)}</td><td>${esc(e.where)}</td><td>${esc(CATEGORY[e.req])}</td><td>${esc(lab.members.find((m) => m.id === e.owner)?.name || '')}</td></tr>`
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(secs[0].text)}: invention disclosure</title>
<style>body{font:15px/1.5 Georgia,serif;max-width:760px;margin:40px auto;padding:0 24px;color:#141a2b}h1{font-size:26px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 6px;font-family:system-ui,sans-serif}
.meta{color:#4a5368;font-family:system-ui,sans-serif;font-size:13px}.box{border:1px solid #d8dde6;border-radius:8px;padding:10px 14px;margin:16px 0;font-family:system-ui,sans-serif;font-size:13px}
p{white-space:pre-wrap;margin:0}.empty{color:#a8640c}.note{color:#6f778a;font-size:13px;font-family:system-ui,sans-serif}table{border-collapse:collapse;width:100%;font:12px system-ui,sans-serif}td,th{border-bottom:1px solid #e7eaf0;padding:5px 6px;text-align:left;vertical-align:top}
@media print{a{color:inherit}}</style></head><body>
<div class="meta">Invention disclosure prepared with Rheo · ${esc(lab.name)}, ${esc(lab.institution)} · ${esc(fmtDate(new Date().toISOString()))}</div>
<h1>${esc(secs[0].text)}</h1>
<div class="box"><b>Readiness ${r.score}/100.</b> ${gaps.length ? `Still open: ${gaps.map((g) => esc(g.label.toLowerCase())).join('; ')}.` : 'Every section of the record is complete.'} Every record below is linked to its original file or entry; Rheo keeps no copies.</div>
${r.checks.filter((c) => c.warn).map((c) => `<div class="box" style="border-color:#b3261e;color:#8c1d18"><b>Public disclosure.</b> ${esc(c.warn)}</div>`).join('')}
${secs.slice(1).map((s) => `<h2>${esc(s.label.replace(/^\d+\. /, ''))}</h2>${s.text ? `<p>${esc(s.text)}</p>` : '<p class="empty">Not answered yet.</p>'}${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}`).join('\n')}
<h2>Records index (${r.evidence.length})</h2>
<table><thead><tr><th>#</th><th>Date</th><th>Record</th><th>Where</th><th>Shows</th><th>By</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note" style="margin-top:20px">Made with Rheo</p>
</body></html>`;
}

function recordsCsv(lab, inv) {
  const r = readiness(lab, inv);
  const head = ['date', 'record', 'location', 'path', 'link', 'shows', 'contributor', 'confirmed_by', 'confirmed_at'];
  const rows = r.evidence.map((e) => [
    isoDay(e.date),
    e.title,
    e.where,
    e.file?.path || '',
    e.link || '',
    CATEGORY[e.req],
    lab.members.find((m) => m.id === e.owner)?.name || '',
    lab.members.find((m) => m.id === e.confirmedBy)?.name || '',
    e.confirmedAt ? isoDay(e.confirmedAt) : '',
  ]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

function intakeJson(lab, inv) {
  const r = readiness(lab, inv);
  const secs = disclosureSections(lab, inv);
  const a = lab.answers?.[inv.id] || {};
  return JSON.stringify(
    {
      schema: 'rheo.disclosure.v1',
      generated: new Date().toISOString(),
      lab: { name: lab.name, institution: lab.institution, pi: lab.members.find((m) => m.role === 'pi')?.name },
      invention: Object.fromEntries(secs.map((s) => [s.id, s.text])),
      conceived: a.conceived || isoDay(earliest(r.evidence, 'conception')?.date) || null,
      contributors: ledger(lab, inv).map((l) => ({ name: l.member.name, email: l.member.email || null, status: l.member.status, contribution: a.contrib?.[l.id] || null, records: l.items.length, first: isoDay(l.first) || null, last: isoDay(l.last) || null })),
      readiness: { score: r.score, checks: r.checks.map((c) => ({ id: c.id, label: c.label, status: c.status, detail: c.detail })) },
      records: r.evidence.map((e) => ({ date: isoDay(e.date), title: e.title, path: e.file?.path || null, link: e.link, shows: CATEGORY[e.req], contributor: lab.members.find((m) => m.id === e.owner)?.name || null })),
    },
    null,
    2
  );
}

export async function exportPackage(lab, inv) {
  const { default: JSZip } = await import('jszip');
  const title = safeName(lab.answers?.[inv.id]?.title || inv.title);
  const zip = new JSZip();
  zip.file(`${title} - disclosure.html`, packageHtml(lab, inv));
  zip.file(`${title} - records index.csv`, recordsCsv(lab, inv));
  zip.file(`${title} - intake.json`, intakeJson(lab, inv));
  zip.file('README.txt', 'Open the .html file in a browser to read or print the disclosure (File > Print > Save as PDF).\nThe .csv lists every record with its original location. The .json is the same disclosure in a structured form for intake systems.\nMade with Rheo.\n');
  downloadBlob(`${title} - Rheo disclosure package.zip`, await zip.generateAsync({ type: 'blob' }));
}

export function previewPackage(lab, inv) {
  const w = window.open('', '_blank');
  if (w) {
    w.document.write(packageHtml(lab, inv));
    w.document.close();
  }
}

// ---------- Lab meeting slides ----------

export async function makeSlides(lab, entries, { author, title }) {
  const { default: PptxGenJS } = await import('pptxgenjs');
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  const INK = '141A2B';
  const STAIN = '2A3CA8';
  const MUTED = '6F778A';
  const footer = (s) => s.addText(`${lab.name} · Made with Rheo`, { x: 0.5, y: 7.0, w: 12, h: 0.3, fontSize: 10, color: MUTED });
  const invName = (id) => lab.inventions.find((i) => i.id === id)?.title;
  const sorted = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));

  let s = pptx.addSlide();
  s.background = { color: 'F3F5F8' };
  s.addText(title || 'Lab meeting update', { x: 0.7, y: 2.4, w: 12, h: 1, fontSize: 40, bold: true, color: INK });
  const span = sorted[0]?.date === sorted[sorted.length - 1]?.date ? fmtDate(sorted[0]?.date) : `${fmtDate(sorted[0]?.date)} to ${fmtDate(sorted[sorted.length - 1]?.date)}`;
  s.addText(`${author}\n${span}`, { x: 0.7, y: 3.5, w: 12, h: 1, fontSize: 20, color: MUTED });
  footer(s);

  s = pptx.addSlide();
  s.addText('This period', { x: 0.5, y: 0.4, w: 12, h: 0.7, fontSize: 28, bold: true, color: INK });
  s.addText(
    sorted.map((e) => ({ text: `${fmtDate(e.date, { month: 'short', day: 'numeric' })}: ${e.did}${e.worked === 'yes' ? '  ✓' : e.worked === 'no' ? '  ✗' : ''}`, options: { bullet: true, breakLine: true } })),
    { x: 0.6, y: 1.3, w: 12, h: 5.4, fontSize: 18, color: INK, valign: 'top' }
  );
  footer(s);

  for (const e of sorted) {
    s = pptx.addSlide();
    s.addText(e.did, { x: 0.5, y: 0.4, w: 12.3, h: 1.1, fontSize: 26, bold: true, color: INK, valign: 'top' });
    const meta = [fmtDate(e.date), invName(e.invention), { experiment: 'Experiment', idea: 'Idea', protocol: 'Protocol change', note: 'Note' }[e.type]].filter(Boolean).join(' · ');
    s.addText(meta, { x: 0.5, y: 1.5, w: 12, h: 0.4, fontSize: 14, color: STAIN });
    const body = [];
    if (e.result) body.push({ text: 'Result', options: { bold: true, breakLine: true } }, { text: e.result, options: { breakLine: true } });
    if (e.worked) body.push({ text: `\nDid it work? ${{ yes: 'Yes', no: 'No', partly: 'Partly' }[e.worked]}`, options: { bold: true, breakLine: true } });
    if (e.next) body.push({ text: '\nNext', options: { bold: true, breakLine: true } }, { text: e.next, options: { breakLine: true } });
    if (body.length) s.addText(body, { x: 0.5, y: 2.1, w: 12.3, h: 4.6, fontSize: 18, color: INK, valign: 'top' });
    footer(s);
  }

  const failed = sorted.filter((e) => e.worked === 'no' || e.worked === 'partly');
  const nexts = sorted.filter((e) => e.next);
  if (failed.length || nexts.length) {
    s = pptx.addSlide();
    s.addText('Open questions and next steps', { x: 0.5, y: 0.4, w: 12, h: 0.7, fontSize: 28, bold: true, color: INK });
    s.addText(
      [
        ...failed.map((e) => ({ text: `Didn't fully work: ${e.did}`, options: { bullet: true, breakLine: true } })),
        ...nexts.map((e) => ({ text: e.next, options: { bullet: true, breakLine: true } })),
      ],
      { x: 0.6, y: 1.3, w: 12, h: 5.4, fontSize: 18, color: INK, valign: 'top' }
    );
    footer(s);
  }
  await pptx.writeFile({ fileName: `${safeName(title || 'Lab meeting')} - ${safeName(author)}.pptx` });
}

// ---------- Weekly digest email ----------

export function digestMailto({ lab, items, to, appUrl }) {
  // Mail apps cut long links short, so the email lists the best few and points to the rest.
  const top = items.slice(0, 8);
  const lines = top.map((s, i) => `${i + 1}. ${s.file.name} (${fmtDate(s.file.modified)}) for ${s.inv.title}`);
  const more = items.length - top.length;
  const body = `${items.length} file${items.length === 1 ? ' looks' : 's look'} like ${items.length === 1 ? 'it belongs' : 'they belong'} to your inventions. Confirm or skip each one, about five minutes:\n${appUrl}#/digest\n\n${lines.join('\n')}${more > 0 ? `\n...and ${more} more` : ''}\n\nRheo reads only names, folders and dates. Nothing joins the record until someone confirms it.`;
  return `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(`Rheo weekly digest: ${items.length} to confirm for ${lab.name}`)}&body=${encodeURIComponent(body)}`;
}
