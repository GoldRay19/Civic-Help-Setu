const review = {
  checked: '2026-12-27T06:19:00Z',
  status: 'verified',
  reviewer: 'Editorial source review',
  version: 1,
};
const directory = {
  ...review,
  authority: 'Directorate of Public Grievances',
  published: null,
  effective: null,
};
export default [
  {
    id: 'festival26',
    scope: 'goa',
    versions: [
      {
        ...review,
        title: 'Loudspeakers on special days · 2026/27 (notice reference)',
        authority: 'Department of Environment and Climate Change, Goa',
        url: 'https://dip.goa.gov.in/govt-permits-loudspeakers-in-night-hours-on-special-days/',
        published: '2026-04-07',
        effective: '2026-09-15',
        summary:
          'The state notice lists special occasions for loudspeakers and public address systems. Each application still needs a separate decision.',
        note: 'Reference DI/INF/AXP/SAG/SF/UH/2026/27. Effective dates below are the listed occasions. No individual permissions are indexed.',
        windows: [
          ['Ganesh immersion', '2026-09-15', '2026-09-15'],
          ['Ganesh immersion', '2026-09-18', '2026-09-18'],
          ['Anant Chaturdashi', '2026-09-24', '2026-09-24'],
          ['Navratri', '2026-10-20', '2026-10-20'],
          ['Diwali Eve', '2026-11-07', '2026-11-07'],
          ['Christmas Eve', '2026-12-24', '2026-12-24'],
          ['Christmas', '2026-12-25', '2026-12-25'],
          ['New Year celebrations', '2026-12-26', '2026-12-31'],
        ].map(([label, from, to]) => ({
          label,
          from,
          to,
          start: '22:00',
          end: '24:00',
        })),
      },
    ],
  },
  {
    id: 'office',
    scope: 'service',
    versions: [
      {
        ...directory,
        title: 'Time Bound Services',
        url: 'https://dpg.goa.gov.in/time-bound-services/',
        summary:
          'Find “Issue of Sound Permission” in the directory. It lists the Sub Divisional Magistrate or Additional District Magistrate for forwarding the application to police for a report.',
        note: 'Confirm the office for the event location and ask for the latest local order, amendments and permission conditions.',
      },
    ],
  },
  {
    id: 'grievance',
    scope: 'complaint',
    versions: [
      {
        ...directory,
        title: 'Goa CM Helpline',
        url: 'https://cmhelpline.dpg.goa.gov.in/',
        summary:
          'For environmental or pollution complaints, open the state grievance service or call 1905.',
        note: 'Use the official channel to submit. Keep the acknowledgement privately.',
      },
    ],
  },
];
