export const CARA_SOURCE_VERIFIED_AT = '2026-12-28';
export const ADOPTION_PROGRESS_RETENTION_HOURS = 24;

export const ADOPTION_PATHWAYS = Object.freeze([
  {
    id: 'in-country',
    title: 'In-country adoption',
    description: 'For eligible resident Indian prospective adoptive parents pursuing the regulated process through CARINGS and recognised authorities.',
    registrationRoute: 'CARINGS portal',
    authorityRoute: 'CARA, State Adoption Resource Agency, Specialised Adoption Agency and District Child Protection Unit, as applicable.',
    sourceIds: ['cara-home', 'cara-regulations', 'carings-portal', 'cara-faq', 'jj-act'],
    stages: [
      'Read the current eligibility criteria under Section 57 of the Juvenile Justice Act and Regulation 5 of the Adoption Regulations.',
      'Register as a prospective adoptive parent on the official CARINGS portal and upload documents listed in Schedule VI.',
      'Complete the Home Study Report with the authorised agency / social worker and respond to any required clarification.',
      'Follow the official referral and matching process in CARINGS. Do not contact or select a child outside the designated process.',
      'Review the referral through the authorised agency, complete required counselling and accept or reserve only through the official portal.',
      'Complete pre-adoption foster care formalities and the adoption-order process before the competent District Magistrate.',
      'Obtain the official adoption order and follow post-adoption reporting and counselling instructions.',
    ],
  },
  {
    id: 'inter-country',
    title: 'Inter-country adoption',
    description: 'For eligible NRI, OCI or foreign prospective adoptive parents habitually residing abroad, using the receiving-country and Indian central-authority route.',
    registrationRoute: 'Authorised Foreign Adoption Agency, Central Authority or government department in the receiving country, as applicable.',
    authorityRoute: 'CARA as India’s Central Authority, the receiving-country Central Authority / authorised agency, Indian diplomatic mission and Specialised Adoption Agency, as applicable.',
    sourceIds: ['cara-home', 'cara-regulations', 'intercountry-oas-protocol', 'intercountry-relative-protocol', 'cara-faq', 'jj-act'],
    stages: [
      'Confirm the receiving country is a Hague Convention country or identify the applicable non-Hague procedure with its Central Authority.',
      'Contact the authorised foreign adoption agency or receiving-country Central Authority; do not use unrecognised brokers or intermediaries.',
      'Complete the receiving-country home study, eligibility checks and document preparation under the applicable CARA regulations and protocol.',
      'Ensure registration and processing occur through the authorised route and designated CARINGS portal workflow.',
      'Complete the official referral, child information review, acceptance and required permissions through the competent authorities.',
      'Obtain the required CARA No Objection Certificate / Conformity Certificate or applicable support letter, as directed by the current rules.',
      'Complete the adoption order, immigration, passport and receiving-country entry requirements through official authorities.',
      'Complete the prescribed post-adoption follow-up reports in the receiving country and submit them through the authorised channel.',
    ],
  },
  {
    id: 'relative',
    title: 'Relative adoption',
    description: 'A separate regulated route for an eligible relative, with required consent or Child Welfare Committee permission and the prescribed pre-approval process.',
    registrationRoute: 'CARINGS portal and the relative-adoption process specified in the current Adoption Regulations.',
    authorityRoute: 'CARA, District Child Protection Unit, Child Welfare Committee and the competent District Magistrate / authority, as applicable.',
    sourceIds: ['cara-home', 'cara-regulations', 'cara-faq', 'wcd-cara', 'jj-act'],
    stages: [
      'Confirm that the relationship falls within the legal definition of “relative” in the Juvenile Justice Act.',
      'Register through CARINGS and follow the in-country or inter-country relative-adoption route, depending on residence.',
      'Obtain biological-parent consent or Child Welfare Committee permission where required by the regulations.',
      'Obtain the child’s consent where the applicable regulations require it; the responsible authority must explain the process.',
      'Complete the prescribed family background, Home Study Report, declarations and supporting documents through the competent authority.',
      'Obtain the required pre-approval and file the application in the prescribed format with the competent authority.',
      'Complete the adoption order and any applicable post-adoption follow-up requirements.',
    ],
  },
  {
    id: 'step-parent',
    title: 'Step-parent adoption',
    description: 'A separate route for a step-parent adopting the child of their spouse, with prescribed consent and Child Welfare Committee steps.',
    registrationRoute: 'CARINGS portal and the step-parent adoption protocol published by CARA.',
    authorityRoute: 'CARA, Child Welfare Committee, District Child Protection Unit and competent District Magistrate / authority, as applicable.',
    sourceIds: ['cara-home', 'cara-regulations', 'step-parent-protocol', 'cara-faq', 'wcd-cara', 'jj-act'],
    stages: [
      'Confirm that the case meets the legal definition of step-parent adoption and identify all required consent holders.',
      'If custody is under litigation, obtain legal advice and wait for the relevant court matter to conclude before proceeding, as applicable.',
      'Register through CARINGS using the step-parent pathway and follow the current document checklist.',
      'Complete the prescribed consent process before the Child Welfare Committee, including the biological parent, adopting step-parent and any parent with visitation rights where applicable.',
      'Complete the family background report, Home Study Report and pre-approval steps required by the regulations.',
      'File the application in the prescribed format and obtain the adoption order from the competent authority.',
      'Follow the applicable post-adoption reporting, counselling and support instructions.',
    ],
  },
]);

export const OFFICIAL_CARA_SOURCES = Object.freeze([
  {
    id: 'cara-home',
    title: 'Central Adoption Resource Authority (CARA)',
    url: 'https://cara.wcd.gov.in/',
    sourceType: 'official-authority',
    summary: 'Official CARA website, adoption resources, protocols and notices.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'carings-portal',
    title: 'CARINGS — Child Adoption Resource Information and Guidance System',
    url: 'https://carings.wcd.gov.in/',
    sourceType: 'official-portal',
    summary: 'Designated portal for prospective adoptive parent registration and regulated process tracking.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'jj-act',
    title: 'Juvenile Justice (Care and Protection of Children) Act, 2015 — India Code',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/13694/1/jjact_2015.pdf',
    sourceType: 'official-statute',
    summary: 'Official India Code copy of the Juvenile Justice Act; check amendments and current consolidated text before relying on it.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'cara-regulations',
    title: 'Adoption Regulations, 2022 — Official Gazette PDF',
    url: 'https://cara.wcd.gov.in/PDF/adoption_regulations_2022_2709.pdf',
    sourceType: 'official-regulation',
    summary: 'Regulations covering eligibility, registration, referral, relative and step-parent pathways, adoption orders and post-adoption follow-up.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'cara-faq',
    title: 'CARA Frequently Asked Questions',
    url: 'https://cara.wcd.gov.in/PDF/faqs.pdf',
    sourceType: 'official-guidance',
    summary: 'CARA guidance on CARINGS registration, eligibility references and special adoption categories.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'wcd-cara',
    title: 'Ministry of Women and Child Development — CARA information',
    url: 'https://www.wcd.gov.in/public/prospective-adoptive-parents/cara',
    sourceType: 'official-ministry-guidance',
    summary: 'Ministry page linking CARA, CARINGS, regulations, protocols and FAQs.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'intercountry-oas-protocol',
    title: 'CARA inter-country adoption protocol — orphan, abandoned or surrendered children',
    url: 'https://cara.wcd.gov.in/PDF/Procedure%20Inter-Country%20Adoption%20(OAS%20Children)_.pdf',
    sourceType: 'official-protocol',
    summary: 'Protocol for the applicable inter-country pathway; verify current revision with CARA.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'intercountry-relative-protocol',
    title: 'CARA inter-country relative adoption protocol',
    url: 'https://cara.wcd.gov.in/PDF/Procedure%20Inter-Country%20Relative%20Adoption_.pdf',
    sourceType: 'official-protocol',
    summary: 'Protocol for inter-country relative adoption; verify current revision with CARA.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
  {
    id: 'step-parent-protocol',
    title: 'CARA step-parent adoption protocol',
    url: 'https://cara.wcd.gov.in/PDF/Procedure%20Adoption%20by%20Step%20Parent_.pdf',
    sourceType: 'official-protocol',
    summary: 'Protocol for step-parent adoption; verify current revision with CARA.',
    verifiedAt: CARA_SOURCE_VERIFIED_AT,
  },
]);

export const PAP_ELIGIBILITY_REFERENCES = Object.freeze([
  {
    title: 'Juvenile Justice (Care and Protection of Children) Act, 2015, as amended — Section 57',
    url: 'https://www.indiacode.nic.in/bitstream/123456789/13694/1/jjact_2015.pdf',
    note: 'Read the current consolidated law and relevant rules with the competent authority.',
  },
  {
    title: 'Adoption Regulations, 2022 — Regulation 5 and Schedule VI',
    url: 'https://cara.wcd.gov.in/PDF/adoption_regulations_2022_2709.pdf',
    note: 'Eligibility and registration-document requirements depend on the pathway and current amendments.',
  },
]);

export const ADOPTION_DOCUMENT_PREPARATION = Object.freeze([
  'Read the current CARA eligibility provisions and the pathway-specific protocol.',
  'Use the official Schedule VI and the relevant pathway schedule as the authoritative document list.',
  'Prepare identity, residence, relationship or marital-status documents only for submission through the authorised portal or agency.',
  'Ask the recognised agency which documents need attestation, notarisation, translation or validity checks.',
  'Do not email identity documents to an unverified intermediary or upload them to this guide.',
  'Keep copies of official receipts, portal acknowledgements and authority communications in a secure private location.',
]);

export const AGENCY_SAFEGUARDS = Object.freeze([
  'Verify the Specialised Adoption Agency or Authorised Foreign Adoption Agency through CARA / the competent authority’s current official listing.',
  'Use only CARINGS and the officially recognised agency or Central Authority route for the selected pathway.',
  'Do not pay a broker, private individual or intermediary to identify, reserve or deliver a child.',
  'Pay only the fees and charges published in the current official regulations and obtain an official receipt.',
  'Never accept an informal handover, private matching arrangement, child photograph catalogue or direct child selection outside the designated process.',
  'Report suspected trafficking, coercion, illegal payments or child-safety concerns to the competent child-protection authority or law-enforcement agency.',
  'Do not share a child’s photograph, medical report, family background or identity on social media or with unverified parties.',
]);

export const CHILD_PRIVACY_RULES = Object.freeze([
  'This navigator never asks for a child name, date of birth, photograph, health information, case number or child profile.',
  'Do not enter child identifiers, parent identity documents, home addresses or confidential agency reports into the progress notes.',
  'The tool does not match children, display child profiles, estimate waiting times or provide access to CARINGS accounts.',
  'Do not paste or upload a Home Study Report, Child Study Report, Medical Examination Report or court / authority order here.',
  'Use the authorised CARA / CARINGS channel for all personal documents and confidential adoption communications.',
]);

export const POST_ADOPTION_SUPPORT_CHECKLIST = Object.freeze([
  'Confirm the next follow-up report date and responsible agency / District Child Protection Unit before leaving the adoption process.',
  'Keep the official adoption order and updated civil / passport records in a secure private location.',
  'Inform the Home Study Report agency and relevant District Child Protection Unit if the adoptive family relocates, as required.',
  'Use authorised counselling and post-adoption support when adjustment difficulties or other concerns arise.',
  'Protect the child’s privacy in photographs, school records, medical records and public communications.',
  'Ask CARA or the responsible authority about root-search support and the child’s rights when age-appropriate.',
]);

export function getAdoptionPathway(pathwayId) {
  return ADOPTION_PATHWAYS.find((item) => item.id === pathwayId) || null;
}

export function getSourcesForPathway(pathwayId) {
  const pathway = getAdoptionPathway(pathwayId);
  if (!pathway) return [];
  return OFFICIAL_CARA_SOURCES.filter((source) => pathway.sourceIds.includes(source.id));
}

export function getSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.verifiedAt) return { status: 'unknown', label: 'Source verification date unavailable' };
  const verified = Date.parse(source.verifiedAt);
  if (!Number.isFinite(verified) || verified > now + 60000) return { status: 'invalid', label: 'Verification date invalid' };
  if (now - verified > 180 * 86400000) return { status: 'stale', label: 'Recheck current source version' };
  return { status: 'current', label: 'Official source link checked recently' };
}

export function createProgressState(pathwayId, id = 'adoption-progress-' + Date.now()) {
  const pathway = getAdoptionPathway(pathwayId);
  if (!pathway) return { ok: false, error: 'Choose a supported adoption pathway.' };
  return {
    ok: true,
    progress: {
      id,
      pathwayId,
      completedStages: [],
      stageNotes: {},
      createdAt: new Date().toISOString(),
      retention: 'in-memory-only',
    },
  };
}

export function updateProgressStage(progress, stageIndex, completed) {
  const pathway = getAdoptionPathway(progress?.pathwayId);
  if (!pathway || !Number.isInteger(stageIndex) || stageIndex < 0 || stageIndex >= pathway.stages.length) {
    return { ok: false, error: 'The selected process stage is invalid.' };
  }
  const completedStages = new Set(progress.completedStages || []);
  if (completed) completedStages.add(stageIndex);
  else completedStages.delete(stageIndex);
  return { ok: true, progress: { ...progress, completedStages: [...completedStages].sort((a, b) => a - b) } };
}

export function validateProgressNote(note) {
  const text = String(note || '').trim();
  if (text.length > 240) return { ok: false, error: 'Progress notes must be 240 characters or fewer.' };
  const sensitivePatterns = [
    /\b(?:child name|child's name|date of birth|dob|aadhaar|passport number|medical report|health condition)\b/i,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
    /\b\d{10,12}\b/,
  ];
  if (sensitivePatterns.some((pattern) => pattern.test(text))) {
    return { ok: false, error: 'Do not enter child identity, health information or personal identifiers in this local progress note.' };
  }
  return { ok: true, note: text };
}

export function saveProgressNote(progress, stageIndex, note) {
  const validation = validateProgressNote(note);
  if (!validation.ok) return validation;
  const pathway = getAdoptionPathway(progress?.pathwayId);
  if (!pathway || !Number.isInteger(stageIndex) || stageIndex < 0 || stageIndex >= pathway.stages.length) {
    return { ok: false, error: 'The selected process stage is invalid.' };
  }
  return {
    ok: true,
    progress: {
      ...progress,
      stageNotes: { ...(progress.stageNotes || {}), [stageIndex]: validation.note },
    },
  };
}

export function getProgressSummary(progress) {
  const pathway = getAdoptionPathway(progress?.pathwayId);
  if (!pathway) return { completed: 0, total: 0, percent: 0, label: 'No pathway selected' };
  const completed = (progress.completedStages || []).length;
  const total = pathway.stages.length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
    label: completed === total ? 'Preparation checklist completed' : completed + ' of ' + total + ' stages checked',
  };
}

function addMonths(date, months) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetMonth = month + months;
  const firstOfTarget = new Date(Date.UTC(year, targetMonth, 1));
  const lastDay = new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth(), Math.min(day, lastDay)));
}

export function getPostAdoptionFollowUpSchedule(pathwayId, residence, placementDate) {
  const pathway = getAdoptionPathway(pathwayId);
  if (!pathway) return { ok: false, error: 'Choose a supported pathway.' };
  if (!['resident-in-india', 'habitually-abroad'].includes(residence)) {
    return { ok: false, error: 'Choose whether the adoptive parents are resident in India or habitually residing abroad.' };
  }
  if (!placementDate || !/^\d{4}-\d{2}-\d{2}$/.test(placementDate) || !Number.isFinite(Date.parse(placementDate))) {
    return { ok: false, error: 'Enter a valid pre-adoption foster placement date.' };
  }
  const start = new Date(placementDate + 'T00:00:00Z');
  const months = residence === 'habitually-abroad' ? [3, 6, 9, 12, 18, 24] : [3, 9, 15, 21];
  const milestones = months.map((month, index) => {
    const due = addMonths(start, month);
    return {
      sequence: index + 1,
      month,
      dueDate: due.toISOString().slice(0, 10),
      label: residence === 'habitually-abroad'
        ? (month <= 12 ? 'Quarterly follow-up — year one' : 'Six-monthly follow-up — year two')
        : (month === 3 ? 'First follow-up — within three months' : 'Half-yearly follow-up'),
      status: 'planning-reminder-only',
    };
  });
  return {
    ok: true,
    residence,
    pathwayId,
    startDateLabel: residence === 'habitually-abroad' ? 'Date of the child’s arrival in the receiving country' : 'Pre-adoption foster placement date',
    milestones,
    source: 'Adoption Regulations, 2022 — Regulation 14 / 20 / 21 and Schedule XII',
    notice: 'These are planning reminders calculated from the date entered. Confirm the exact report due date, responsible agency and current procedure with CARA / the authorised agency. This tool does not submit follow-up reports.',
  };
}

export function getFollowUpChecklist() {
  return [
    'Confirm the reporting date with the responsible Specialised Adoption Agency, District Child Protection Unit or receiving-country authority.',
    'Ask the authorised social worker which official follow-up format and secure submission route applies.',
    'Raise adjustment or counselling concerns promptly with the authorised agency or District Child Protection Unit.',
    'If relocating, inform the agency that conducted the Home Study Report and the relevant District Child Protection Unit.',
    'Do not upload child photographs, medical details or follow-up reports into this navigator.',
  ];
}

export function getAdoptionEligibilityNotice() {
  return 'This navigator does not determine whether a person or couple is eligible to adopt. Eligibility depends on the current Juvenile Justice Act, Adoption Regulations, pathway, circumstances and competent authority assessment. Use Section 57 and Regulation 5, then confirm with CARA or a recognised agency.';
}

export function getNoMatchingNotice() {
  return 'This guide does not match children, show child profiles, disclose child availability or allow direct selection. All referrals and matching must occur through the official CARINGS process and authorised agencies.';
}

export function getAdoptionPrivacyNotice() {
  return 'Progress is held in page memory only. Do not enter child names, dates of birth, photographs, health details, identity documents, home addresses or confidential case references. No child data is uploaded or stored by this guide.';
}

export function getAntiTraffickingNotice() {
  return 'Adoption is a regulated child-protection process, not a private purchase or brokerage service. Do not pay brokers, accept informal handovers or seek a child outside the CARA / CARINGS and authorised-agency process.';
}
