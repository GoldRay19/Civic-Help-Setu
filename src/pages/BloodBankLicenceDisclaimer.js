export function getBloodStockDisclaimer() {
  return 'A facility licence is not evidence of current blood-group stock or immediate availability.';
}
export function isLicenceReferencePresent(value) {
  return String(value || '').trim().length > 0;
}
