// Dates follow the person's own calendar day. After 7 pm Eastern the UTC date is already tomorrow,
// which used to push ranges a day ahead. This file runs in its own process, so the time zone set here stays here.
process.env.TZ = 'America/New_York';

import test from 'node:test';
import assert from 'node:assert/strict';
import { updateEntries } from '../src/app/writeups.js';
import { jobEntries } from '../src/app/jobs.js';

const e = (id, date) => ({ id, author: 'jamie', date, did: 'x', visibility: 'lab', createdAt: date });
const lab = { entries: [e('a', '2026-12-04'), e('b', '2026-12-10'), e('c', '2026-11-10')] };
const evening = new Date('2026-12-11T03:30:00Z'); // 10:30 pm on Dec 10 in New York

test('the weekly update ends on the local day, also in the evening', () => {
  const { from, to, entries } = updateEntries(lab, 'jamie', 7, evening);
  assert.equal(to, '2026-12-10');
  assert.equal(from, '2026-12-04');
  assert.deepEqual(entries.map((x) => x.id), ['a', 'b']);
});

test('the Jobs range starts on the local day, also in the evening', () => {
  assert.deepEqual(jobEntries(lab, 'jamie', '30', evening).map((x) => x.id), ['c', 'a', 'b']);
  assert.deepEqual(jobEntries(lab, 'jamie', '6', evening).map((x) => x.id), ['a', 'b']);
});
