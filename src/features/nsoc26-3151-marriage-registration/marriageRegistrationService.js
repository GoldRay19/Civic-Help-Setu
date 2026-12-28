export const MARRIAGE_REGISTRATION_STORAGE_KEY = 'civic-help-setu.marriage-registration-prep.v1';

export const MARRIAGE_PATHWAYS = Object.freeze([
  {
    value: 'civil-solemnization',
    label: 'Civil solemnization / notice process',
    description: 'A route where the marriage is to be solemnized by the designated Marriage Officer under the applicable civil-marriage statute.',
    questions: [
      'Confirm the Marriage Officer with jurisdiction over the relevant district or address.',
      'Ask whether a notice period, residence condition or publication step applies under the selected statute.',
      'Obtain the current official application form, fee schedule and appointment instructions.',
      'Ask the registrar which original documents must be produced in person and which copies are accepted.',
      'Confirm witness requirements, appointment attendance and the certificate collection process.',
    ],
  },
  {
    value: 'already-solemnized',
    label: 'Registration of an already solemnized marriage',
    description: 'A route for recording a marriage that has already taken place under an applicable law and State registration process.',
    questions: [
      'Confirm the statute and local registration rules under which the marriage can be recorded.',
      'Identify the Registrar of Marriages with jurisdiction and confirm any local residence or event-location condition.',
      'Ask for the current form, required evidence, witness rules and any late-registration procedure.',
      'Confirm whether the authority requires an appointment, physical appearance or document verification.',
      'Retain the acknowledgement and verify the certificate details before collection.',
    ],
  },
  {
    value: 'other-statutory-route',
    label: 'Other statutory route named by the registrar',
    description: 'A route where the registrar identifies another applicable statute or State rule.',
    questions: [
      'Ask the registrar to identify the exact statute, rule and responsible authority in writing.',
      'Request the current official document checklist and fee schedule for that route.',
      'Confirm the jurisdiction condition and whether another registrar or board must act first.',
      'Record the appointment and acknowledgement details without storing identity documents here.',
      'Seek qualified legal assistance if the applicable statute or legal effect is disputed.',
    ],
  },
  {
    value: 'not-sure',
    label: 'Not sure — confirm the correct route',
    description: 'Use this when the applicants do not know which statutory registration pathway applies.',
    questions: [
      'Contact the local Registrar of Marriages / Marriage Officer and describe only the process question.',
      'Ask which statute and office has jurisdiction before completing a form or paying a fee.',
      'Request a written list of prerequisites and the current official appointment process.',
      'Do not rely on a generic checklist where the registrar has not confirmed the route.',
    ],
  },
]);

export function normalizeJurisdiction(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateOfficialMarriageSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Registrar / Marriage Officer authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  if (!source?.jurisdiction?.trim()) errors.push('State / district jurisdiction is required.');
  return errors;
}

export function getMarriageSourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt || !source?.jurisdiction) {
    return { status: 'unknown', label: 'Jurisdiction source not verified', detail: 'No complete official registrar source is attached.' };
  }
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source date.' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Source needs rechecking', detail: 'Registrar jurisdiction, forms and appointment rules may have changed.' };
  return { status: 'current', label: 'Source details entered', detail: 'Confirm the current route directly with the registrar.' };
}

export function validatePreparationCase(input) {
  const errors = [];
  if (!MARRIAGE_PATHWAYS.some((item) => item.value === input?.pathway)) errors.push('Choose a registration pathway.');
  if (!input?.state?.trim() || input.state.length > 80) errors.push('State / Union Territory is required.');
  if (!input?.district?.trim() || input.district.length > 100) errors.push('District is required.');
  if (!input?.registrar?.trim() || input.registrar.length > 120) errors.push('Registrar / Marriage Officer is required; enter “not confirmed” if unknown.');
  if (!input?.caseLabel?.trim() || input.caseLabel.length > 60) errors.push('Use a private case label of 60 characters or fewer.');
  if (/\b(?:aadhaar|passport number|phone number|full name|partner name|relationship details)\b/i.test(input.caseLabel) || /\b\d{8,}\b/.test(input.caseLabel)) errors.push('Do not include identity numbers, names or relationship details in the case label.');
  if ((input?.notes || '').length > 300) errors.push('Notes must be 300 characters or fewer.');
  if (input?.source) errors.push(...validateOfficialMarriageSource(input.source));
  return [...new Set(errors)];
}

export function createPreparationCase(input, id = 'marriage-prep-' + Date.now()) {
  const errors = validatePreparationCase(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      pathway: input.pathway,
      state: input.state.trim(),
      district: input.district.trim(),
      registrar: input.registrar.trim(),
      caseLabel: input.caseLabel.trim(),
      notes: String(input.notes || '').trim(),
      source: input.source ? { ...input.source } : null,
      createdAt: new Date().toISOString(),
      privacy: 'private-local-no-identity-or-relationship-details',
    },
  };
}

export function buildMarriageChecklist(pathwayId, extraItems = []) {
  const pathway = MARRIAGE_PATHWAYS.find((item) => item.value === pathwayId);
  if (!pathway) return [];
  return [
    ...pathway.questions,
    'Confirm the exact current form, fee and effective date from the official registrar source.',
    'Ask which original documents must be shown in person; do not upload them to this workspace.',
    'Confirm witness count, eligibility and attendance rules directly with the registrar.',
    'Keep the appointment acknowledgement and follow-up reference privately.',
  ].map((label, index) => ({ id: 'marriage-check-' + index, label, done: false })).concat(
    extraItems.map((label, index) => ({ id: 'extra-' + index, label, done: false }))
  );
}

export function createAppointmentNote(input, id = 'marriage-appointment-' + Date.now()) {
  if (!input?.caseId) return { ok: false, error: 'Choose a preparation case.' };
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) return { ok: false, error: 'Enter a valid appointment or follow-up date.' };
  if (!input?.event?.trim() || input.event.length > 180) return { ok: false, error: 'Enter an event description of 180 characters or fewer.' };
  if (/\b(?:aadhaar|passport number|phone number|partner name|full name|relationship details)\b/i.test(input.event)) return { ok: false, error: 'Do not include identity, name or relationship details.' };
  return { ok: true, note: { id, caseId: input.caseId, date: new Date(input.date).toISOString(), event: input.event.trim(), status: input.status || 'planned', createdAt: new Date().toISOString() } };
}

export function readMarriageWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(MARRIAGE_REGISTRATION_STORAGE_KEY) || '{}');
    return { cases: Array.isArray(value.cases) ? value.cases : [], appointments: Array.isArray(value.appointments) ? value.appointments : [] };
  } catch {
    return { cases: [], appointments: [], error: 'Saved marriage preparation data could not be read.' };
  }
}

export function writeMarriageWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(MARRIAGE_REGISTRATION_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy the appointment checklist before leaving.' };
  }
}
