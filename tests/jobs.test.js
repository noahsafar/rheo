import test from 'node:test';
import assert from 'node:assert/strict';
import { cvEntry, researchSummary, coverLetter, shortBio, skillsList, techniques, problemsSolved, jobEntries, jobTips, undisclosed, jobProfile } from '../src/app/jobs.js';
import { sampleEntries, SAMPLE_PROFILES } from '../src/app/sampleLog.js';

const members = [
  { id: 'pi', name: 'Elena Marsh', role: 'pi', status: 'active' },
  { id: 'jamie', name: 'Jamie Chen', role: 'member', status: 'active', ...SAMPLE_PROFILES['Jamie Chen'] },
  { id: 'priya', name: 'Priya Raman', role: 'member', status: 'left', ...SAMPLE_PROFILES['Priya Raman'] },
];
const idOf = (name) => members.find((m) => m.name === name).id;
const lab = {
  name: 'Marsh Lab',
  institution: 'Yale University',
  members,
  inventions: [{ id: 'inv1', title: 'Sweat lactate patch' }],
  exports: [],
  entries: sampleEntries(idOf),
};
const jamie = members[1];
const mine = () => jobEntries(lab, 'jamie');

test('job materials use only the chosen person\'s entries', () => {
  assert.equal(mine().length, 8);
  assert.ok(mine().every((e) => e.author === 'jamie'));
  const cv = cvEntry({ lab, member: jamie, entries: mine() });
  assert.ok(!/hydrogel|mouse/i.test(cv), 'nothing from Priya leaks into Jamie\'s CV entry');
});

test('the time range drops older entries', () => {
  const now = new Date('2026-07-01T12:00:00Z');
  assert.deepEqual(jobEntries(lab, 'jamie', '90', now).map((e) => e.date), ['2026-04-11', '2026-05-06', '2026-06-30']);
  assert.equal(jobEntries(lab, 'jamie', '30', now).length, 1);
  assert.equal(jobEntries(lab, 'jamie', 'any', now).length, 8);
});

test('CV entry: position line, bullets from what worked, a solved problem, the idea and skills', () => {
  const lines = cvEntry({ lab, member: jamie, entries: mine() }).split('\n');
  assert.equal(lines[0], 'PhD student, Marsh Lab, Biomedical Engineering, Yale University    Sep 2025 – present');
  assert.ok(lines[1].startsWith('- Solved a failed step (ran lactate calibration on the printed electrodes): repeated the lactate calibration with a Nafion top coat, linear from 0 to 20 mM'));
  assert.ok(lines.includes('- Wrote a Python script to fit the calibration curves: fitting a run went from an afternoon to under a minute.'));
  assert.ok(lines.includes('- Proposed a printed sweat patch that reads lactate continuously during exercise.'));
  assert.equal(lines.filter((l) => /Nafion/.test(l)).length, 1, 'the fix is not repeated as its own bullet');
  assert.ok(!lines.some((l) => /BMES/.test(l)), 'notes are not achievements');
  assert.ok(lines.at(-1).startsWith('Skills: Chronoamperometry, Enzyme immobilization'));
  assert.ok(lines.at(-1).includes('Four-point resistance'));
});

test('a tagged entry names its project and an untagged one does not', () => {
  const tagged = mine().map((e) => ({ ...e, invention: 'inv1' }));
  assert.ok(cvEntry({ lab, member: jamie, entries: tagged }).includes('\nProject: Sweat lactate patch\n'));
  assert.ok(!cvEntry({ lab, member: jamie, entries: mine() }).includes('Project'));
});

test('someone who left gets an end date and a past-tense bio', () => {
  const priya = members[2];
  const e = jobEntries(lab, 'priya');
  assert.ok(cvEntry({ lab, member: priya, entries: e }).startsWith('Postdoctoral associate, Marsh Lab, Biomedical Engineering, Yale University    Jan 2024 – May 2026'));
  assert.ok(shortBio({ lab, member: priya, entries: e }).startsWith('Priya Raman was a postdoctoral associate in the Marsh Lab (Biomedical Engineering) at Yale University.'));
});

test('one plain sentence is enough for a CV entry', () => {
  const pi = members[0];
  const entries = [{ id: 'e1', author: 'pi', date: '2026-12-09', did: 'Ran lactate calibration on the rev D electrodes', result: '', worked: '', process: '', type: 'experiment', invention: 'inv1' }];
  assert.equal(
    cvEntry({ lab, member: pi, entries }),
    'Principal investigator, Marsh Lab, Yale University    Dec 2026 – present\nProject: Sweat lactate patch\n- Ran lactate calibration on the rev D electrodes.'
  );
  assert.equal(jobTips(entries).length, 3);
  assert.equal(skillsList({ entries }), '');
});

test('techniques are counted across entries, case-insensitively', () => {
  const t = techniques([
    { id: 'a', date: '2026-01-01', did: 'x', process: 'qPCR, western blot' },
    { id: 'b', date: '2026-02-01', did: 'y', process: 'Western blot; ELISA.' },
  ]);
  assert.deepEqual(t.map((x) => [x.name, x.n]), [['Western blot', 2], ['ELISA', 1], ['qPCR', 1]]);
  assert.equal(t[0].latest.id, 'b');
});

test('a failure is only paired with related later work on the same project', () => {
  const e = (id, date, did, worked, invention = '') => ({ id, date, did, worked, invention, type: 'experiment' });
  const pairs = problemsSolved([
    e('f1', '2026-01-01', 'Ran the binding assay', 'no'),
    e('w0', '2025-12-01', 'Ran the binding assay with fresh buffer', 'yes'), // earlier, so not a fix
    e('w1', '2026-01-05', 'Cleaned the microscope', 'yes'), // unrelated
    e('w2', '2026-01-09', 'Ran the binding assay at 4 degrees', 'yes', 'inv1'), // other project
    e('w3', '2026-01-12', 'Binding assay with a longer wash', 'yes'),
  ]);
  assert.deepEqual(pairs.map((p) => [p.problem.id, p.fix.id]), [['f1', 'w3']]);
});

test('summary, cover letter, bio and skills read as sentences', () => {
  const args = { lab, member: jamie, entries: mine() };
  const summary = researchSummary(args);
  assert.ok(summary.includes('I am a PhD student in the Marsh Lab (Biomedical Engineering) at Yale University.'));
  assert.ok(summary.includes('Not everything worked the first time: I ran lactate calibration on the printed electrodes without success, then repeated the lactate calibration with a Nafion top coat (linear from 0 to 20 mM with R² 0.98, stable for 2 hours).'));
  assert.ok(summary.includes('Problems I solved\n- Did not work: ran lactate calibration on the printed electrodes. What did: repeated the lactate calibration with a Nafion top coat'));
  assert.ok(summary.endsWith('Based on 8 entries from September 2025 to June 2026.'));
  const cover = coverLetter(args);
  assert.ok(cover.startsWith('I am a PhD student in the Marsh Lab (Biomedical Engineering) at Yale University. Recently I designed patch housing rev C to seal the sweat channel (no leaks in a 30 minute bench test) and wrote a Python script'));
  assert.ok(coverLetter({ ...args, entries: mine().map((e) => ({ ...e, invention: 'inv1' })) }).startsWith('As a PhD student in the Marsh Lab (Biomedical Engineering) at Yale University, I work on Sweat lactate patch.'));
  assert.ok(cover.endsWith('I would bring the same approach to [the role] at [the organization].'));
  assert.equal(
    shortBio(args),
    "Jamie Chen is a PhD student in the Marsh Lab (Biomedical Engineering) at Yale University. Jamie's work uses chronoamperometry, enzyme immobilization and 3D printing. Jamie is exploring a printed sweat patch that reads lactate continuously during exercise."
  );
  assert.ok(skillsList(args).includes('- Chronoamperometry: used 2 times, most recently Mar 2026 (repeated the lactate calibration with a Nafion top coat)'));
  for (const text of [summary, cover, shortBio(args), skillsList(args), cvEntry(args)]) assert.ok(!/undefined|null|NaN|\.\.|  \./.test(text), text);
});

test('work on an invention with no disclosure package is flagged before it is shared', () => {
  const tagged = mine().map((e) => ({ ...e, invention: 'inv1' }));
  assert.deepEqual(undisclosed(lab, tagged), ['Sweat lactate patch']);
  assert.deepEqual(undisclosed({ ...lab, exports: [{ invId: 'inv1' }] }, tagged), []);
  assert.deepEqual(undisclosed(lab, mine()), []);
});

test('a missing position falls back to something true', () => {
  assert.equal(jobProfile(lab, { name: 'Sam Lee', role: 'member' }).position, 'Researcher');
  assert.equal(jobProfile(lab, { name: 'Sam Lee', role: 'pi' }).position, 'Principal investigator');
  assert.ok(shortBio({ lab, member: { id: 'x', name: 'Uma Diaz', role: 'member', position: 'undergraduate researcher' }, entries: [{ id: 'e', date: '2026-01-01', did: 'Ran gels', type: 'experiment' }] }).startsWith('Uma Diaz is an undergraduate researcher in the Marsh Lab at Yale University.'));
});

test('entries that do not start with a verb are quoted, not forced into a sentence', () => {
  const entries = [
    { id: 'a', author: 'jamie', date: '2026-01-01', did: 'Binding assay, first try', worked: 'no', type: 'experiment' },
    { id: 'b', author: 'jamie', date: '2026-01-08', did: 'Binding assay with a longer wash', worked: 'yes', result: 'Clean signal', type: 'experiment' },
  ];
  const cover = coverLetter({ lab, member: jamie, entries });
  assert.ok(cover.includes('Not everything worked the first time: "Binding assay, first try" did not work, and "Binding assay with a longer wash" did (clean signal).'), cover);
  assert.ok(!/I binding/i.test(cover));
});
