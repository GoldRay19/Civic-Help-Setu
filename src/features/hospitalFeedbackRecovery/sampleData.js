/**
 * Invented records for practice. No real hospital, patient or member of staff.
 */
const STATE = 'Sample State';

const facilities = [
  { id: 'north-district', name: 'North District Hospital (invented)', state: STATE, district: 'Sample North' },
  { id: 'north-chc', name: 'North Community Health Centre (invented)', state: STATE, district: 'Sample North' },
  { id: 'south-district', name: 'South District Hospital (invented)', state: STATE, district: 'Sample South' },
];

// facility, month, category, one digit per response (its rating from 1 to 5)
const RESPONSES = [
  ['north-district', '2026-09', 'cleanliness', '3342433'],
  ['north-district', '2026-10', 'cleanliness', '3433443'],
  ['north-district', '2026-11', 'cleanliness', '4443454'],
  ['north-district', '2026-09', 'waiting_time', '22132212'],
  ['north-district', '2026-10', 'waiting_time', '2323223'],
  ['north-district', '2026-11', 'waiting_time', '3433343'],
  ['north-chc', '2026-10', 'accessibility', '232233'],
  ['north-chc', '2026-11', 'staff_behaviour', '454454'],
  ['south-district', '2026-09', 'medicines_tests', '2322332'],
  ['south-district', '2026-10', 'medicines_tests', '33423'],
  ['south-district', '2026-11', 'cleanliness', '445344'],
  ['south-district', '2026-11', 'waiting_time', '232'],
  ['south-district', '2026-11', 'charges', '21'],
];

const feedback = RESPONSES.flatMap(([facilityId, month, category, ratings]) => {
  const { state, district } = facilities.find((f) => f.id === facilityId);
  return [...ratings].map((rating) => ({ facilityId, state, district, month, category, rating: Number(rating) }));
});

const PATH = ['reported', 'acknowledged', 'planned', 'done', 'verified'];

function action(id, facilityId, month, category, text, status, updatedAt) {
  const { state, district } = facilities.find((f) => f.id === facilityId);
  const history = PATH.slice(0, PATH.indexOf(status) + 1).map((to, index) => ({
    at: updatedAt,
    actor: to === 'verified' ? 'sample-reviewer' : 'sample-staff',
    from: index ? PATH[index - 1] : null,
    to,
    note: '',
  }));
  return { id, facilityId, state, district, month, category, action: text, status, updatedAt, history };
}

const RAMP = 'Repair the ramp handrail at the main entrance';

const actions = [
  action('R-001', 'north-district', '2026-10', 'waiting_time', 'Open a second registration counter in the morning', 'verified', '2026-11-12T09:00:00Z'),
  action('R-002', 'north-district', '2026-11', 'cleanliness', 'Add an afternoon cleaning round in the outpatient block', 'planned', '2026-12-20T09:00:00Z'),
  action('R-003', 'south-district', '2026-09', 'medicines_tests', 'Display the medicines available at the pharmacy window', 'acknowledged', '2026-10-05T09:00:00Z'),
  action('R-004', 'north-chc', '2026-10', 'accessibility', RAMP, 'done', '2026-12-18T09:00:00Z'),
  // The same repair arriving twice with a different status, to show conflict handling.
  action('R-005', 'north-chc', '2026-10', 'accessibility', RAMP, 'reported', '2026-12-19T09:00:00Z'),
];

export const SAMPLE_DATA = Object.freeze({ state: STATE, facilities, feedback, actions });

export const loadSampleData = () => Promise.resolve(SAMPLE_DATA);
