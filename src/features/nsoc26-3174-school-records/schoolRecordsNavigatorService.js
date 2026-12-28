export const SCHOOL_RECORDS_STORAGE_KEY = 'civic-help-setu.school-records-case-notes.v1';

export const RECORD_PATHWAYS = Object.freeze([
  {
    value: 'transfer',
    label: 'Transfer certificate / school leaving certificate',
    purpose: 'Move a student from one school to another.',
    firstContact: 'Current government school office',
    escalation: 'Block or district education office; board office only where the applicable rules assign it responsibility.',
    steps: [
      'Ask the current school for its official transfer-certificate application form and current document list.',
      'Confirm whether dues, library materials, textbooks or school records must be cleared under the applicable school rule.',
      'Submit the request through the school office and retain an acknowledgement or diary number.',
      'Ask for the expected issue date and the authority responsible if the school does not respond.',
      'Share the certificate with the receiving school through its official admission process.',
    ],
  },
  {
    value: 'duplicate',
    label: 'Duplicate / reissue of an existing certificate',
    purpose: 'Request a replacement when a certificate is lost, damaged or unavailable.',
    firstContact: 'Issuing school or certificate custodian',
    escalation: 'Block / district education office or the responsible board, depending on who issued and maintains the record.',
    steps: [
      'Confirm which authority issued the original certificate and whether it maintains the register.',
      'Ask for the current duplicate-certificate form, declaration and fee rules.',
      'Provide only the evidence specifically required by that authority; do not post certificates publicly.',
      'Submit the request and retain the official acknowledgement and fee receipt, if any.',
      'Check the status using the acknowledgement reference through the authority’s official channel.',
    ],
  },
  {
    value: 'correction-name',
    label: 'Name / spelling correction',
    purpose: 'Correct a spelling or identity-field mismatch in a school record.',
    firstContact: 'School head / records custodian',
    escalation: 'Block / district education office and the board where the student record has already been transmitted or registered.',
    steps: [
      'Compare the school register, admission form and supporting records to identify where the mismatch originated.',
      'Ask the school which authority can amend the original register and whether a board-level correction is also required.',
      'Obtain the official evidence list and confirm whether an affidavit, gazette or other proof is actually required in that jurisdiction.',
      'Submit a correction request through the authorized office and retain a dated acknowledgement.',
      'Verify that the corrected entry is reflected in each relevant record before requesting a revised certificate.',
    ],
  },
  {
    value: 'correction-date',
    label: 'Date of birth / date-field correction',
    purpose: 'Correct a date field in a school record where the applicable rules permit correction.',
    firstContact: 'School records custodian',
    escalation: 'Block / district education office and the responsible board, as applicable.',
    steps: [
      'Identify the original source record used at admission and compare it with the school register.',
      'Ask the authority for the applicable correction window, permitted grounds and documentary evidence.',
      'Do not assume a correction is permitted or that a particular document is sufficient; rules differ by board and State.',
      'Submit the request with only the required evidence through the official channel.',
      'Retain the acknowledgement and request written confirmation of the decision.',
    ],
  },
  {
    value: 'migration',
    label: 'Migration / board record handoff',
    purpose: 'Understand the records required when changing board or moving between education systems.',
    firstContact: 'Current school and issuing board',
    escalation: 'District education office and both relevant board offices where jurisdiction requires.',
    steps: [
      'Confirm whether the move is within the same board, between boards or across State systems.',
      'Ask both the sending and receiving authorities for current migration and admission requirements.',
      'Confirm whether a transfer certificate, migration certificate, marks record or equivalence document is required.',
      'Keep separate acknowledgements for each authority request.',
      'Verify the receiving school has accepted the required records before assuming the process is complete.',
    ],
  },
]);

export const EVIDENCE_TYPES = Object.freeze([
  { value: 'school-register', label: 'School register / admission record reference' },
  { value: 'prior-certificate', label: 'Prior certificate reference' },
  { value: 'supporting-record', label: 'Supporting record requested by authority' },
  { value: 'acknowledgement', label: 'Application acknowledgement' },
  { value: 'fee-receipt', label: 'Official fee receipt, if applicable' },
  { value: 'other', label: 'Other authority-requested evidence' },
]);

export function normalizeSchoolText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateAuthoritySource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Issuing school, board or education office is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function getAuthoritySourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Source not verified', detail: 'No complete authority source record is available.' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source date.' };
  if (now - checked > 180 * 86400000) return { status: 'stale', label: 'Source needs rechecking', detail: 'School and board rules may change; recheck the official source.' };
  return { status: 'current', label: 'Source date recorded', detail: 'Confirm the current rule with the issuing authority.' };
}

export function getPathway(pathwayId) {
  return RECORD_PATHWAYS.find((pathway) => pathway.value === pathwayId) || null;
}

export function validateCaseNote(input) {
  const errors = [];
  if (!input?.pathway || !getPathway(input.pathway)) errors.push('Choose a record pathway.');
  if (!input?.caseLabel?.trim() || input.caseLabel.length > 60) errors.push('Enter a private case label of 60 characters or fewer.');
  else if (!validatePrivacySafeCaseLabel(input.caseLabel).ok) errors.push(validatePrivacySafeCaseLabel(input.caseLabel).message);
  if (!input?.authorityLevel || !['school', 'block', 'district', 'board', 'multiple', 'unknown'].includes(input.authorityLevel)) errors.push('Choose the authority level you are contacting.');
  if ((input?.notes || '').length > 500) errors.push('Notes must be 500 characters or fewer.');
  if (input?.source) errors.push(...validateAuthoritySource(input.source));
  return errors;
}

export function createCaseNote(input, id = 'school-case-' + Date.now()) {
  const errors = validateCaseNote(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    note: {
      id,
      pathway: input.pathway,
      caseLabel: input.caseLabel.trim(),
      authorityLevel: input.authorityLevel,
      stateOrBoard: String(input.stateOrBoard || '').trim().slice(0, 120),
      notes: String(input.notes || '').trim(),
      source: input.source ? { ...input.source } : null,
      createdAt: new Date().toISOString(),
      privacy: 'parent-held-local-only',
    },
  };
}

export function createChronologyEntry(input, id = 'school-event-' + Date.now()) {
  if (!input?.caseId) return { ok: false, error: 'Choose a private case note.' };
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) return { ok: false, error: 'Enter a valid event date.' };
  if (!input?.event?.trim() || input.event.length > 160) return { ok: false, error: 'Enter an event description of 160 characters or fewer.' };
  if ((input?.reference || '').length > 80) return { ok: false, error: 'Reference must be 80 characters or fewer.' };
  return {
    ok: true,
    entry: {
      id,
      caseId: input.caseId,
      date: new Date(input.date).toISOString(),
      event: input.event.trim(),
      reference: String(input.reference || '').trim(),
      status: input.status || 'recorded',
      createdAt: new Date().toISOString(),
    },
  };
}

export function buildEvidenceChecklist(pathwayId, requiredTypes = []) {
  const pathway = getPathway(pathwayId);
  if (!pathway) return [];
  return [
    { id: 'confirm-authority', label: 'Confirm the authority responsible for this record pathway.' },
    { id: 'confirm-rules', label: 'Obtain the current official form, evidence list, fee and correction window.' },
    ...requiredTypes.map((type) => ({
      id: 'evidence-' + type,
      label: 'Prepare only if requested: ' + (EVIDENCE_TYPES.find((item) => item.value === type)?.label || type),
    })),
    { id: 'acknowledgement', label: 'Retain the dated acknowledgement / diary number.' },
    { id: 'follow-up', label: 'Record the follow-up date and ask for written status.' },
    { id: 'verify-output', label: 'Check the issued or corrected record before the process is considered complete.' },
  ];
}

export function validatePrivacySafeCaseLabel(value) {
  const text = String(value || '').trim();
  if (!text) return { ok: false, message: 'Use a short private label, such as “Transfer case A”.' };
  if (/\b\d{8,}\b/.test(text)) return { ok: false, message: 'Do not use a student ID, Aadhaar number or other long identity number.' };
  if (/\b(?:aadhaar|student id|roll number|admission number|full name)\b/i.test(text)) return { ok: false, message: 'Do not include a child’s identity details in the case label.' };
  return { ok: true };
}

export function readSchoolWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(SCHOOL_RECORDS_STORAGE_KEY) || '{}');
    return {
      cases: Array.isArray(value.cases) ? value.cases : [],
      chronology: Array.isArray(value.chronology) ? value.chronology : [],
    };
  } catch {
    return { cases: [], chronology: [], error: 'Saved case notes could not be read.' };
  }
}

export function writeSchoolWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SCHOOL_RECORDS_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy your chronology before leaving this page.' };
  }
}
