// Registration and source metadata for the multilingual crop-loss tracker.
import { SOURCES } from '../cropLossSources.js';

export default {
  slug: 'agricultural-crop-loss-tracker', issue: 3785,
  title: 'Agricultural crop-loss compensation evidence tracker',
  summary: 'Prepare separate insurance, disaster-relief and state-compensation records, a timeline and a follow-up draft.',
  jurisdiction: 'India. State-specific source links are available for Maharashtra and Jharkhand; other states require official confirmation.',
  reviewNote: 'This preparation tool does not determine eligibility, amounts, deadlines or payment. Check the current scheme and season notification with the responsible office.',
  intro: ['Use the tracker to prepare a private evidence inventory and a follow-up draft.'],
  persistence: 'none',
  sources: Object.entries(SOURCES).map(([id, s]) => ({
    id, label: s.label, url: s.url, checkedOn: s.checkedOn, covers: s.authority + '. ' + s.edition,
  })),
  steps: [{ title: 'Check the current notice', what: 'Ask the relevant office for the applicable scheme and season notice.', sources: ['insurance', 'disaster', 'maharashtra', 'jharkhand'] }],
  checklists: [{ id: 'evidence', title: 'Evidence to review', items: ['Crop record', 'Official notice', 'Acknowledgement'] }],
  provenance: [{ id: 'own', label: 'User entry' }],
  recordTypes: [{
    id: 'loss', label: 'Loss record', provenance: ['own'], dates: [{ field: 'date', label: 'Loss date' }],
    fields: [{ id: 'crop', label: 'Crop', kind: 'text', required: true }, { id: 'date', label: 'Loss date', kind: 'date', states: ['unknown'] }],
  }],
  analyse: (records) => [{ id: 'records', level: records.length ? 'note' : 'gap', text: 'Review the current official notice before using your records.' }],
  example: { title: 'an invented crop record', today: '2026-07-01', records: [{ type: 'loss', provenance: 'own', values: { crop: 'Example rice', date: '2026-06-10' } }] },
};
