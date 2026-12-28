export const FUNERAL_GUIDE_REVIEWED_AT = '2026-12-28';

export const DISPOSITION_OPTIONS = Object.freeze([
  { id: 'local-burial', label: 'Local burial in the country of death' },
  { id: 'local-cremation', label: 'Local cremation in the country of death' },
  { id: 'repatriate-body', label: 'Repatriate the body to India' },
  { id: 'repatriate-ashes', label: 'Local cremation and repatriate ashes to India' },
  { id: 'undecided', label: 'Not yet decided — request consular guidance' },
]);

export const FUNERAL_DESTINATIONS = Object.freeze([
  { id: 'uk', label: 'United Kingdom', jurisdiction: 'Local authority / coroner and Indian Mission' },
  { id: 'canada', label: 'Canada', jurisdiction: 'Provincial / territorial authority and Indian Mission' },
  { id: 'us', label: 'United States', jurisdiction: 'State / county authority and Indian Mission' },
  { id: 'singapore', label: 'Singapore', jurisdiction: 'Singapore local authorities and Indian Mission' },
  { id: 'other', label: 'Other country', jurisdiction: 'Local authority in country of death and nearest Indian Mission' },
]);

export const FUNERAL_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'india-mea-missions',
    destinationId: 'all',
    authority: 'Ministry of External Affairs, Government of India',
    title: 'Indian Missions and Posts abroad',
    url: 'https://www.mea.gov.in/indian-missions-abroad.htm',
    lastVerified: '2026-12-28',
    officialScope: 'Official directory to identify the Indian Embassy, High Commission or Consulate responsible for the location where the death occurred.',
    practicalNote: 'Contact the consular / welfare section and ask for the current death case, local disposition and transportation of remains procedure.',
    timeSensitive: true,
  },
  {
    id: 'india-mea-consular',
    destinationId: 'all',
    authority: 'Ministry of External Affairs, Government of India',
    title: 'Consular services and assistance',
    url: 'https://www.mea.gov.in/consular-services.htm',
    lastVerified: '2026-12-28',
    officialScope: 'Central government information about consular services for Indian nationals abroad.',
    practicalNote: 'The concerned Mission / Post can explain the local process, required documents and whether Indian Community Welfare Fund assistance may be considered under current rules.',
    timeSensitive: true,
  },
  {
    id: 'uk-death-abroad',
    destinationId: 'uk',
    authority: 'UK Government / Foreign, Commonwealth & Development Office',
    title: 'What to do when someone dies abroad',
    url: 'https://www.gov.uk/guidance/what-to-do-when-someone-dies-abroad',
    lastVerified: '2026-12-28',
    officialScope: 'UK guidance explaining local death registration, burial or cremation abroad and repatriation considerations for UK nationals.',
    practicalNote: 'Use this as general process context only. It is not a substitute for the local authority procedure or Indian consular instructions for an Indian national.',
    timeSensitive: true,
  },
  {
    id: 'canada-death-abroad',
    destinationId: 'canada',
    authority: 'Global Affairs Canada',
    title: 'Death outside Canada',
    url: 'https://travel.gc.ca/assistance/if-things-go-wrong/death-outside-canada',
    lastVerified: '2026-12-28',
    officialScope: 'Canadian government guidance on local burial / cremation, repatriation, local funeral providers and documentation when a Canadian dies abroad.',
    practicalNote: 'Use this as a process reference only. Confirm local requirements and the Indian Mission process for an Indian national.',
    timeSensitive: true,
  },
  {
    id: 'canada-remains-import',
    destinationId: 'canada',
    authority: 'Canada Border Services Agency',
    title: 'Importation and exportation of human remains and other human tissues',
    url: 'https://www.cbsa-asfc.gc.ca/publications/dm-md/d19/d19-9-3-eng.html',
    lastVerified: '2026-12-28',
    officialScope: 'Canadian border guidance for human remains and tissues entering or leaving Canada.',
    practicalNote: 'This source applies to Canadian border movements. For movement to India, obtain the current requirements from Indian authorities, the airline and local funeral director.',
    timeSensitive: true,
  },
  {
    id: 'us-death-abroad',
    destinationId: 'us',
    authority: 'U.S. Department of State',
    title: 'Death of a U.S. citizen abroad',
    url: 'https://travel.state.gov/en/international-travel/living-abroad/death.html',
    lastVerified: '2026-12-28',
    officialScope: 'US consular guidance about local disposition, documentation and return of remains for US citizens who die abroad.',
    practicalNote: 'This describes the US citizen process, not Indian consular requirements. Use the Indian Mission / Post for an Indian national.',
    timeSensitive: true,
  },
  {
    id: 'singapore-death-overseas',
    destinationId: 'singapore',
    authority: 'Singapore Ministry of Foreign Affairs / LifeSG',
    title: 'If the death occurred overseas',
    url: 'https://www.life.gov.sg/pages/wQk72Jr8/death-and-bereavement/death-and-funeral-arrangements/if-the-death-occurred-overseas',
    lastVerified: '2026-12-28',
    officialScope: 'Singapore guidance on local death registration, burial / cremation options and bringing remains or ashes back to Singapore.',
    practicalNote: 'This is a Singapore citizen process reference. Confirm the Indian Mission process for Indian nationals and the local authority requirements.',
    timeSensitive: true,
  },
  {
    id: 'india-parliament-mea',
    destinationId: 'all',
    authority: 'Government of India — Ministry of External Affairs (Parliamentary response)',
    title: 'Indian nationals who die abroad — local disposition and transportation of mortal remains',
    url: 'https://sansad.in/getFile/annex/268/AU2170_eTl9l8.pdf?source=pqars#page=2',
    lastVerified: '2026-12-28',
    officialScope: 'Government response describing Indian Missions / Posts coordinating with local authorities, informing next of kin and facilitating transport to India or local burial / cremation.',
    practicalNote: 'The response describes examples of documents that may be needed, including medical / death records, police reports for unnatural deaths, next-of-kin consent and Mission NOC as required. The exact list depends on the case and local law.',
    timeSensitive: true,
  },
]);

export function getFuneralDestination(id) {
  return FUNERAL_DESTINATIONS.find((item) => item.id === id) || null;
}

export function filterFuneralSources(destinationId = 'all') {
  return FUNERAL_OFFICIAL_SOURCES.filter((source) => source.destinationId === 'all' || destinationId === 'all' || source.destinationId === destinationId);
}

export function getFuneralSourceFreshness(source, today = FUNERAL_GUIDE_REVIEWED_AT) {
  if (!source?.lastVerified) return { state: 'unverified', label: 'Verification date unavailable' };
  const age = Math.floor((Date.parse(today) - Date.parse(source.lastVerified)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 180) return { state: 'outdated', label: 'Re-check local authority guidance' };
  if (age > 90) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently reviewed' };
}

export function buildFuneralJourney(input) {
  const errors = [];
  const destination = getFuneralDestination(input?.destinationId);
  if (!destination) errors.push('Choose the country where the death occurred.');
  if (!DISPOSITION_OPTIONS.some((item) => item.id === input?.disposition)) errors.push('Choose a disposition option or select undecided.');
  if (!String(input?.relationshipRole || '').trim()) errors.push('Choose your role in coordinating the arrangements.');
  if (errors.length) return { ok: false, errors };

  const common = [
    'Contact the local police / medical authority or hospital and ask which authority is responsible for the death registration and release process.',
    'Contact the Indian Embassy / High Commission / Consulate responsible for the location and ask for its current death case checklist.',
    'Notify the travel insurer, employer / institution and any relevant assistance provider; confirm cover and approved provider before incurring costs.',
    'Appoint a local funeral director experienced in international cases after checking credentials, itemised quotation and who is authorised to give instructions.',
    'Confirm whether an investigation, post-mortem, police clearance or court / coroner process affects release or timing.',
    'Ask the Mission / local authority for the exact certified documents, translations, attestations and permits required in this case.',
  ];
  const routeSteps = {
    'local-burial': [
      'Confirm the local cemetery / burial authority, available plot or burial permission, funeral director requirements and any religious / cultural arrangements.',
      'Ask the local authority whether the death certificate, burial order, next-of-kin consent or Mission letter / NOC is required.',
      'Confirm who will receive the official burial certificate and how the family can obtain certified copies.',
    ],
    'local-cremation': [
      'Confirm whether local law and facilities permit cremation and whether any investigation or cause-of-death restriction applies.',
      'Ask the crematorium / funeral director what authorisation, next-of-kin consent and Mission NOC are required.',
      'Ask for the official cremation certificate and confirm the approved method for handing over ashes.',
    ],
    'repatriate-body': [
      'Ask the local funeral director and Indian Mission for the current embalming, coffin, sealing, health, police and export clearances required.',
      'Confirm the Indian Mission NOC / consular documents and the Indian receiving authority requirements before booking transport.',
      'Ask the airline / cargo carrier for its current human-remains acceptance, packaging, route and document rules.',
      'Do not confirm the arrival funeral date until the carrier and authorities confirm the transport arrangements.',
    ],
    'repatriate-ashes': [
      'Confirm local cremation authorisation and obtain the official cremation certificate.',
      'Ask the Indian Mission, destination airline and Indian receiving authority for the current requirements for carrying or shipping ashes.',
      'Confirm whether the urn / container must be sealed, screened or accompanied by translations or additional documents.',
      'Check carrier rules before travel; do not assume ordinary post or courier is permitted.',
    ],
    undecided: [
      'Ask the Indian Mission to explain local burial, local cremation, repatriation of the body and repatriation of ashes, including documentation and cost responsibility.',
      'Ask whether any local legal deadline, investigation or facility limitation affects the available options.',
      'Do not sign a disposition or transport authorisation until the family / legal representative understands the options and authority requirements.',
    ],
  };
  return {
    ok: true,
    journey: {
      destination,
      disposition: input.disposition,
      dispositionLabel: DISPOSITION_OPTIONS.find((item) => item.id === input.disposition).label,
      relationshipRole: input.relationshipRole,
      steps: [...common, ...routeSteps[input.disposition]],
      status: 'preparation-only-not-an-official-case',
      notice: 'This is a general preparation aid. The local authorities, Indian Mission / Post, airline and destination authorities determine the exact requirements and timing.',
    },
  };
}

export function getFuneralDocumentChecklist(disposition) {
  const common = [
    'Local death certificate or official medical death record, as issued by the competent authority.',
    'Passport / identity record of the deceased, provided only to the competent authority or verified funeral provider when required.',
    'Next-of-kin or legal representative consent and proof of authority, in the form requested by the Mission / local authority.',
    'Police report, post-mortem or investigation clearance where the circumstances of death require it.',
    'Certified translation, notarisation or attestation where the receiving authority requires it.',
    'Indian Mission / Post NOC or consular documentation where required for local disposition or transportation.',
    'Travel insurance policy and insurer authorisation, if applicable.',
  ];
  const specific = {
    'local-burial': ['Local burial permit / cemetery acceptance and burial certificate, as required.'],
    'local-cremation': ['Cremation authorisation and official cremation certificate.'],
    'repatriate-body': ['Embalming / preservation certificate, coffin / sealing certificate, health clearance, export permit, carrier acceptance and Indian import / customs documentation, as required.'],
    'repatriate-ashes': ['Official cremation certificate, urn / container details and airline / carrier acceptance documents, as required.'],
    undecided: ['Ask the Indian Mission for the document list for each option before selecting a route.'],
  };
  return [...common, ...(specific[disposition] || specific.undecided)];
}

export function getFuneralSafetyNotice() {
  return 'If there is an unexpected, accidental, violent or unexplained death, do not move remains or interfere with the scene. Follow local police, medical examiner / coroner and hospital instructions before funeral arrangements.';
}

export function getFuneralPrivacyNotice() {
  return 'Do not enter passport numbers, death certificate numbers, medical records, home addresses, bank details or family contact information into this guide. Share required documents only with verified authorities, the Indian Mission / Post and a licensed funeral provider.';
}

export function getFuneralCostNotice() {
  return 'Funeral, cremation, burial, embalming, translation, storage, transport and airline costs vary by country, city, provider and case. Consular offices generally do not pay these expenses; check insurance and any current assistance scheme directly with the Mission.';
}

export function getFuneralAuthorityQuestions() {
  return [
    'Which local authority registers the death and authorises release of the remains?',
    'Is there an ongoing investigation, post-mortem, coroner or police clearance that affects timing?',
    'What documents, translations, attestations and next-of-kin consent are required for the selected option?',
    'Does the Indian Mission / Post require an NOC or other consular document for local burial, local cremation or repatriation?',
    'What are the current airline / carrier requirements for a body or ashes travelling to India?',
    'What are the itemised costs, storage charges and cancellation terms, and what does the insurance policy cover?',
  ];
}

export function buildConsularInquiryDraft(input) {
  if (!getFuneralDestination(input?.destinationId)) return { ok: false, errors: ['Choose the country where the death occurred.'] };
  if (!String(input?.question || '').trim()) return { ok: false, errors: ['Enter a non-sensitive question for the consular office.'] };
  if (String(input.question).length > 500) return { ok: false, errors: ['Keep the question under 500 characters.'] };
  if (/\b\d{10,17}\b|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(input.question)) return { ok: false, errors: ['Remove identity numbers and personal contact details from the draft.'] };
  const destination = getFuneralDestination(input.destinationId);
  return {
    ok: true,
    draft: 'Subject: Request for consular guidance on death abroad\n\nDear Consular Officer,\n\nI am seeking guidance regarding funeral arrangements for an Indian national who died in ' + destination.label + '. The family is considering: ' + (DISPOSITION_OPTIONS.find((item) => item.id === input.disposition)?.label || 'options not yet decided') + '.\n\nQuestion: ' + input.question.trim() + '\n\nPlease share the current official document checklist, local authority process, applicable NOC / consent requirements and relevant next steps.\n\nThank you.',
  };
}
