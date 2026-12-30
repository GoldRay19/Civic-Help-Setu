/**
 * @file catalog.js
 * @description Verified authoritative government source metadata, jurisdiction
 * profiles, preset preparation records, and starter hearing questions for the
 * Government Office Public Grievance Hearing Preparation Checklist (#7897).
 *
 * Source URLs and verification dates align with the repository's existing
 * grievance redressal catalogs. Unknown statutory dates and unavailable local
 * details are left explicitly null/unavailable instead of being invented.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7897,
  slug: 'public-grievance-hearing-prep-checklist',
  title: 'Public Grievance Hearing Preparation Checklist',
  catalogLastReviewed: '2026-12-30',
  staleThresholdDays: 90,
  disclaimerShort:
    'Preparation aid only. This tool does not connect to government portals, file complaints, book hearings, or guarantee any decision or outcome.',
  disclaimerFull:
    'This checklist helps residents organize facts, reference numbers, records, and questions before attending a public grievance hearing. It does not guarantee officer attendance, a specific order, relief, refund, compensation, or turnaround time. Confirm hearing dates, office locations, required documents, and current appeal timelines directly with the concerned authority.',
});

export const PLAIN_LANGUAGE_STEPS = Object.freeze([
  {
    step: 1,
    title: 'Confirm the office and hearing details',
    detail:
      'Pick your jurisdiction to review official links and last-verified dates. Check your notice or acknowledgement slip for the exact date, time, room or video link, and office.',
  },
  {
    step: 2,
    title: 'Put key events in date order',
    detail:
      'Write short, factual entries showing when you first asked for the service, when you complained, and what reply or silence followed. Stick to dates and facts you can show.',
  },
  {
    step: 3,
    title: 'Note reference numbers safely',
    detail:
      'Record grievance ID hints, diary or inward numbers, and notice numbers so you can quote them quickly. Do not enter Aadhaar, PAN, bank details, passwords, or OTPs.',
  },
  {
    step: 4,
    title: 'Check supporting records to carry',
    detail:
      'Tick which acknowledgements, notices, or written replies you already have and which are still missing. Carry copies rather than handing over your only original unless asked.',
  },
  {
    step: 5,
    title: 'Prepare clear questions and print your brief',
    detail:
      'Choose plain questions about jurisdiction, status, next written step, and how to receive the record of the hearing. Print or download your copy before you go.',
  },
]);

export const HEARING_FORMATS = Object.freeze([
  { id: 'in_person', label: 'In-person office hearing / grievance day' },
  { id: 'video_call', label: 'Online / video-conference hearing' },
  { id: 'telephone', label: 'Phone / helpline follow-up call' },
  { id: 'unknown', label: 'Not confirmed yet' },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'central-cpgrams',
    jurisdictionIds: ['central'],
    authorityName: 'CPGRAMS — DARPG, Government of India',
    title: 'Centralized Public Grievance Redress and Monitoring System',
    url: 'https://pgportal.gov.in/',
    faqUrl: 'https://www.pgportal.gov.in/Home/Faq',
    ruleReference: 'F.No. S-15/21/2021-(PG)-DARPG (e-7085) — 23 Aug 2024 OM',
    publicationDate: '2024-08-23',
    lastVerifiedDate: '2026-12-30',
    status: 'conflicting',
    scopeNote: 'Central ministries, departments, and linked channels.',
    timelineNote:
      '2024 DARPG OM specifies a 21-day maximum redressal norm (3 days urgent) and 30 days to appeal after a "Poor" feedback rating. Confirm deadlines shown on your own portal receipt.',
    caveat:
      'Active transition: some ministry FAQ pages and older notices still display 30, 45, or 60 days instead of the 23 Aug 2024 21-day norm.',
  },
  {
    id: 'central-cpgrams-legacy',
    jurisdictionIds: ['central'],
    authorityName: 'DARPG (Superseded Pre-2024 Reference)',
    title: 'Legacy 30 / 45 / 60-day CPGRAMS timelines (outdated)',
    url: 'https://darpg.gov.in/',
    faqUrl: null,
    ruleReference: 'Pre-August 2024 CPGRAMS circulars (superseded)',
    publicationDate: null,
    lastVerifiedDate: '2026-06-15',
    status: 'outdated',
    scopeNote: 'Historical reference only — older PDFs and notices may still cite this.',
    timelineNote: 'Superseded by the 23 Aug 2024 OM. Do not rely on 30/45/60-day estimates as current.',
    caveat:
      'Outdated guidance retained transparently because older printed notices still cite it. Recheck the current DARPG portal before quoting a deadline.',
  },
  {
    id: 'state-bihar-lokshikayat',
    jurisdictionIds: ['bihar'],
    authorityName: 'General Administration Department, Government of Bihar',
    title: 'Bihar Lokshikayat (Right to Public Grievance Redressal Act, 2015)',
    url: 'https://lokshikayat.bihar.gov.in/',
    faqUrl: null,
    ruleReference: 'Bihar Right to Public Grievance Redressal Act, 2015',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'Bihar state and district public grievance redressal hearings.',
    timelineNote:
      'Portal references a 60-working-day statutory redressal period, 30 days for First Appeal (+15 days condonable), and 30 days for Second Appeal. Working days exclude public holidays.',
    caveat:
      'Confirm your exact hearing date, time, and officer designation on your official acknowledgement slip.',
  },
  {
    id: 'state-up-jansunwai',
    jurisdictionIds: ['up'],
    authorityName: 'Chief Minister Office / Government of Uttar Pradesh',
    title: 'UP Jansunwai — Samadhan (IGRS) & CM Helpline 1076',
    url: 'https://jansunwai.up.nic.in/',
    faqUrl: null,
    ruleReference: 'UP IGRS / Samadhan Portal (separate from UP Janhit Guarantee Act schedule)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'Uttar Pradesh administrative grievance tracking and Jan Sunwai.',
    timelineNote:
      'Administrative tracking targets vary by grievance category; notified services follow the UP Janhit Guarantee Act schedule. Helpline: 1076.',
    caveat:
      'A portal "disposed" remark is not the same as a statutory order under the Janhit Guarantee Act. Ask for the written basis if unresolved.',
  },
  {
    id: 'state-mh-aaple-sarkar',
    jurisdictionIds: ['maharashtra'],
    authorityName: 'Government of Maharashtra / RTS Commission',
    title: 'Aaple Sarkar Grievance Redressal Portal (RTS Act, 2015)',
    url: 'https://grievances.maharashtra.gov.in/',
    faqUrl: null,
    ruleReference: 'Maharashtra Right to Public Services Act, 2015',
    publicationDate: '2015-08-21',
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'Maharashtra state grievances and notified public service appeals.',
    timelineNote:
      'General grievance targets (often 21 working days) differ from department-specific statutory RTS timelines. Helpline: 1800-120-8040.',
    caveat:
      'Confirm whether your case is a general grievance or a notified RTS service appeal before citing an appeal deadline.',
  },
  {
    id: 'state-rj-sampark',
    jurisdictionIds: ['rajasthan'],
    authorityName: 'DoIT&C, Government of Rajasthan',
    title: 'Rajasthan Sampark Integrated Grievance Portal & Helpline 181',
    url: 'https://sampark.rajasthan.gov.in/',
    faqUrl: null,
    ruleReference: 'Rajasthan Sampark L1–L4 workflow (verify RGDPS Act SLA separately)',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'Rajasthan multi-level grievance tracking.',
    timelineNote:
      'Uses L1–L4 escalation levels. Helpline: 181. Confirm whether your service also carries separate RGDPS Act rights.',
    caveat: 'Exact statutory timelines depend on the specific notified service.',
  },
  {
    id: 'state-tn-cmhelpline',
    jurisdictionIds: ['tamil_nadu'],
    authorityName: 'TNeGA / Chief Minister Special Cell, Tamil Nadu',
    title: 'Mudhalvarin Mugavari (Tamil Nadu CM Helpline)',
    url: 'https://cmhelpline.tn.gov.in/',
    faqUrl: null,
    ruleReference: 'Mudhalvarin Mugavari Portal Guidelines',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'partial',
    scopeNote: 'Tamil Nadu petition tracking and district grievance day reviews.',
    timelineNote: 'Helpline: 1100. Response periods vary by line department and District Grievance Day notices.',
    caveat:
      'Department-specific statutory SLA PDF dates are not individually pinned in this catalog. Confirm directly with the assigned office.',
  },
  {
    id: 'state-dl-pgms',
    jurisdictionIds: ['delhi'],
    authorityName: 'Public Grievances Commission (PGC) / GNCTD',
    title: 'Delhi PGMS (Public Grievance Monitoring System)',
    url: 'https://pgms.delhi.gov.in/',
    faqUrl: null,
    ruleReference: 'GNCTD PGC / PGMS Portal',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'conflicting',
    scopeNote: 'Delhi (NCT) departments under GNCTD.',
    timelineNote: 'Verify the exact responsible agency before attending.',
    caveat:
      'Split-jurisdiction warning: in Delhi NCT, matters involving DDA or Delhi Police generally fall under central/MHA channels (such as CPGRAMS) rather than GNCTD-only offices.',
  },
  {
    id: 'state-ka-sakala',
    jurisdictionIds: ['karnataka'],
    authorityName: 'Sakala Mission, Government of Karnataka',
    title: 'Karnataka Sakala Services (Guarantee of Services Act, 2011)',
    url: 'https://sakala.kar.nic.in/',
    faqUrl: null,
    ruleReference: 'Karnataka Guarantee of Services to Citizens Act, 2011',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'partial',
    scopeNote: 'Karnataka notified citizen services and appeals.',
    timelineNote:
      'Service-specific SLA per notification; portal cites 30 days for First Appeal and 60 days for Second Appeal.',
    caveat:
      'Exact dates of any 2026 Sakala amendment notifications are not pinned here; verify the current notified schedule on the official portal.',
  },
  {
    id: 'cross-rti-online',
    jurisdictionIds: ['all'],
    authorityName: 'DoPT, Government of India',
    title: 'RTI Online (Central Public Authorities — separate record-access track)',
    url: 'https://rtionline.gov.in/',
    faqUrl: null,
    ruleReference: 'Right to Information Act, 2005 (Act No. 22 of 2005)',
    publicationDate: '2005-06-21',
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'Separate statutory track for requesting copies of existing central records.',
    timelineNote:
      'For central public authorities only; state offices require state RTI channels. RTI requests records and does not replace a grievance hearing.',
    caveat: 'Do not assume central RTI Online handles state or municipal offices.',
  },
  {
    id: 'cross-nalsa',
    jurisdictionIds: ['all'],
    authorityName: 'National Legal Services Authority (NALSA)',
    title: 'NALSA — Eligibility-based Free Legal Aid & Lok Adalat Directory',
    url: 'https://nalsa.gov.in/',
    faqUrl: null,
    ruleReference: 'Legal Services Authorities Act, 1987',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'National, State, and District Legal Services Authorities. Helpline: 15100.',
    timelineNote: 'Free legal assistance depends on statutory eligibility criteria.',
    caveat: 'This tool does not determine legal-aid eligibility or provide legal advice.',
  },
  {
    id: 'cross-india-gov',
    jurisdictionIds: ['all'],
    authorityName: 'National Informatics Centre (NIC), MeitY, GoI',
    title: 'National Portal of India — Official Directory',
    url: 'https://www.india.gov.in/',
    faqUrl: null,
    ruleReference: 'Official directory of Central, State, and District portals',
    publicationDate: null,
    lastVerifiedDate: '2026-12-30',
    status: 'verified',
    scopeNote: 'Use to locate current official .gov.in / .nic.in links if a local page moves or is unavailable.',
    timelineNote: null,
    caveat: null,
  },
]);

export const JURISDICTION_PROFILES = Object.freeze([
  {
    id: 'central',
    label: 'India · Central Ministries / Departments (CPGRAMS)',
    tier: 'Central',
    hasVerifiedPrimarySource: true,
    officeHint: 'Check the ministry/department grievance cell or nodal appellate officer named on your receipt.',
  },
  {
    id: 'bihar',
    label: 'Bihar · Lokshikayat (State / District)',
    tier: 'State / District',
    hasVerifiedPrimarySource: true,
    officeHint: 'Confirm the Sub-Divisional or District Public Grievance Redressal Officer (PGRO) room on your acknowledgement slip.',
  },
  {
    id: 'up',
    label: 'Uttar Pradesh · Jansunwai / IGRS',
    tier: 'State / District',
    hasVerifiedPrimarySource: true,
    officeHint: 'Confirm district Jan Sunwai days or assigned department officer on the Jansunwai portal.',
  },
  {
    id: 'maharashtra',
    label: 'Maharashtra · Aaple Sarkar / RTS',
    tier: 'State / District',
    hasVerifiedPrimarySource: true,
    officeHint: 'Verify whether your hearing is with the grievance officer, First Appellate Authority, or Second Appellate Authority.',
  },
  {
    id: 'rajasthan',
    label: 'Rajasthan · Rajasthan Sampark',
    tier: 'State / District',
    hasVerifiedPrimarySource: true,
    officeHint: 'Confirm the current escalation level (L1–L4) and designated hearing officer on your ticket.',
  },
  {
    id: 'tamil_nadu',
    label: 'Tamil Nadu · Mudhalvarin Mugavari (CM Helpline)',
    tier: 'State / District',
    hasVerifiedPrimarySource: true,
    officeHint: 'Confirm District Grievance Day timings and assigned line department directly with the Collectorate or helpline 1100.',
  },
  {
    id: 'delhi',
    label: 'Delhi (NCT) · PGMS / PGC (split jurisdiction)',
    tier: 'UT / Multi-agency',
    hasVerifiedPrimarySource: true,
    officeHint: 'Confirm whether your matter belongs to GNCTD, MCD, DDA, or Delhi Police before attending.',
  },
  {
    id: 'karnataka',
    label: 'Karnataka · Sakala Services',
    tier: 'State / District',
    hasVerifiedPrimarySource: true,
    officeHint: 'Check the Competent Officer or Appellate Authority named on your Sakala acknowledgement.',
  },
  {
    id: 'other_unavailable',
    label: 'Other State, UT, or Local Body (no verified catalog entry)',
    tier: 'Unverified / Local',
    hasVerifiedPrimarySource: false,
    officeHint:
      'No verified state- or office-specific source is listed in this catalog yet. Verify the authority URL, hearing schedule, and appeal rules on your official notice or india.gov.in.',
  },
]);

export const PRESET_RECORDS = Object.freeze([
  {
    id: 'rec_acknowledgement',
    category: 'Filing proof',
    label: 'Original application or grievance acknowledgement receipt (showing date and reference number)',
    copyNote: 'Carry a printed copy; keep your original safely',
    checked: false,
  },
  {
    id: 'rec_hearing_notice',
    category: 'Hearing notice',
    label: 'Hearing notice, SMS printout, or email showing date, time, office, or video link',
    copyNote: 'Check venue/link 24 hours earlier with the office',
    checked: false,
  },
  {
    id: 'rec_prior_replies',
    category: 'Correspondence',
    label: 'Copies of prior written replies, Action Taken Reports (ATRs), or closure messages',
    copyNote: 'Arrange oldest to newest',
    checked: false,
  },
  {
    id: 'rec_escalation_proof',
    category: 'Escalation history',
    label: 'Reminders, follow-up letters, speed-post receipts, or inward/diary stamps',
    copyNote: 'Shows attempts to resolve before the hearing',
    checked: false,
  },
  {
    id: 'rec_supporting_evidence',
    category: 'Issue facts',
    label: 'Supporting records relevant to the complaint (bills, inspection notes, orders, or redacted photos)',
    copyNote: 'Cover unrelated sensitive details where not needed',
    checked: false,
  },
  {
    id: 'rec_written_summary',
    category: 'Hearing aid',
    label: 'One-page printed chronology and list of questions (this checklist)',
    copyNote: 'Bring an extra copy to hand in if helpful',
    checked: false,
  },
  {
    id: 'rec_accessibility_note',
    category: 'Access needs',
    label: 'Accessibility, interpreter, or seating/assistance note (if needed)',
    copyNote: 'Optional — confirm arrangements with the office in advance',
    checked: false,
  },
]);

export const PRESET_QUESTIONS = Object.freeze([
  {
    id: 'q_jurisdiction',
    category: 'Jurisdiction & ownership',
    text: 'Is this the right office and officer to handle this grievance? If not, which office receives the transfer and when?',
    priority: 'high',
    asked: false,
    answerNote: '',
  },
  {
    id: 'q_record_status',
    category: 'Record & current status',
    text: 'Which grievance or file number is currently recorded for this hearing, and what specific step was last taken?',
    priority: 'high',
    asked: false,
    answerNote: '',
  },
  {
    id: 'q_missing_info',
    category: 'Records needed',
    text: 'Is any specific document, form, or clarification missing? Where and in what format should it be submitted, with a receipt?',
    priority: 'high',
    asked: false,
    answerNote: '',
  },
  {
    id: 'q_written_next_step',
    category: 'Next written step',
    text: 'What is the next concrete step, who is responsible for it, and what is the expected date to check back (not a guaranteed outcome)?',
    priority: 'high',
    asked: false,
    answerNote: '',
  },
  {
    id: 'q_hearing_record',
    category: 'Minutes & order copy',
    text: 'How and when can I obtain a copy of today’s hearing minutes, attendance note, or written order?',
    priority: 'normal',
    asked: false,
    answerNote: '',
  },
  {
    id: 'q_appeal_channel',
    category: 'If unresolved',
    text: 'If the grievance remains unresolved or I disagree with the closure note, which official appeal or review channel applies and within how many days?',
    priority: 'normal',
    asked: false,
    answerNote: '',
  },
]);
