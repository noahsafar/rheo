import test from 'node:test';
import assert from 'node:assert/strict';
import { categorize, scoreFile, suggestions, allSuggestions, readiness, ledger, guessOwner, suggestKeywords, stem, folderTree, isoDay } from '../src/app/record.js';

const file = (path, modified = '2026-03-01T12:00:00Z', extra = {}) => {
  const parts = path.split('/');
  const name = parts.pop();
  return { id: path, path, name, folder: parts.join(' / '), ext: name.includes('.') ? name.split('.').pop().toLowerCase() : '', modified, ...extra };
};

const members = [
  { id: 'pi', name: 'Elena Marsh', role: 'pi', status: 'active' },
  { id: 'jamie', name: 'Jamie Chen', role: 'member', status: 'active' },
  { id: 'priya', name: 'Priya Raman', role: 'member', status: 'left' },
];

const files = [
  file('Marsh Lab/Ideas/2025-09 whiteboard - lactate sweat patch sketch.jpg', '2025-09-12T12:00:00Z'),
  file('Marsh Lab/Sweat patch/Protocols/Electrode printing protocol v2.docx', '2026-01-14T12:00:00Z'),
  file('Marsh Lab/Sweat patch/Data/calibration run 1.csv', '2026-02-20T12:00:00Z'),
  file('Marsh Lab/Sweat patch/Data/calibration run 2.csv', '2026-03-04T12:00:00Z'),
  file('Marsh Lab/Sweat patch/Data/on-body trial Jamie.xlsx', '2026-04-11T12:00:00Z'),
  file('Marsh Lab/Sweat patch/BMES 2026 abstract - sweat lactate patch.docx', '2026-06-30T12:00:00Z'),
  file('Marsh Lab/Hydrogel/Data/Release kinetics.xlsx', '2024-08-22T12:00:00Z'),
  file('Marsh Lab/Admin/Grants/NIH R21 sweat sensing - specific aims.docx', '2025-11-15T12:00:00Z'),
  file('Marsh Lab/Admin/Agreements/MTA - Acme polymers PEDOT ink.pdf', '2026-01-05T12:00:00Z'),
  file('Marsh Lab/Admin/Safety training records.pdf', '2026-01-08T12:00:00Z'),
];

const inv = { id: 'inv1', title: 'Sweat lactate patch', keywords: ['sweat', 'lactate', 'patch'], contributors: ['pi', 'jamie'] };
const baseLab = () => ({ members, files, inventions: [inv], matches: {}, answers: {}, entries: [] });
const confirm = (lab, path, req, owner = null) => {
  lab.matches.inv1 = lab.matches.inv1 || {};
  lab.matches.inv1[path] = { status: 'confirmed', req, owner };
};

test('categorize reads what a file shows from its folder and name', () => {
  assert.equal(categorize(files[0]), 'conception');
  assert.equal(categorize(files[1]), 'protocol');
  assert.equal(categorize(files[2]), 'data');
  assert.equal(categorize(files[5]), 'public');
  assert.equal(categorize(files[7]), 'funding');
  assert.equal(categorize(files[8]), 'mta');
  assert.equal(categorize(file('Lab/Figures/Fig2 sensitivity.png')), 'data');
  assert.equal(categorize(file('Lab/misc/readme.docx')), 'other');
});

test('categorize does not call lab meeting slides or muscle contraction data something they are not', () => {
  assert.equal(categorize(file('Lab/Lab meeting 2026-03-02.pptx')), 'other');
  assert.equal(categorize(file('Lab/Contraction assay day 3.csv')), 'data');
});

test('suggestions find the invention files, skip unrelated ones and explain why', () => {
  const lab = baseLab();
  const names = suggestions(lab, inv, 99).map((s) => s.file.name);
  assert.ok(names.includes('calibration run 1.csv'));
  assert.ok(names.includes('BMES 2026 abstract - sweat lactate patch.docx'));
  assert.ok(names.includes('NIH R21 sweat sensing - specific aims.docx'));
  assert.ok(!names.includes('Release kinetics.xlsx'));
  assert.ok(!names.includes('Safety training records.pdf'));
  const top = suggestions(lab, inv, 1)[0];
  assert.match(top.why.join(' '), /name mentions "sweat", "lactate", "patch"/);
});

test('a decided file is not suggested again', () => {
  const lab = baseLab();
  const before = suggestions(lab, inv, 99).length;
  lab.matches.inv1 = { [files[2].id]: { status: 'skipped' }, [files[3].id]: { status: 'confirmed', req: 'data' } };
  assert.equal(suggestions(lab, inv, 99).length, before - 2);
});

test('a picked folder brings in files whose names say nothing', () => {
  const other = { id: 'inv2', title: 'LP-2', keywords: [], folders: ['Marsh Lab/Hydrogel'] };
  const s = scoreFile(files[6], other);
  assert.ok(s.score >= 2);
  assert.match(s.why[0], /"Hydrogel", a folder you picked/);
  assert.equal(scoreFile(files[2], other).score, 0);
});

test('a file that fits two inventions is offered once, for the better fit', () => {
  const lab = baseLab();
  lab.inventions = [inv, { id: 'inv2', title: 'Sweat sensing grant', keywords: ['sweat'] }];
  const all = allSuggestions(lab);
  assert.equal(new Set(all.map((s) => s.file.id)).size, all.length);
  assert.equal(all.find((s) => s.file.name.startsWith('BMES')).inv.id, 'inv1');
});

test('keywords come from the title, minus words that match everything', () => {
  assert.deepEqual(suggestKeywords('Novel method for siRNA hydrogel delivery'), ['sirna', 'hydrogel', 'delivery']);
  assert.equal(stem('hydrogels'), 'hydrogel');
  assert.equal(stem('phases'), stem('phase'));
  assert.notEqual(stem('electrode'), stem('electrolyte'));
});

test('guessOwner credits the person named nearest the file, not the lab name on the top folder', () => {
  assert.equal(guessOwner(files[4], members), 'jamie');
  assert.equal(guessOwner(files[2], members), null);
  assert.equal(guessOwner(file('Marsh Lab/Priya/old/Jamie rerun.csv'), members), 'jamie');
  assert.equal(guessOwner(file('Lab/x.csv', undefined, { author: 'Priya Raman' }), members), 'priya');
  assert.equal(guessOwner(file('Lab/x.csv'), [{ id: 'a', name: 'Li (Jr.) O+Neil' }]), null);
});

test('readiness starts at zero and names every gap', () => {
  const r = readiness(baseLab(), inv);
  assert.equal(r.score, 0);
  assert.ok(r.checks.every((c) => c.status === 'gap'));
});

test('readiness reaches 100 from confirmed files plus answers', () => {
  const lab = baseLab();
  confirm(lab, files[0].id, 'conception', 'pi');
  confirm(lab, files[1].id, 'protocol');
  confirm(lab, files[2].id, 'data');
  confirm(lab, files[3].id, 'data');
  let r = readiness(lab, inv);
  assert.equal(r.checks.find((c) => c.id === 'data').status, 'partial');
  confirm(lab, files[4].id, 'data', 'jamie');
  confirm(lab, files[5].id, 'public');
  lab.answers.inv1 = { funding: 'NIH R21', mtaNone: true };
  r = readiness(lab, inv);
  assert.equal(r.score, 100);
  assert.match(r.checks.find((c) => c.id === 'public').warn, /by Jun 30, 2027/);
  assert.deepEqual(r.evidence.map((e) => e.date), [...r.evidence.map((e) => e.date)].sort());
});

test('a contributor with no files counts once their part is described', () => {
  const lab = baseLab();
  confirm(lab, files[4].id, 'data', 'jamie');
  assert.equal(readiness(lab, inv).checks.find((c) => c.id === 'contributors').status, 'partial');
  lab.answers.inv1 = { contrib: { pi: 'Conceived the sensing approach' } };
  assert.equal(readiness(lab, inv).checks.find((c) => c.id === 'contributors').status, 'done');
});

test('work entries join the record unless they are private', () => {
  const lab = baseLab();
  lab.entries = [
    { id: 'e1', author: 'jamie', date: '2026-05-01', did: 'Had the idea for a flexible housing', type: 'idea', invention: 'inv1', visibility: 'lab' },
    { id: 'e2', author: 'jamie', date: '2026-05-02', did: 'Private note', type: 'experiment', invention: 'inv1', visibility: 'me' },
    { id: 'e3', author: 'jamie', date: '2026-05-03', did: 'Other project', type: 'experiment', invention: '', visibility: 'lab' },
  ];
  const r = readiness(lab, inv);
  assert.deepEqual(r.evidence.map((e) => e.id), ['e1']);
  assert.equal(r.checks.find((c) => c.id === 'conception').status, 'done');
  const row = ledger(lab, inv).find((l) => l.id === 'jamie');
  assert.equal(row.items.length, 1);
});

test('disconnecting a source drops its records without breaking the invention', () => {
  const lab = baseLab();
  confirm(lab, files[2].id, 'data');
  lab.files = [];
  assert.equal(readiness(lab, inv).evidence.length, 0);
});

test('folderTree counts files under each folder and isoDay keeps calendar days', () => {
  const tree = folderTree(files);
  assert.equal(tree.find((f) => f.path === 'Marsh Lab').n, files.length);
  assert.equal(tree.find((f) => f.path === 'Marsh Lab/Sweat patch/Data').n, 3);
  assert.equal(isoDay('2026-12-09'), '2026-12-09');
});
