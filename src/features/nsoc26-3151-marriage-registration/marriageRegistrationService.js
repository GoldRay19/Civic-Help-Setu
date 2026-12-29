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

export const MARRIAGE_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
]);

export const MARRIAGE_STATUTORY_ROUTES = Object.freeze([
  {
    value: 'special-marriage-solemnization',
    label: 'Special Marriage Act, 1954 — civil solemnization (Chapter II)',
    statute: 'Special Marriage Act, 1954',
    sections: 'Sections 4–13',
    jurisdiction: 'Notice is given to the Marriage Officer of the district where at least one party has resided for at least 30 days immediately before the notice.',
    timeline: 'The notice is published under Section 6 and objections may be made within 30 days under Section 7. If no valid objection prevents solemnization, the parties may proceed with the Marriage Officer.',
    witnesses: 'The declaration and certificate process requires three witnesses under Sections 11 and 13.',
    documents: ['Notice of intended marriage in the current prescribed form', 'Evidence of the qualifying district residence', 'Age / identity evidence required by the Marriage Officer', 'Declarations and three witnesses as required by the Act and local rules'],
    caution: 'Confirm the current Marriage Officer, notice publication method, objection process, fee and appointment instructions with the district office. This guide does not assess whether the parties meet statutory conditions.',
  },
  {
    value: 'special-marriage-registration',
    label: 'Special Marriage Act, 1954 — registration of a marriage already celebrated (Chapter III)',
    statute: 'Special Marriage Act, 1954',
    sections: 'Sections 15–18',
    jurisdiction: 'The district Marriage Officer route requires at least one party to have resided in the district for at least 30 days immediately before the notice under Section 16.',
    timeline: 'The notice and objection process under Section 16 includes a 30-day period before the certificate entry can proceed, subject to the statutory conditions.',
    witnesses: 'The certificate entry is signed by the parties and three witnesses under Section 16.',
    documents: ['Application / notice in the current prescribed form', 'Proof of the prior marriage and that the parties have been living together as required by Section 15', 'Evidence of qualifying district residence', 'Declarations, witnesses and supporting documents required by the Marriage Officer'],
    caution: 'Section 15 has specific eligibility conditions, including conditions about the prior marriage, living together, age, existing spouse and prohibited relationships. Ask the Marriage Officer to confirm the correct route; this guide does not determine eligibility or marital validity.',
  },
  {
    value: 'hindu-marriage-act-section8',
    label: 'Hindu Marriage Act, 1955 — registration under Section 8',
    statute: 'Hindu Marriage Act, 1955',
    sections: 'Section 8',
    jurisdiction: 'The State / UT appoints the Registrar and prescribes the local registration rules. The correct office may depend on the State rules and the place / jurisdiction of solemnization or residence.',
    timeline: 'Section 8 does not create a single nationwide 30-day notice period for every State registration. Check the applicable State / UT rules and local registrar process.',
    witnesses: 'Witness and solemnization evidence requirements are prescribed by the State / UT rules and local registrar.',
    documents: ['State-prescribed registration application', 'Evidence that the marriage was solemnized under the applicable law', 'Identity / age / address evidence required by the State / UT registrar', 'Witness and ceremony evidence required by the local rules'],
    caution: 'State / UT registration rules, forms, fees, jurisdiction and late-registration procedure vary. Do not apply the Special Marriage Act notice period automatically to a Section 8 registration.',
  },
  {
    value: 'state-other-law',
    label: 'State / UT registration under another applicable law or rule',
    statute: 'State / UT marriage registration law / rules',
    sections: 'Confirm with the Registrar of Marriages',
    jurisdiction: 'The responsible registrar and jurisdiction are determined by the applicable State / UT law and local rules.',
    timeline: 'No nationwide waiting period or fee is assumed for this route.',
    witnesses: 'Confirm witness requirements with the registrar.',
    documents: ['Current State / UT prescribed form', 'Proof of the prior solemnization / event where required', 'Identity, age and residence evidence only as required by the official rules', 'Witness evidence and supporting records required by the registrar'],
    caution: 'Ask the registrar to identify the exact statute, rule, responsible office, forms, fee and appeal / escalation channel in writing.',
  },
  {
    value: 'not-sure',
    label: 'Not sure — ask the registrar to identify the statute',
    statute: 'Not yet identified',
    sections: 'Registrar confirmation required',
    jurisdiction: 'Do not infer jurisdiction until the registrar confirms the statute and State / district rule.',
    timeline: 'No waiting period is assumed until the applicable statute is identified.',
    witnesses: 'Confirm witness requirements after the route is identified.',
    documents: ['Ask the registrar for the exact statutory route', 'Request the current official form and document checklist', 'Confirm jurisdiction, fee and appointment process before paying'],
    caution: 'Do not choose a statutory route based on assumptions about religion, personal circumstances or relationship details. This workspace does not ask for those details.',
  },
]);

export const MARRIAGE_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'special-marriage-act',
    title: 'Special Marriage Act, 1954 — India Code',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/1387/1/195430.pdf',
    checkedAt: '2026-12-28',
    summary: 'Official text for civil solemnization under Chapter II and registration of marriages celebrated in other forms under Chapter III.',
  },
  {
    id: 'hindu-marriage-act',
    title: 'Hindu Marriage Act, 1955 — India Code',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/1560/1/A1955-25.pdf',
    checkedAt: '2026-12-28',
    summary: 'Official central Act, including Section 8 on registration and State rule-making.',
  },
  {
    id: 'national-services',
    title: 'National Government Services Portal',
    url: 'https://services.india.gov.in/',
    checkedAt: '2026-12-28',
    summary: 'Search the current State / UT marriage-registration service, forms, appointment and fee instructions.',
  },
  {
    id: 'government-directory',
    title: 'Integrated Government Online Directory (IGOD)',
    url: 'https://igod.gov.in/',
    checkedAt: '2026-12-28',
    summary: 'Find the official State / UT Registration Department, Marriage Officer or Registrar of Marriages.',
  },
]);

export function getMarriageStatutoryRoute(routeId) {
  return MARRIAGE_STATUTORY_ROUTES.find((item) => item.value === routeId) || MARRIAGE_STATUTORY_ROUTES.find((item) => item.value === 'not-sure');
}

export function getMarriageJurisdictionGuidance(routeId, residenceDays) {
  const route = getMarriageStatutoryRoute(routeId);
  if (routeId === 'special-marriage-solemnization' || routeId === 'special-marriage-registration') {
    if (residenceDays === '30-or-more') return 'The selected Special Marriage Act route requires at least one party to have resided in the district for 30 days immediately before notice. Confirm the evidence and Marriage Officer jurisdiction.';
    if (residenceDays === 'under-30') return 'The 30-day district residence condition may not yet be met for this Marriage Officer. Ask the registrar about the correct district and when notice can be filed.';
    return 'Confirm whether at least one party meets the 30-day district residence condition immediately before notice.';
  }
  if (routeId === 'hindu-marriage-act-section8') return 'Section 8 registration jurisdiction is prescribed by State / UT rules. Ask the appointed Registrar which district and event / residence evidence applies.';
  return route.caution;
}

export function getMarriageFeeNotice() {
  return 'Marriage registration fees, appointment charges, document formats and any late-registration fee are set by the applicable State / UT rules and registrar. This guide does not hard-code a fee; confirm the amount in the current official State service / registrar notice before payment.';
}

export function getMarriagePrivacyNotice() {
  return 'Only non-sensitive routing information is used here: State / UT, district, selected statutory route and a broad residence-duration category. Do not enter names, religion, relationship details, dates of birth, identity numbers, phone numbers or document images.';
}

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
  if (!MARRIAGE_STATUTORY_ROUTES.some((item) => item.value === input?.statutoryRoute)) errors.push('Choose a statutory route or select not sure.');
  if (!['under-30', '30-or-more', 'unknown'].includes(input?.residenceDays)) errors.push('Choose the broad residence-duration category.');
  if (!input?.state?.trim() || input.state.length > 80) errors.push('State / Union Territory is required.');
  if (!input?.district?.trim() || input.district.length > 100) errors.push('District is required.');
  if (!input?.registrar?.trim() || input.registrar.length > 120) errors.push('Registrar / Marriage Officer is required; enter “not confirmed” if unknown.');
  if (!input?.caseLabel?.trim() || input.caseLabel.length > 60) errors.push('Use a private case label of 60 characters or fewer.');
  if (/\b(?:aadhaar|passport number|phone number|full name|partner name|relationship details)\b/i.test(input.caseLabel) || /\b\d{8,}\b/.test(input.caseLabel)) errors.push('Do not include identity numbers, names or relationship details in the case label.');
  if ((input?.notes || '').length > 300) errors.push('Notes must be 300 characters or fewer.');
  if (/\\b(?:aadhaar|passport number|phone number|full name|partner name|relationship details|religion|date of birth|dob)\\b/i.test(input?.notes || '') || /\\b\\d{8,}\\b/.test(input?.notes || '')) errors.push('Do not include names, religion, identity numbers or relationship details in private notes.');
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
      statutoryRoute: input.statutoryRoute,
      residenceDays: input.residenceDays,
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

export function buildMarriageChecklist(pathwayId, extraItems = [], statutoryRouteId = 'not-sure') {
  const pathway = MARRIAGE_PATHWAYS.find((item) => item.value === pathwayId);
  if (!pathway) return [];
  const statutoryRoute = getMarriageStatutoryRoute(statutoryRouteId);
  return [
    ...pathway.questions,
    statutoryRoute.jurisdiction,
    statutoryRoute.timeline,
    statutoryRoute.witnesses,
    ...statutoryRoute.documents,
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
  if (/\b(?:aadhaar|passport number|phone number|partner name|full name|relationship details|religion|date of birth|dob)\b/i.test(input.event) || /\b\d{8,}\b/.test(input.event) || /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input.event)) return { ok: false, error: 'Do not include identity, name or relationship details.' };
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
