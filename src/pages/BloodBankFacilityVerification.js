export function buildBloodBankVerificationQuestions() {
  return [
    'Which authority issued the current licence?',
    'What is the licence validity period?',
    'Does the licence cover the service being requested?',
    'When was the public register last updated?',
    'Which contact details are confirmed by the facility?',
    'Where can a citizen report a suspected discrepancy?',
  ];
}
export function createFacilityVerificationNote({ name, authority, licenceReference, checkedOn, source }) {
  return {
    name: String(name || '').trim(),
    authority: String(authority || '').trim(),
    licenceReference: String(licenceReference || '').trim(),
    checkedOn: checkedOn || null,
    source: String(source || '').trim(),
    stockStatus: 'Not established by licence verification',
  };
}
export function needsLicenceRecheck(checkedOn, maximumAgeDays = 90, now = new Date()) {
  const date = new Date(checkedOn);
  if (Number.isNaN(date.getTime())) return true;
  return now.getTime() - date.getTime() > maximumAgeDays * 24 * 60 * 60 * 1000;
}
export function validateFacilityContact({ phone, email, officialPage }) {
  return {
    hasContact: Boolean(String(phone || '').trim() || String(email || '').trim()),
    hasOfficialPage: Boolean(String(officialPage || '').trim()),
  };
}
