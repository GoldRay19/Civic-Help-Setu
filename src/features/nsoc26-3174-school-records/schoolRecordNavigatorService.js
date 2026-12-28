export const SCHOOL_RECORD_SOURCE_CHECKED_AT = '2026-12-28';

export const RECORD_PATHWAYS = Object.freeze([
  {
    id: 'transfer-certificate',
    title: 'Transfer Certificate (TC) — first issue',
    responsible: 'Current / last-attended school and its Head of Institution.',
    overview: 'A school-issued certificate records the student leaving or transferring from the institution. Confirm dues, school records, format and any countersignature requirement with the receiving authority.',
    steps: [
      'Contact the Head of Institution / school office and request the current TC application process.',
      'Ask the school to verify the admission register, attendance / withdrawal record and any required clearance before preparing the certificate.',
      'Confirm whether the TC must be authenticated, countersigned or verified by another education authority for the receiving school / board.',
      'Check the certificate for correct school details, dates, class / course and official signature before accepting it.',
      'Retain the authenticated copy and the school acknowledgement securely; submit it only through the receiving institution’s official admission channel.',
    ],
    evidence: ['Parent / guardian application in the school’s prescribed format', 'Existing school records held by the institution', 'Any clearance / fee receipt required by the school’s current rules'],
  },
  {
    id: 'duplicate-transfer-certificate',
    title: 'Duplicate Transfer Certificate',
    responsible: 'School that issued the original TC; district / board authority only where the school’s rules require escalation.',
    overview: 'A duplicate TC is a replacement for a lost or damaged school-issued certificate. It does not change the underlying student record.',
    steps: [
      'Contact the issuing school and ask for its current duplicate-certificate procedure and declaration / loss-report requirements.',
      'Ask the school to verify its original issue entry and whether it can issue a duplicate marked as duplicate.',
      'Submit only the evidence the school officially requires; do not send original identity or student documents to an unverified agent.',
      'Check the duplicate copy for a clear duplicate marking, issue date, school seal and authorised signature.',
      'If the school has closed or records are unavailable, ask the Block / District Education Officer or successor authority which office holds the records.',
    ],
    evidence: ['Application to the issuing school', 'Available copy / scan of the original TC, if held', 'Loss declaration or other proof only if the issuing authority requires it'],
  },
  {
    id: 'school-record-correction',
    title: 'Correction in school admission / student records',
    responsible: 'School Head / Principal and record custodian; Block / District Education Office if school-level escalation is needed.',
    overview: 'A correction to a school record should first be checked against the source documents and admission register. A correction in the school register may not automatically change a board-issued certificate.',
    steps: [
      'Identify which school-held record is wrong: admission form, scholar register, admission-and-withdrawal register, attendance register or TC.',
      'Ask the school to compare the entry with the original admission evidence and the applicable State / UT education department instructions.',
      'Submit a written correction request through the parent / guardian and ask for a dated acknowledgement and a list of required evidence.',
      'Request a written decision and an updated certified extract / corrected document if the school accepts the correction.',
      'If the school refuses or does not respond, escalate to the Block Education Officer / District Education Officer or the State / UT education department grievance channel.',
    ],
    evidence: ['School-prescribed correction request', 'Relevant original source record held by the school', 'Public supporting document only where the authority requires it', 'Previous TC / marksheet only if relevant to the requested correction'],
  },
  {
    id: 'board-certificate-correction',
    title: 'Correction in board-issued certificate / marksheet',
    responsible: 'School forwards the request; the relevant examination board decides under its current bye-laws / notifications.',
    overview: 'Board-issued records have separate correction rules. Distinguish a typographical correction to match school records from a substantive change to the underlying particulars.',
    steps: [
      'Confirm which board issued the certificate and which examination / year it relates to.',
      'Ask the school to verify the original admission form, school register and data submitted to the board.',
      'Read the current board bye-laws and notifications for the exact correction category, time limit, evidence and fee.',
      'Submit the request through the school or board channel specified in the current instructions; retain acknowledgement and reference.',
      'Do not assume a school-level correction automatically changes the board record; obtain the board’s written outcome and revised certificate if approved.',
    ],
    evidence: ['Board-prescribed application forwarded by the school, where required', 'Original admission form and school register extracts', 'Previous school TC / supporting public record where required by the board', 'Court order / Gazette notification only where the board’s current rules require it for a change rather than a correction'],
  },
]);

export const BOARD_CORRECTION_BRANCHES = Object.freeze([
  {
    id: 'spelling-typographical',
    label: 'Spelling / typographical correction',
    guidance: 'Ask the school to compare the certificate with the original admission form, admission-and-withdrawal register and the board data submitted by the school. The board may require the application to be forwarded by the Head of Institution.',
    caution: 'A correction should align with authoritative school records; a different name from those records may be treated as a substantive change.',
  },
  {
    id: 'date-of-birth-typographical',
    label: 'Date-of-birth typographical correction',
    guidance: 'Ask the school and board to classify the issue as a genuine clerical / typographical error and identify the source record. CBSE bye-laws have specific restrictions and evidence requirements for date-of-birth corrections.',
    caution: 'Do not assume a date of birth can be changed. Check the latest board bye-laws, amendments, applicable time limit and any court-order requirements before filing.',
  },
  {
    id: 'substantive-name-change',
    label: 'Substantive name / surname change',
    guidance: 'This is different from correcting a spelling error. Ask the board for its current procedure and whether a court order, Government Gazette notification or other legal document is required.',
    caution: 'Do not use the spelling-correction route for a legal name change or a change that is not supported by the existing school record.',
  },
  {
    id: 'parent-guardian-name',
    label: 'Parent / guardian name correction',
    guidance: 'Ask the school to compare the original admission form and admission register, then check the current board rule for parent / guardian name corrections.',
    caution: 'The evidence and permitted correction scope depend on the board and the nature of the discrepancy.',
  },
]);

export function getBoardCorrectionBranch(branchId) {
  return BOARD_CORRECTION_BRANCHES.find((branch) => branch.id === branchId) || null;
}

export const SCHOOL_RECORD_AUTHORITIES = Object.freeze([
  {
    id: 'cbse',
    name: 'Central Board of Secondary Education (CBSE)',
    authorityType: 'national-board',
    sources: [
      {
        title: 'CBSE — Admission and transfer / migration procedure',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://www.cbse.gov.in/cbsenew/admission.html',
        summary: 'Official admission and transfer procedure, including authenticated TC and duplicate TC information.',
      },
      {
        title: 'CBSE — Streamlining demographic correction process (2 September 2025)',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://www.cbse.gov.in/CBSENew/documents/Streamlining_Process_Corrections_Demographic_02092025.pdf',
        summary: 'School verification steps for demographic details before registration and examination submissions.',
      },
      {
        title: 'CBSE — Examination Bye-Laws / certification correction provisions',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://www.cbse.gov.in/examin~1/certification1.htm',
        summary: 'Official certification provisions for name and date-of-birth corrections; read the current text and subsequent amendments.',
      },
      {
        title: 'CBSE — Examination Bye-Laws notification (2018)',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://www.cbse.gov.in/CBSENew/bylawspdf/NOTIFICATION%2001-02-2018.pdf',
        summary: 'Amendment material relating to name and date-of-birth correction provisions; check current consolidated rules.',
      },
    ],
    caution: 'CBSE requirements and time limits are category-specific and may be amended. Do not apply an old circular or time limit without checking the latest board notification.',
  },
  {
    id: 'state-board',
    name: 'State / Union Territory School Education Department or Board',
    authorityType: 'state-board',
    sources: [
      {
        title: 'Department / Board official portal',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://www.education.gov.in/',
        summary: 'Use the State / UT education department or examination board’s own official website for the applicable circulars and grievance route. This Ministry portal is a national starting point, not a substitute for state rules.',
      },
    ],
    caution: 'State-board TC forms, correction rules, proof requirements, fees and timelines differ. Confirm the current State / UT board notice and district office jurisdiction; no national state-board deadline is assumed here.',
  },
  {
    id: 'government-school',
    name: 'Government school — school / block / district authority',
    authorityType: 'government-school',
    sources: [
      {
        title: 'Ministry of Education — Department of School Education and Literacy',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://www.education.gov.in/',
        summary: 'National ministry portal and links to school-education programmes and departments.',
      },
      {
        title: 'UDISE+ — official school education data portal',
        checkedAt: SCHOOL_RECORD_SOURCE_CHECKED_AT,
        url: 'https://udiseplus.gov.in/',
        summary: 'School education data portal; not an individual student certificate correction service.',
      },
    ],
    caution: 'For a government school, begin with the school Head / Principal and identify the State / UT rules. The Block Education Officer, District Education Officer or equivalent authority handles escalation according to the local administrative structure.',
  },
]);

export const PARENT_PREPARATION_CHECKLIST = Object.freeze([
  'Keep a private copy of the existing TC, marksheet or school acknowledgement for your own reference.',
  'Write down the exact document to be issued or corrected and distinguish a spelling correction from a substantive change.',
  'Ask the school which source record is authoritative and which evidence is required under the current board / State rules.',
  'Submit the application through the school office or official portal and request a dated acknowledgement.',
  'Ask for the name / designation of the responsible office, expected processing steps and a written deficiency note if documents are incomplete.',
  'Do not hand over original certificates unless the authority specifically requires inspection; ask for a receipt if an original is retained.',
  'Keep the original documents and any child identity details private; never upload them to this guide or post them publicly.',
]);

export const ESCALATION_GUIDANCE = Object.freeze([
  'First contact the school Head / Principal or the records / examination office and request a written status.',
  'For a government school, identify the Block Education Officer / equivalent block office and then the District Education Officer / district education office.',
  'For a board-issued certificate, use the board’s official school-forwarded application or grievance route; the school may need to verify its original records.',
  'If the issue remains unresolved, use the State / UT School Education Department grievance channel or the board’s published escalation mechanism.',
  'Keep dated acknowledgements, written replies and dispatch proof in a private folder.',
  'If a deadline, legal order or disputed identity / birth record is involved, obtain advice from the competent authority or a qualified legal professional.',
]);

export function normaliseSchoolText(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

export function getRecordPathway(pathwayId) {
  return RECORD_PATHWAYS.find((pathway) => pathway.id === pathwayId) || null;
}

export function getSchoolAuthority(authorityId) {
  return SCHOOL_RECORD_AUTHORITIES.find((authority) => authority.id === authorityId) || null;
}

export function getSchoolAuthorityResponsibilities(authorityId, pathwayId) {
  const authority = getSchoolAuthority(authorityId);
  const pathway = getRecordPathway(pathwayId);
  if (!authority || !pathway) return null;
  return {
    authority: authority.name,
    responsible: pathway.responsible,
    caution: authority.caution,
  };
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateChronologyEntry(input) {
  const errors = [];
  const date = normaliseSchoolText(input?.date);
  const office = normaliseSchoolText(input?.office);
  const event = normaliseSchoolText(input?.event);
  const status = normaliseSchoolText(input?.status);
  const note = normaliseSchoolText(input?.note);
  const sensitivePatterns = [
    /\b(?:student name|child name|date of birth|dob|aadhaar|student id|admission number|roll number|registration number|phone number|mobile number|email address)\b/i,
    /\b\d{10,12}\b/,
    /\b[A-Z]{2,5}\d{4,12}\b/i,
  ];
  if (!isValidIsoDate(date)) errors.push('Enter a valid chronology date.');
  if (office.length < 2 || office.length > 120) errors.push('Enter the school or education office name.');
  if (event.length < 3 || event.length > 160) errors.push('Enter a short process event label.');
  if (status.length < 2 || status.length > 120) errors.push('Enter the outcome or follow-up status.');
  if (note.length > 240) errors.push('Private chronology note must be 240 characters or fewer.');
  if (sensitivePatterns.some((pattern) => pattern.test([office, event, status, note].join(' ')))) errors.push('Remove child names, dates of birth, school IDs, admission / roll numbers, phone numbers and personal contact details.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    entry: {
      id: 'school-chronology-' + Date.now(),
      date,
      office,
      event,
      status,
      note,
      createdAt: new Date().toISOString(),
      privacy: 'non-identifying-parent-held-chronology',
    },
  };
}

export function validateApplicationDraft(input) {
  const errors = [];
  const authorityId = normaliseSchoolText(input?.authorityId);
  const pathwayId = normaliseSchoolText(input?.pathwayId);
  const jurisdiction = normaliseSchoolText(input?.jurisdiction);
  const boardName = normaliseSchoolText(input?.boardName);
  const requestedAction = normaliseSchoolText(input?.requestedAction);
  if (!getSchoolAuthority(authorityId)) errors.push('Choose a supported authority type.');
  if (!getRecordPathway(pathwayId)) errors.push('Choose a supported certificate pathway.');
  if (jurisdiction.length < 2 || jurisdiction.length > 120) errors.push('Enter the State / UT or district jurisdiction.');
  if (authorityId === 'state-board' && boardName.length < 2) errors.push('Enter the official State / UT board name.');
  if (requestedAction.length < 10 || requestedAction.length > 500) errors.push('Describe the requested administrative action in 10 to 500 characters.');
  if (/\b(?:student name|child name|date of birth|dob|aadhaar|student id|admission number|roll number|phone number|mobile number)\b/i.test(requestedAction) || /\b\d{10,12}\b/.test(requestedAction)) errors.push('Do not enter child identifiers or personal details in the application draft.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    draft: {
      id: 'school-application-' + Date.now(),
      authorityId,
      pathwayId,
      jurisdiction,
      boardName,
      requestedAction,
      status: 'draft-not-submitted',
      notice: 'This parent-held draft has not been sent. Add child-specific information only in the school’s official application channel, never in this guide.',
    },
  };
}

export function getSchoolSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Source check date unavailable' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'unknown', label: 'Source date invalid' };
  if (now - checked > 365 * 86400000) return { status: 'stale', label: 'Recheck current board / department notice' };
  return { status: 'recent', label: 'Official link checked recently; confirm current rules' };
}

export function createChronologyExport(entries) {
  const lines = [
    'Parent-held school record correction / transfer chronology',
    'Generated: ' + new Date().toISOString(),
    'This export should contain only non-identifying process information.',
    '',
    'Date | Office | Event | Status | Note',
    ...(entries || []).map((entry) => [entry.date, entry.office, entry.event, entry.status, entry.note]
      .map((value) => String(value).replace(/[|\r\n]/g, ' ')).join(' | ')),
  ];
  return lines.join('\n');
}

export function getMinorPrivacyNotice() {
  return 'Do not enter a child’s name, date of birth, photograph, Aadhaar / student ID, admission or roll number, phone number, disability or health information, or certificate image. This navigator stores only non-identifying process steps in page memory.';
}

export function getCorrectionVsChangeNotice() {
  return 'A correction aligns an existing entry with the authoritative school record or permitted source evidence. A substantive change alters the underlying particulars and may require a different legal / board process. Ask the school and board to classify the request before submitting it.';
}

export function getNoUploadNotice() {
  return 'This page has no certificate upload or student identity form. Original certificates and supporting evidence must be submitted only through the school / board’s official process when required.';
}

export function getTransferCertificateNotice() {
  return 'For CBSE-affiliated schools, the official admission procedure describes school-issued authenticated transfer certificates and duplicate copies. Countersignature requirements can depend on the previous school and receiving-board situation; confirm the exact case with the receiving school.';
}
