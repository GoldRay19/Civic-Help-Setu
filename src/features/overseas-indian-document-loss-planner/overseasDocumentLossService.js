export const DOCUMENT_GUIDE_REVIEWED_AT = '2026-12-28';

export const LOST_DOCUMENT_TYPES = Object.freeze([
  { id: 'indian-passport', label: 'Indian passport' },
  { id: 'foreign-visa', label: 'Foreign visa / entry vignette' },
  { id: 'residence-permit', label: 'Foreign residence permit / PR card' },
  { id: 'oci-card', label: 'OCI card' },
  { id: 'local-id', label: 'Local identity card / driving licence' },
  { id: 'other', label: 'Other travel or identity document' },
]);

export const LOSS_SITUATIONS = Object.freeze([
  { id: 'lost', label: 'Lost / misplaced' },
  { id: 'stolen', label: 'Stolen / suspected theft' },
  { id: 'damaged', label: 'Damaged / unreadable' },
  { id: 'confiscated', label: 'Retained / confiscated by an authority' },
  { id: 'unknown', label: 'Not sure what happened' },
]);

export const DOCUMENT_COUNTRIES = Object.freeze([
  { id: 'uk', label: 'United Kingdom', jurisdiction: 'UK local police, UKVI / Home Office and Indian Mission' },
  { id: 'us', label: 'United States', jurisdiction: 'Local police, US immigration authority and Indian Mission' },
  { id: 'canada', label: 'Canada', jurisdiction: 'Local police, IRCC / CBSA and Indian Mission' },
  { id: 'singapore', label: 'Singapore', jurisdiction: 'Singapore Police, ICA / MOM and Indian Mission' },
  { id: 'other', label: 'Other / not listed', jurisdiction: 'Local police and competent immigration authority in the country of loss' },
]);

export const DOCUMENT_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'mea-missions',
    countryId: 'all',
    documentTypes: ['indian-passport', 'foreign-visa', 'residence-permit', 'oci-card', 'local-id', 'other'],
    authority: 'Ministry of External Affairs, Government of India',
    title: 'Indian Missions and Posts abroad',
    url: 'https://www.mea.gov.in/indian-missions-abroad.htm',
    sourceType: 'official-indian-government',
    effectiveFrom: 'Current directory',
    lastVerified: '2026-12-28',
    version: 'directory-live',
    reviewerRole: 'Official directory — recheck mission page',
    summary: 'Use the official directory to identify the Indian Embassy, High Commission or Consulate responsible for the place where the document was lost.',
    guidance: [
      'MEA passport guidance says Indians abroad should contact the nearest Indian Embassy / Consulate for passport-related services.',
      'Mission-specific procedures, appointments, fees, police report requirements and document checklists vary by jurisdiction.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Mission jurisdiction, appointment systems and consular checklists may change.',
  },
  {
    id: 'mea-citizen-charter',
    countryId: 'all',
    documentTypes: ['indian-passport'],
    authority: 'Ministry of External Affairs, Government of India',
    title: 'MEA Citizen Charter — passport services abroad',
    url: 'https://www.mea.gov.in/Images/attach/Citizen_Charter_2025.pdf',
    sourceType: 'official-indian-government',
    effectiveFrom: 'June 2025 charter',
    lastVerified: '2026-12-28',
    version: '2025-charter',
    reviewerRole: 'Official central guidance — mission confirmation required',
    summary: 'The Citizen Charter says passport-related services for Indians abroad should be handled by the nearest Embassy / Consulate and links to the official Mission directory.',
    guidance: [
      'The Charter points overseas applicants to the nearest Indian Embassy / Consulate for passport services.',
      'The actual application, evidence, fees and timing must be confirmed with the responsible Mission / Post.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Mission processes and service standards may change after the published Charter.',
  },
  {
    id: 'indian-passport-rules',
    countryId: 'all',
    documentTypes: ['indian-passport'],
    authority: 'Government of India — Passport Rules',
    title: 'Passport Rules — loss, theft and Emergency Certificate',
    url: 'https://www.mea.gov.in/images/pdf/passport1980.pdf',
    sourceType: 'official-indian-law',
    effectiveFrom: 'Passport Rules, 1980 — verify current amendments',
    lastVerified: '2026-12-28',
    version: 'rule-text-reference',
    reviewerRole: 'Legal source — verify current amendments with Mission',
    summary: 'The published Passport Rules describe reporting an unintentionally lost or destroyed passport to the nearest Indian Mission / Post and local police, and list circumstances where an Emergency Certificate may be issued.',
    guidance: [
      'The Rules describe an Emergency Certificate for certain Indian citizens abroad, including cases where a lost / stolen passport cannot be reissued without verification.',
      'An Emergency Certificate is a restricted travel document; the Mission determines eligibility, validity and permitted journey. Do not assume it is a substitute for a full replacement passport.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Check the current amended rules and mission-specific procedure before relying on a statutory extract.',
  },
  {
    id: 'sewa-consular',
    countryId: 'all',
    documentTypes: ['indian-passport', 'oci-card', 'other'],
    authority: 'Ministry of External Affairs — SEWA',
    title: 'Indian Consular Services System (SEWA)',
    url: 'https://indianconsularservices.mea.gov.in/',
    sourceType: 'official-indian-government',
    effectiveFrom: 'Live consular services portal',
    lastVerified: '2026-12-28',
    version: 'portal-live',
    reviewerRole: 'Official portal — mission service availability varies',
    summary: 'SEWA is the MEA online platform for selected miscellaneous consular services at Indian Missions / Posts abroad.',
    guidance: [
      'The portal allows users to select a country, Mission and available service, submit an application and upload documents where the service is enabled.',
      'Not every Mission or lost-document service may be available through the same online flow. Confirm the correct service with the Mission.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Services and online availability vary by Mission / Post.',
  },
  {
    id: 'uk-evisa',
    countryId: 'uk',
    documentTypes: ['foreign-visa', 'residence-permit'],
    authority: 'UK Visas and Immigration (UKVI)',
    title: 'UK eVisa and UKVI account guidance',
    url: 'https://www.gov.uk/evisa',
    sourceType: 'official-destination-government',
    effectiveFrom: 'Current eVisa system guidance',
    lastVerified: '2026-12-28',
    version: 'evisa-live',
    reviewerRole: 'Official UK guidance — confirm account-specific action',
    summary: 'UKVI explains how to access an eVisa and manage immigration status online. Many former physical BRP records have transitioned to eVisas.',
    guidance: [
      'If a physical card or passport containing a visa is lost, confirm with UKVI how to access or update the digital status record and whether any travel document update is needed.',
      'Do not assume that a lost physical document means immigration status has ended; confirm the record and travel requirements with UKVI.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'UKVI account procedures and document formats may change.',
  },
  {
    id: 'us-uscis-green-card',
    countryId: 'us',
    documentTypes: ['residence-permit'],
    authority: 'U.S. Citizenship and Immigration Services (USCIS)',
    title: 'Replace a Green Card',
    url: 'https://www.uscis.gov/green-card/after-we-grant-your-green-card/replace-your-green-card',
    sourceType: 'official-destination-government',
    effectiveFrom: 'Current USCIS page',
    lastVerified: '2026-12-28',
    version: 'uscis-live',
    reviewerRole: 'Official US guidance — status and location specific',
    summary: 'USCIS explains the Form I-90 process for replacing or renewing a Permanent Resident Card in specified circumstances.',
    guidance: [
      'A lost or stolen Green Card may require a replacement application, but a permanent resident outside the United States may need separate travel documentation before returning.',
      'Check the current USCIS and Department of State process for the person’s location and travel plans.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Form editions, fees, eligibility and travel procedures may change.',
  },
  {
    id: 'us-lost-visa',
    countryId: 'us',
    documentTypes: ['foreign-visa'],
    authority: 'U.S. Department of State',
    title: 'Lost or stolen U.S. visas',
    url: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/lost-stolen-visas.html',
    sourceType: 'official-destination-government',
    effectiveFrom: 'Current Department of State guidance',
    lastVerified: '2026-12-28',
    version: 'dos-live',
    reviewerRole: 'Official US guidance — applies to US visa holders',
    summary: 'The Department of State explains how to report a lost or stolen U.S. visa and the implications for a visa holder.',
    guidance: [
      'The page applies to a lost or stolen US visa, not to every foreign visa held by an Indian traveller.',
      'Follow the instructions for the relevant US consular post and local police as directed by the official guidance.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Consular reporting and reapplication procedures may change.',
  },
  {
    id: 'canada-prtd',
    countryId: 'canada',
    documentTypes: ['residence-permit'],
    authority: 'Immigration, Refugees and Citizenship Canada (IRCC)',
    title: 'Permanent Resident Travel Document (PRTD)',
    url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/new-immigrants/pr-travel-document.html',
    sourceType: 'official-destination-government',
    effectiveFrom: 'Current IRCC guidance',
    lastVerified: '2026-12-28',
    version: 'ircc-live',
    reviewerRole: 'Official Canadian guidance — status and travel specific',
    summary: 'IRCC explains when a permanent resident outside Canada may need a PRTD to travel to Canada on a commercial carrier.',
    guidance: [
      'A lost PR card abroad may affect boarding a commercial carrier to Canada; check whether a PRTD is required for the return journey.',
      'A PRTD is not a replacement PR card and has its own application and eligibility requirements.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Application procedures, document rules and processing times may change.',
  },
  {
    id: 'singapore-ica',
    countryId: 'singapore',
    documentTypes: ['residence-permit', 'local-id'],
    authority: 'Immigration & Checkpoints Authority (ICA), Singapore',
    title: 'ICA — immigration passes and identity documents',
    url: 'https://www.ica.gov.sg/',
    sourceType: 'official-destination-government',
    effectiveFrom: 'Current ICA portal',
    lastVerified: '2026-12-28',
    version: 'ica-live',
    reviewerRole: 'Official portal — identify exact pass type',
    summary: 'ICA is the official authority for Singapore immigration and identity services. The correct replacement process depends on the exact pass or identity card.',
    guidance: [
      'Confirm whether the missing document is an ICA-issued card, a work pass issued by MOM, a visa record or another credential.',
      'Report the loss and use the official authority portal for the exact document type; do not assume all pass types are handled by ICA.',
    ],
    timeSensitive: true,
    timeSensitiveReason: 'Different pass types may have separate issuing authorities and replacement steps.',
  },
]);

export function getDocumentCountry(id) {
  return DOCUMENT_COUNTRIES.find((item) => item.id === id) || null;
}

export function getDocumentSources(countryId, documentType) {
  return DOCUMENT_OFFICIAL_SOURCES.filter((source) => {
    const countryMatches = source.countryId === 'all' || countryId === 'other' || source.countryId === countryId;
    const typeMatches = source.documentTypes.includes(documentType);
    return countryMatches && typeMatches;
  });
}

export function getDocumentSourceFreshness(source, today = DOCUMENT_GUIDE_REVIEWED_AT) {
  if (!source?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(source.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check the authority page' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function getJurisdictionState(countryId, documentType) {
  if (!getDocumentCountry(countryId)) return { state: 'unsupported', label: 'Country not listed', message: 'Use the Indian Mission directory and the destination country’s official immigration authority.' };
  const sources = getDocumentSources(countryId, documentType);
  const localSourceCount = sources.filter((source) => source.countryId !== 'all').length;
  if (countryId === 'other') return { state: 'unsupported', label: 'Manual jurisdiction confirmation required', message: 'The selected country is not in the starter catalogue. Confirm the local police, immigration authority and Indian Mission for the exact jurisdiction.' };
  if (!localSourceCount) return { state: 'partial', label: 'Indian guidance only', message: 'The directory has Indian Mission guidance but no document-specific destination source for this selection. Do not infer local rules.' };
  return { state: 'matched', label: 'Destination source available', message: 'Review the destination authority source and confirm that it applies to this exact document type and status.' };
}

export function buildDocumentLossJourney(input) {
  const errors = [];
  const country = getDocumentCountry(input?.countryId);
  if (!country) errors.push('Choose the country where the document was lost.');
  if (!LOST_DOCUMENT_TYPES.some((item) => item.id === input?.documentType)) errors.push('Choose the document type.');
  if (!LOSS_SITUATIONS.some((item) => item.id === input?.situation)) errors.push('Choose the loss situation.');
  if (errors.length) return { ok: false, errors };
  const urgent = input.situation === 'stolen' || input.documentType === 'indian-passport' || input.situation === 'confiscated';
  const steps = [
    'Move to a safe place. If there is an immediate threat, contact the local emergency service; do not use a routine document portal for an emergency.',
    'Make a private list of the missing document type, approximate loss time and general location. Do not post document numbers or scans publicly.',
    'If theft is suspected, or the local authority / insurer requires it, report the loss to local police and ask how to obtain an official report or reference.',
    'For an Indian passport, contact the nearest Indian Embassy / High Commission / Consulate promptly and follow its current lost-passport checklist.',
    'For a foreign visa or residence permit, contact the destination immigration authority or issuing body and confirm how to preserve or re-establish the digital status record.',
    'Contact the airline or carrier before travel. A police report, passport application receipt or photocopy may not be accepted as a travel document.',
    'Ask the issuing authority about replacement passport, Emergency Certificate, visa replacement, residence card replacement or temporary evidence as applicable.',
    'Notify your insurer, employer, school or other institution only through verified channels if the missing document affects travel, work or enrolment.',
    'Keep application references and replacement documents securely and update any connected travel / immigration account as directed by the issuing authority.',
  ];
  if (input.documentType === 'indian-passport') {
    steps.splice(3, 0, 'MEA Passport Rules describe reporting an unintentionally lost passport to the nearest Indian Mission / Post and local police; confirm the current mission procedure and any required police report.');
    steps.push('An Emergency Certificate may be considered by the Mission for eligible return-to-India cases; it is not a universal substitute for a replacement passport or onward travel permission.');
  }
  return {
    ok: true,
    journey: {
      country,
      documentType: LOST_DOCUMENT_TYPES.find((item) => item.id === input.documentType).label,
      situation: LOSS_SITUATIONS.find((item) => item.id === input.situation).label,
      urgency: urgent ? 'priority-contact' : 'routine-replacement',
      steps,
      status: 'preparation-only-not-a-submission',
      notice: 'The issuing authority, Indian Mission / Post, destination immigration authority and carrier decide the accepted evidence, replacement route and travel permission.',
    },
  };
}

export function getDocumentEvidenceChecklist(documentType) {
  const common = [
    'Police report or loss reference, if required by local law, the Mission, insurer or issuing authority.',
    'Any available photocopy / digital copy of the missing document, kept privately and shared only through verified official channels.',
    'Proof of identity or citizenship requested by the issuing authority.',
    'Recent photograph and application form in the format specified by the Mission / authority.',
    'Proof of current immigration status or visa record, where applicable.',
    'Travel itinerary or carrier information only if the authority asks for it; do not publish booking references.',
  ];
  const specific = {
    'indian-passport': ['Indian passport reissue / lost passport application and Mission checklist.', 'Emergency Certificate request only if the Mission confirms eligibility and a direct return-to-India route is needed.'],
    'foreign-visa': ['Visa grant notice, electronic visa record or application reference if available.', 'Issuing country’s lost-visa instructions and any new visa application requirements.'],
    'residence-permit': ['Residence status account or permit grant notice.', 'Destination authority replacement process and any travel document needed to board a carrier.'],
    'oci-card': ['OCI registration / grant details if available.', 'Indian Mission / OCI service instructions for the exact loss and passport situation.'],
    'local-id': ['Local issuing authority replacement form and identity proof.', 'Driving entitlement or identity status confirmation if the lost item was a licence or local ID.'],
    other: ['The issuing body’s replacement checklist for the exact document type.'],
  };
  return [...common, ...(specific[documentType] || specific.other)];
}

export function getDocumentUrgencyNotice(situation, documentType) {
  if (situation === 'stolen' || situation === 'confiscated') return 'Priority: contact local police / competent authority where appropriate, the issuing authority and the Indian Mission. If the document was retained by an authority, obtain the official reason and case reference; do not try to retrieve it yourself.';
  if (documentType === 'indian-passport') return 'Priority: contact the nearest Indian Mission / Post promptly. If travel is imminent, contact the airline and Mission before going to the airport.';
  return 'Routine: confirm the issuing authority’s replacement procedure and whether the loss affects travel, work, study or immigration status.';
}

export function getDocumentPrivacyNotice() {
  return 'Never enter passport numbers, visa numbers, residence-card numbers, Aadhaar, OTPs, passwords, full document scans, booking references or private contact details in this planner. It does not upload, store or transmit identity documents.';
}

export function getDocumentScopeNotice() {
  return 'This planner provides a source-linked action checklist, not a replacement document or legal status determination. Country-specific rules and Mission procedures are not interchangeable.';
}

export function getDocumentErrorStates() {
  return {
    offline: 'You are offline or the directory cannot be loaded. Use the official Mission directory from a trusted connection and contact the authority directly.',
    unsupported: 'This country is not covered by the starter catalogue. The Indian Mission and destination immigration authority must confirm the correct route.',
    conflict: 'The Indian and destination authority sources may address different parts of the process. Do not choose one rule automatically; request written clarification from both authorities.',
    stale: 'The source review date is old. Re-open the official authority page and confirm the current process before submitting an application.',
  };
}

export function buildAuthorityInquiryDraft(input) {
  const country = getDocumentCountry(input?.countryId);
  if (!country) return { ok: false, errors: ['Choose the country where the document was lost.'] };
  if (!String(input?.question || '').trim()) return { ok: false, errors: ['Enter a non-sensitive question for the authority.'] };
  if (String(input.question).length > 400) return { ok: false, errors: ['Keep the question under 400 characters.'] };
  if (/\b\d{8,}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input.question)) return { ok: false, errors: ['Remove document numbers and private contact details from the draft.'] };
  return {
    ok: true,
    draft: 'Subject: Guidance requested for a lost document abroad\n\nHello,\n\nI am an Indian national currently in ' + country.label + ' and need guidance about a lost ' + (LOST_DOCUMENT_TYPES.find((item) => item.id === input.documentType)?.label || 'document') + '.\n\nQuestion: ' + input.question.trim() + '\n\nPlease confirm the correct official reporting route, required documents, appointment process and whether any temporary travel document or digital status update is available in my circumstances.\n\nThank you.',
  };
}
