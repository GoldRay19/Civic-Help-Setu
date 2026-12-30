export const LAKE_REVIEW_DIMENSIONS = [
  { id: 'waterbody', label: 'Public waterbody identity and broad locality confirmed' },
  { id: 'ownership', label: 'Official land or asset ownership record checked' },
  { id: 'authority', label: 'Municipal, revenue, irrigation or pollution authority considered' },
  { id: 'observation', label: 'Direct observation separated from assumptions' },
  { id: 'evidence', label: 'Evidence gathered lawfully from public areas' },
  { id: 'boundary', label: 'Boundary not inferred from an informal map' },
  { id: 'routing', label: 'Official complaint or referral channel confirmed' },
  { id: 'privacy', label: 'Private landholder and sensitive habitat details excluded' },
];
export const LAKE_AUTHORITY_ROUTES = [
  { value: 'pollution', label: 'Pollution or water quality', office: 'State Pollution Control Board / local authority', next: 'Describe the observed condition and ask which authority handles the concern.' },
  { value: 'encroachment', label: 'Suspected encroachment', office: 'Revenue / survey authority and waterbody owner', next: 'Check official land and boundary records before making a legal allegation.' },
  { value: 'restoration', label: 'Restoration or desilting', office: 'Lake development authority / municipal engineering', next: 'Find the current public restoration plan or works notice.' },
  { value: 'boundary', label: 'Boundary or ownership enquiry', office: 'Revenue / survey department', next: 'Request confirmation from the competent record-owning authority.' },
  { value: 'access', label: 'Public access or obstruction', office: 'Municipal body / waterbody authority', next: 'Describe the access issue without entering restricted or unsafe areas.' },
];
export function evaluateLakeReview(checked = {}) {
  const completed = LAKE_REVIEW_DIMENSIONS.filter((item) => Boolean(checked[item.id])).length;
  const missing = LAKE_REVIEW_DIMENSIONS.filter((item) => !checked[item.id]);
  return { completed, total: LAKE_REVIEW_DIMENSIONS.length, percent: Math.round(completed / LAKE_REVIEW_DIMENSIONS.length * 100), missing, complete: missing.length === 0 };
}
export function getLakeAuthorityRoute(value) {
  return LAKE_AUTHORITY_ROUTES.find((item) => item.value === value) || LAKE_AUTHORITY_ROUTES[0];
}
