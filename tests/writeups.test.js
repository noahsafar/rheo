import test from 'node:test';
import assert from 'node:assert/strict';
import { updateEntries, weeklyUpdate, updateMailto, methodEntries, methodsDraft } from '../src/app/writeups.js';
import { sampleEntries, SAMPLE_PROFILES } from '../src/app/sampleLog.js';

const members = [
  { id: 'pi', name: 'Elena Marsh', email: 'elena@example.edu', role: 'pi', status: 'active' },
  { id: 'jamie', name: 'Jamie Chen', role: 'member', status: 'active', ...SAMPLE_PROFILES['Jamie Chen'] },
  { id: 'priya', name: 'Priya Raman', role: 'member', status: 'left', ...SAMPLE_PROFILES['Priya Raman'] },
];
const e = (id, date, did, more = {}) => ({ id, author: 'jamie', date, did, result: '', worked: '', process: '', next: '', type: 'experiment', invention: '', visibility: 'lab', createdAt: date, ...more });
const lab = {
  name: 'Marsh Lab',
  members,
  inventions: [{ id: 'inv1', title: 'Sweat lactate patch' }],
  entries: [
    e('old', '2026-11-20', 'Ordered new ink'),
    e('a', '2026-12-04', 'Ran lactate calibration on the rev D electrodes', { invention: 'inv1', worked: 'yes', result: 'Linear from 0 to 25 mM', process: 'Chronoamperometry' }),
    e('b', '2026-12-07', 'Tried the wicking layer on-body', { invention: 'inv1', worked: 'no', result: 'Peeled off after 10 minutes', next: 'Try a medical adhesive', process: 'On-body testing' }),
    e('c', '2026-12-08', 'Cleaned up the shared drive', { visibility: 'pi' }),
    e('d', '2026-12-09', 'Worried about the timeline', { visibility: 'me' }),
    { ...e('x', '2026-12-08', 'Someone else\'s work'), author: 'priya' },
  ],
};
const now = new Date('2026-12-10T15:00:00Z');
const jamie = members[1];

test('a weekly update covers one person\'s last seven days and leaves private entries out', () => {
  const { from, to, entries, kept } = updateEntries(lab, 'jamie', 7, now);
  assert.equal(from, '2026-12-04');
  assert.equal(to, '2026-12-10');
  assert.deepEqual(entries.map((x) => x.id), ['a', 'b', 'c']);
  assert.equal(kept, 1);
  assert.equal(updateEntries(lab, 'jamie', 30, now).entries.length, 4);
});

test('the update is grouped by project, flags what did not work and lists next steps', () => {
  const { from, to, entries } = updateEntries(lab, 'jamie', 7, now);
  const u = weeklyUpdate({ lab, member: jamie, entries, from, to });
  assert.equal(u.subject, 'Weekly update, Dec 4 to Dec 10 (Jamie Chen)');
  assert.equal(
    u.body,
    [
      'Hi Elena,',
      '',
      'Here is what I did from Dec 4 to Dec 10.',
      '',
      'Sweat lactate patch',
      '- Ran lactate calibration on the rev D electrodes: linear from 0 to 25 mM',
      '- Tried the wicking layer on-body: peeled off after 10 minutes (did not work)',
      '',
      'Other lab work',
      '- Cleaned up the shared drive',
      '',
      'Where I could use input',
      '- Tried the wicking layer on-body: peeled off after 10 minutes',
      '',
      'Next',
      '- Try a medical adhesive',
      '',
      'Jamie',
    ].join('\n')
  );
  assert.ok(!/Worried|Someone else/.test(u.text));
  assert.ok(u.text.startsWith('Subject: Weekly update, Dec 4 to Dec 10 (Jamie Chen)\n\nHi Elena,'));
});

test('nothing logged means no update, and the PI writes to everyone', () => {
  assert.equal(weeklyUpdate({ lab, member: jamie, entries: [], from: '2026-12-04', to: '2026-12-10' }), null);
  const mine = [{ ...e('p', '2026-12-10', 'Reviewed the aims page'), author: 'pi' }];
  const u = weeklyUpdate({ lab, member: members[0], entries: mine, from: '2026-12-10', to: '2026-12-10' });
  assert.ok(u.body.startsWith('Hi all,\n\nHere is what I did today.'));
  assert.equal(u.subject, 'Weekly update, Dec 10 (Elena Marsh)');
});

test('the email draft goes to the PI with the edited subject and body', () => {
  const link = updateMailto('Subject: My week\n\nHi Elena,\n\nAll good & on track.', lab, jamie);
  assert.equal(link, 'mailto:elena%40example.edu?subject=My%20week&body=Hi%20Elena%2C%0A%0AAll%20good%20%26%20on%20track.');
  assert.ok(updateMailto('No subject line here', lab, members[0]).startsWith('mailto:?subject=Weekly%20update&body=No%20subject'));
});

test('a methods draft groups entries by technique and keeps what failed underneath', () => {
  const sample = sampleEntries((name) => members.find((m) => m.name === name).id).filter((x) => x.author === 'jamie');
  assert.equal(methodEntries(sample).length, 6, 'the idea and the note are not methods');
  const text = methodsDraft({ lab, member: jamie, entries: sample });
  assert.ok(text.startsWith("Methods draft\nFrom Jamie Chen's work log, Jan 14, 2026 to May 6, 2026\n\nScreen printing, four-point resistance\n- Wrote the electrode printing protocol for the PEDOT ink (Jan 14, 2026). Result: 9 of 10 printed electrodes passed the resistance check."));
  const block = text.split('\n\n').find((b) => b.startsWith('Chronoamperometry, enzyme immobilization'));
  assert.deepEqual(block.split('\n').slice(1).map((l) => l.slice(0, 22)), ['- Repeated the lactate', '- Did not work: ran la']);
  assert.ok(text.includes('- Ran the first on-body trial during a 40 minute cycling session (Apr 11, 2026). Result: tracked blood lactate through the warm-up, then lost contact at high sweat rates. Partly worked.'));
  assert.ok(!/undefined|null|\.\./.test(text));
});

test('a methods draft can be narrowed to one project', () => {
  const mine = lab.entries.filter((x) => x.author === 'jamie');
  const text = methodsDraft({ lab, member: jamie, entries: mine, project: 'inv1' });
  assert.ok(text.startsWith('Methods draft: Sweat lactate patch\n'));
  assert.equal(methodsDraft({ lab, member: jamie, entries: mine, project: '' }), '', 'no technique was noted on other lab work');
  assert.equal(methodsDraft({ lab, member: jamie, entries: [] }), '');
});
