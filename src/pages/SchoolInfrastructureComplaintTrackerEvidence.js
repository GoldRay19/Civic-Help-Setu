export const infrastructureCategories = [
  'Classroom structure',
  'Drinking water',
  'Toilets and hygiene',
  'Electricity and lighting',
  'Boundary and campus safety',
  'Accessibility',
  'Furniture and equipment',
  'Playground and shared spaces',
];
export const evidenceGuidance = {
  'Classroom structure': 'Describe the visible defect and identify the affected room without entering an unsafe area.',
  'Drinking water': 'Record the date, location and nature of the reported supply problem.',
  'Toilets and hygiene': 'Describe the facility condition and whether accessible alternatives are available.',
  'Electricity and lighting': 'Do not touch exposed wiring; report hazards to the responsible authority.',
  'Boundary and campus safety': 'Record the general location and immediate public-safety concern.',
  Accessibility: 'Describe the barrier and the access route affected.',
  'Furniture and equipment': 'List the affected classroom or shared equipment and its condition.',
  'Playground and shared spaces': 'Describe the maintenance issue and any safety risk.',
};
export function normalizeInfrastructureCategory(value) {
  return infrastructureCategories.find((category) => category.toLowerCase() === String(value || '').trim().toLowerCase()) || 'Other';
}
export function prepareEvidenceRecord({ category, location, description, observedOn }) {
  return {
    category: normalizeInfrastructureCategory(category),
    location: String(location || '').trim(),
    description: String(description || '').trim(),
    observedOn: observedOn || '',
    evidenceReminder: 'Only attach material collected safely and lawfully.',
  };
}
export function validateEvidenceRecord(record) {
  const errors = [];
  if (!record.location) errors.push('Add the general facility location.');
  if (!record.description || record.description.length < 12) errors.push('Provide a clear factual description.');
  if (!record.observedOn) errors.push('Add the observation date.');
  return { valid: errors.length === 0, errors };
}
export function getEvidenceAdvice(category) {
  return evidenceGuidance[normalizeInfrastructureCategory(category)] || 'Provide a concise factual description and use the official reporting channel.';
}
export function shouldEscalateSafetyRisk({ immediateDanger, schoolNotified }) {
  return Boolean(immediateDanger || (schoolNotified && immediateDanger));
}
export function buildSubmissionChecklist(record) {
  return [
    { label: 'Description is factual', complete: Boolean(record.description) },
    { label: 'Location is sufficiently clear', complete: Boolean(record.location) },
    { label: 'Observation date is recorded', complete: Boolean(record.observedOn) },
    { label: 'Evidence was gathered safely', complete: true },
    { label: 'Official authority was identified', complete: false },
  ];
}
export function summarizeEvidence(record) {
  return [record.category, record.location, record.observedOn].filter(Boolean).join(' · ');
}
export function canShareEvidence(record, consentConfirmed) {
  return Boolean(consentConfirmed && record && record.description && record.location);
}
