// MoSPI, Advance Release Calendar 2025–26, pages 1–2. Dates are publication dates,
// distinct from the month the underlying statistics describe.
const root = 'https://mospi.gov.in/sites/default/files/';
const calendar = {
  title: 'Advance Release Calendar 2025–26',
  url: root + 'ADVANCE_RELEASE_CALENDAR_2025-26.pdf',
  effective: '2025-04-01',
};
const checked = '2026-12-26T05:36:35Z';
const schedule = (expected, page) => ({
  ...calendar, expected, page, checked, status: 'verified',
  note: 'Planned date from the annual calendar. Check for changes before relying on it.',
});
const may = root + 'press_release/CPI_PR_13May25.pdf';
const june = root + 'press_release/CPI_PR_12Jun25.pdf';

export const releases = [
  {
    dataset: 'cpi', scope: 'in-mospi', period: '2025-04',
    schedule: [schedule('2025-05-13', 1)],
    publications: [
      { title: 'April CPI press release', edition: 'provisional', published: '2025-05-13',
        url: may, checked, status: 'verified', note: 'Initial April figures, subject to revision.' },
      { title: 'May CPI press release · Annex I', edition: 'final', published: '2025-06-12',
        url: june, checked, status: 'verified', note: 'The May bulletin identifies April figures as final.' },
    ],
  },
  {
    dataset: 'cpi', scope: 'in-mospi', period: '2025-05',
    schedule: [schedule('2025-06-12', 2)],
    publications: [
      { title: 'May CPI press release', edition: 'provisional', published: '2025-06-12',
        url: june, checked, status: 'verified', note: 'Only the initial release is indexed for May.' },
    ],
  },
  {
    dataset: 'infrastructure', scope: 'in-mospi', period: '2025-04',
    schedule: [schedule('2025-06-16', 2)],
    publications: [],
  },
];
