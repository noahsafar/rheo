import test from 'node:test';
import assert from 'node:assert/strict';
import { disclosureSections } from '../src/app/outputs.js';

const members = [
  { id: 'pi', name: 'Elena Marsh', role: 'pi', status: 'active', email: 'elena@yale.edu' },
  { id: 'jamie', name: 'Jamie Chen', role: 'member', status: 'active' },
];
const inv = { id: 'inv1', title: 'Sweat lactate patch', keywords: ['sweat'], contributors: ['pi', 'jamie'] };
const lab = (answers = {}) => ({ members, files: [], inventions: [inv], matches: {}, answers: { inv1: answers }, entries: [] });

test("disclosure follows Yale Ventures' form sections in order", () => {
  const groups = [...new Set(disclosureSections(lab(), inv).map((s) => s.group))];
  assert.deepEqual(groups, ['Invention Information', 'Contributors', 'Technical Description', 'Support', 'Public Disclosure(s)', 'Commercialization', 'Prior Yale Contact', 'From the record (supporting data)']);
});

test('answers land in the matching Yale question', () => {
  const secs = Object.fromEntries(
    disclosureSections(lab({ problem: 'Lactate needs a blood draw', solution: 'Printed enzyme electrode', equipment: 'Loaned potentiostat', startup: 'yes', opensource: 'no', priorContact: 'Bob' }), inv).map((s) => [s.id, s.text])
  );
  assert.equal(secs.problem, 'Lactate needs a blood draw');
  assert.equal(secs.solution, 'Printed enzyme electrode');
  assert.equal(secs.equipment, 'Loaned potentiostat');
  assert.equal(secs.startup, 'Yes');
  assert.equal(secs.opensource, 'No');
  assert.equal(secs.priorContact, 'Bob');
});

test('contributors carry institution, email and the lead PI', () => {
  const plain = disclosureSections(lab({ contrib: { pi: 'Conceived it', jamie: 'Ran trials' } }), inv).find((s) => s.id === 'contributors').text;
  assert.match(plain, /Elena Marsh \(elena@yale\.edu · Yale University · Lead PI\): Conceived it/);
  const moved = disclosureSections(lab({ contrib: { jamie: 'Ran trials' }, people: { jamie: { lead: true, dept: 'Biomedical Engineering' }, pi: { lead: false } } }), inv).find((s) => s.id === 'contributors').text;
  assert.match(moved, /Jamie Chen \(Yale University · Biomedical Engineering · Lead PI\)/);
  assert.doesNotMatch(moved, /Elena Marsh \([^)]*Lead PI/);
});
