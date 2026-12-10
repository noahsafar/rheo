// The sample lab's people and work log. Made up, like the sample files they line up with.
// No browser APIs in this file, so it runs under `npm test`.

// What the sample lab knows about each sample person, for job materials.
export const SAMPLE_PROFILES = {
  'Jamie Chen': { position: 'PhD student', department: 'Biomedical Engineering', since: '2025-09' },
  'Priya Raman': { position: 'Postdoctoral associate', department: 'Biomedical Engineering', since: '2024-01' },
};

// A year of made-up work log entries that line up with the sample files, so the work log, slides and Jobs
// have something to show. They are not tagged to an invention, so they never change a readiness score.
// [person, date, type, what they did, did it work, result, technique, next step]
const SAMPLE_LOG = [
  ['Jamie Chen', '2025-09-12', 'idea', 'A printed sweat patch that reads lactate continuously during exercise', '', '', '', 'Sketch the electrode layout'],
  ['Jamie Chen', '2026-01-14', 'protocol', 'Wrote the electrode printing protocol for the PEDOT ink', 'yes', '9 of 10 printed electrodes passed the resistance check', 'Screen printing, four-point resistance', ''],
  ['Jamie Chen', '2026-02-20', 'experiment', 'Ran lactate calibration on the printed electrodes', 'no', 'Signal drifted after 10 minutes and the enzyme layer peeled off', 'Chronoamperometry, enzyme immobilization', 'Try a Nafion top coat'],
  ['Jamie Chen', '2026-03-04', 'experiment', 'Repeated the lactate calibration with a Nafion top coat', 'yes', 'Linear from 0 to 20 mM with R² 0.98, stable for 2 hours', 'Chronoamperometry, enzyme immobilization', ''],
  ['Jamie Chen', '2026-03-22', 'experiment', 'Designed patch housing rev C to seal the sweat channel', 'yes', 'No leaks in a 30 minute bench test', 'CAD, 3D printing', ''],
  ['Jamie Chen', '2026-04-11', 'experiment', 'Ran the first on-body trial during a 40 minute cycling session', 'partly', 'Tracked blood lactate through the warm-up, then lost contact at high sweat rates', 'On-body testing', 'Add a wicking layer'],
  ['Jamie Chen', '2026-05-06', 'experiment', 'Wrote a Python script to fit the calibration curves', 'yes', 'Fitting a run went from an afternoon to under a minute', 'Python, curve fitting', ''],
  ['Jamie Chen', '2026-06-30', 'note', 'Submitted the BMES 2026 abstract on the sweat lactate patch', '', '', '', ''],
  ['Priya Raman', '2024-05-10', 'protocol', 'Set up the siRNA hydrogel crosslinking protocol', 'yes', 'Gels held their shape for 14 days at 37 °C', 'Hydrogel crosslinking, rheometry', ''],
  ['Priya Raman', '2024-08-22', 'experiment', 'Measured siRNA release from the hydrogel over 14 days', 'yes', 'Sustained release with 80% delivered by day 10', 'Fluorescence plate assay', ''],
  ['Priya Raman', '2025-01-30', 'experiment', 'Imaged wound closure in the mouse model', 'partly', 'Faster closure in 4 of 6 animals', 'In vivo imaging', 'Repeat with a larger group'],
  ['Priya Raman', '2026-05-02', 'experiment', 'Ran the second on-body trial of the sweat patch with a wicking layer', 'yes', 'Contact held through a 30 minute run', 'On-body testing', ''],
];

// idOf maps a sample person's name to their member id in the new lab.
export function sampleEntries(idOf) {
  return SAMPLE_LOG.map(([person, date, type, did, worked, result, process, next], i) => ({
    id: `e_sample${i}`,
    author: idOf(person),
    date,
    type,
    did,
    worked,
    result,
    process,
    next,
    invention: '',
    visibility: 'lab',
    createdAt: new Date(date + 'T15:00:00Z').toISOString(),
  }));
}
