import { DATA_KINDS } from './schema.js';

export const REFERENCE_DATE = '2026-12-28';

export const FRESHNESS_THRESHOLDS = Object.freeze({
  freshMaxDays: 90,
  agingMaxDays: 180,
});

/**
 * Verified official reference sources ONLY.
 * Every sourceUrl uses an HTTPS host already indexed in this repository.
 * Unverified dates are explicitly set to null rather than guessed.
 */
export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-moefcc-eia-2006',
    title: 'EIA Notification, 2006 (S.O. 1533(E)) — Paragraph 7 & Appendix IV',
    authority: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    tier: 'central',
    geography: 'All India (Central framework)',
    ruleVersion: 'S.O. 1533(E) (base text — verify subsequent amendments)',
    sourceUrl:
      'https://cpc.parivesh.nic.in/writereaddata/ENV/EnvironmentalImpactAssessmentNotification-2006/so1533.pdf',
    lastVerifiedDate: '2026-12-10',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Core statutory framework describing screening, scoping, public consultation, public hearing conduct (Appendix IV), and appraisal. Check subsequent amendments before relying on timelines or exemptions.',
  },
  {
    id: 'src-moefcc-om-2014',
    title: 'MoEFCC Office Memorandum on Conduct of Public Hearings (09 Oct 2014)',
    authority: 'Ministry of Environment, Forest and Climate Change (IA Division)',
    tier: 'central',
    geography: 'All India (Central guidance)',
    ruleVersion: 'OM 168 / 09-10-2014 (check newer OMs)',
    sourceUrl:
      'https://parivesh.nic.in/publicdocument/UPLOAD_OM_NOTIFICATION/IA_DOCS/Manual/168_OM_09_10_2014.pdf',
    lastVerifiedDate: '2026-08-20',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Clarifies procedural role of the State Pollution Control Board (SPCB) or UT Pollution Control Committee (PCC) in conducting public hearings. Marked aging (>90 days) to prompt verification for newer OMs.',
  },
  {
    id: 'src-parivesh-portal',
    title: 'PARIVESH — Environmental, Forest & Wildlife Clearance Portal',
    authority: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    tier: 'central',
    geography: 'All India (Category A & tracked B proposals)',
    ruleVersion: 'PARIVESH 2.0 live portal',
    sourceUrl: 'https://parivesh.nic.in/',
    lastVerifiedDate: '2026-12-11',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Official single-window portal to look up proposals, Terms of Reference (ToR), draft EIA documents, EC letters, and amendments.',
  },
  {
    id: 'src-env-clearance-legacy',
    title: 'Environment Clearance Legacy Archive Portal',
    authority: 'Ministry of Environment, Forest and Climate Change (MoEFCC)',
    tier: 'central',
    geography: 'All India (historical proposals)',
    ruleVersion: 'Legacy EC portal index',
    sourceUrl: 'https://environmentclearance.nic.in/',
    lastVerifiedDate: '2026-05-12',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'outdated',
    summary:
      'Historical archive useful when tracing older proposals or expansion EC conditions. Last verified >180 days ago; check PARIVESH for newer filings.',
  },
  {
    id: 'src-indiacode-epact',
    title: 'India Code — Environment (Protection) Act, 1986',
    authority: 'Legislative Department, Ministry of Law and Justice',
    tier: 'central',
    geography: 'All India (Central statute)',
    ruleVersion: 'Central Act No. 29 of 1986 (as amended)',
    sourceUrl: 'https://indiacode.gov.in/',
    lastVerifiedDate: '2026-12-11',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Official repository of Central Acts including the parent statute under which the EIA Notification 2006 is issued.',
  },
  {
    id: 'src-cpcb-central',
    title: 'Central Pollution Control Board (CPCB) Portal',
    authority: 'Central Pollution Control Board (CPCB)',
    tier: 'central',
    geography: 'All India (national standards & oversight)',
    ruleVersion: 'CPCB live portal',
    sourceUrl: 'https://cpcb.nic.in/',
    lastVerifiedDate: '2026-11-18',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'National ambient air, water, and noise standards helpful for framing factual, benchmark-referenced public hearing questions.',
  },
  {
    id: 'src-mpcb-mh',
    title: 'Maharashtra Pollution Control Board (MPCB) Portal',
    authority: 'Maharashtra Pollution Control Board (MPCB)',
    tier: 'state',
    geography: 'Maharashtra',
    ruleVersion: 'State PCB public hearing portal',
    sourceUrl: 'https://mpcb.gov.in/',
    lastVerifiedDate: '2026-11-28',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'State board responsible for publishing Maharashtra public hearing notices, draft EIA summaries, corrigenda, and hearing minutes.',
  },
  {
    id: 'src-kspcb-ka',
    title: 'Karnataka State Pollution Control Board (KSPCB) Portal',
    authority: 'Karnataka State Pollution Control Board (KSPCB)',
    tier: 'state',
    geography: 'Karnataka',
    ruleVersion: 'State PCB public notice index',
    sourceUrl: 'https://kspcb.karnataka.gov.in/',
    lastVerifiedDate: '2026-08-18',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'State board portal for Karnataka environmental public hearing notices and regional office contacts. Aging verification — confirm current notice board.',
  },
  {
    id: 'src-tnpcb-tn',
    title: 'Tamil Nadu Pollution Control Board (TNPCB) Portal',
    authority: 'Tamil Nadu Pollution Control Board (TNPCB)',
    tier: 'state',
    geography: 'Tamil Nadu',
    ruleVersion: 'State PCB public hearing disclosure',
    sourceUrl: 'https://tnpcb.gov.in/',
    lastVerifiedDate: '2026-04-02',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'outdated',
    summary:
      'State board portal for Tamil Nadu environmental public hearings. Last checked >180 days ago — verify directly on the live portal.',
  },
  {
    id: 'src-gpcb-gj',
    title: 'Gujarat Pollution Control Board (GPCB) Portal',
    authority: 'Gujarat Pollution Control Board (GPCB)',
    tier: 'state',
    geography: 'Gujarat',
    ruleVersion: 'State PCB live portal',
    sourceUrl: 'https://gpcb.gujarat.gov.in/',
    lastVerifiedDate: null,
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'incomplete',
    summary:
      'State board portal for Gujarat public hearing schedules and proceedings. Verification date not yet recorded — confirm live status directly.',
  },
  {
    id: 'src-kspcb-kl',
    title: 'Kerala State Pollution Control Board Portal',
    authority: 'Kerala State Pollution Control Board',
    tier: 'state',
    geography: 'Kerala',
    ruleVersion: 'State PCB live portal',
    sourceUrl: 'https://kspcb.kerala.gov.in/',
    lastVerifiedDate: '2026-10-12',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'State board portal for Kerala environmental public hearing notices and district office listings.',
  },
  {
    id: 'src-dpcc-dl',
    title: 'Delhi Pollution Control Committee (DPCC) Portal',
    authority: 'Delhi Pollution Control Committee (UT PCC)',
    tier: 'state',
    geography: 'NCT of Delhi (UT)',
    ruleVersion: 'UT PCC public hearing portal',
    sourceUrl: 'https://dpcc.delhi.gov.in/',
    lastVerifiedDate: '2026-11-05',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'UT Pollution Control Committee handling public hearings and consent disclosures in NCT of Delhi.',
  },
  {
    id: 'src-panchayat-portal',
    title: 'Ministry of Panchayati Raj Portal',
    authority: 'Ministry of Panchayati Raj (Government of India)',
    tier: 'local_body',
    geography: 'All India (Rural local bodies / Gram Panchayats)',
    ruleVersion: 'Central Panchayati Raj reference',
    sourceUrl: 'https://panchayat.gov.in/',
    lastVerifiedDate: '2026-10-01',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'National reference for Gram Panchayat governance and Gram Sabha participation norms relevant to local notice display and community resolutions.',
  },
  {
    id: 'src-tribal-pesa',
    title: 'Ministry of Tribal Affairs Portal (PESA / Fifth Schedule Context)',
    authority: 'Ministry of Tribal Affairs (Government of India)',
    tier: 'local_body',
    geography: 'Fifth Schedule / PESA States',
    ruleVersion: 'Central Tribal Affairs reference',
    sourceUrl: 'https://tribal.gov.in/',
    lastVerifiedDate: '2026-09-14',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Reference portal for Scheduled Areas and PESA Act protections. Check state-specific PESA rules alongside EIA public consultation.',
  },
  {
    id: 'src-rtionline-central',
    title: 'RTI Online — Central Government Portal',
    authority: 'Department of Personnel and Training (DoPT)',
    tier: 'central',
    geography: 'All India (Central Public Authorities)',
    ruleVersion: 'RTI Act, 2005',
    sourceUrl: 'https://rtionline.gov.in/',
    lastVerifiedDate: '2026-12-01',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Use RTI requests to seek missing draft EIA annexures, public hearing video links, attendance sheets, or signed minutes from Central authorities.',
  },
  {
    id: 'src-rtionline-mh',
    title: 'RTI Online — Maharashtra',
    authority: 'Government of Maharashtra',
    tier: 'state',
    geography: 'Maharashtra (State Public Authorities)',
    ruleVersion: 'RTI Act, 2005 (State portal)',
    sourceUrl: 'https://rtionline.maharashtra.gov.in/',
    lastVerifiedDate: '2026-11-20',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Online RTI portal for requesting missing hearing records from Maharashtra state departments, SEIAA, or MPCB.',
  },
  {
    id: 'src-rtionline-ka',
    title: 'RTI Online — Karnataka',
    authority: 'Government of Karnataka',
    tier: 'state',
    geography: 'Karnataka (State Public Authorities)',
    ruleVersion: 'RTI Act, 2005 (State portal)',
    sourceUrl: 'https://rtionline.karnataka.gov.in/',
    lastVerifiedDate: '2026-10-15',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Online RTI portal for Karnataka state departments, SEIAA, or KSPCB public hearing records.',
  },
  {
    id: 'src-rtionline-tn',
    title: 'RTI Online — Tamil Nadu',
    authority: 'Government of Tamil Nadu',
    tier: 'state',
    geography: 'Tamil Nadu (State Public Authorities)',
    ruleVersion: 'RTI Act, 2005 (State portal)',
    sourceUrl: 'https://rtionline.tn.gov.in/',
    lastVerifiedDate: null,
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'incomplete',
    summary:
      'Online RTI portal for Tamil Nadu state authorities. Verification date pending; verify access directly before filing.',
  },
  {
    id: 'src-rtionline-dl',
    title: 'RTI Online — NCT of Delhi',
    authority: 'Government of NCT of Delhi',
    tier: 'state',
    geography: 'NCT of Delhi (UT Public Authorities)',
    ruleVersion: 'RTI Act, 2005 (UT portal)',
    sourceUrl: 'https://rtionline.delhi.gov.in/',
    lastVerifiedDate: '2026-10-30',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Online RTI portal for Delhi UT authorities including DPCC records.',
  },
  {
    id: 'src-pgportal-central',
    title: 'CPGRAMS — Centralised Public Grievance Redress Portal',
    authority: 'DARPG, Government of India',
    tier: 'central',
    geography: 'All India (Central Ministries & Escalation)',
    ruleVersion: 'CPGRAMS live portal',
    sourceUrl: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-05',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Non-emergency administrative grievance portal for procedural delays (such as non-availability of notices or delayed minutes). Not a tribunal appeal.',
  },
  {
    id: 'src-ngt-portal',
    title: 'National Green Tribunal (NGT) Portal',
    authority: 'National Green Tribunal (Statutory Tribunal)',
    tier: 'central',
    geography: 'All India (Principal & Zonal Benches)',
    ruleVersion: 'NGT Act, 2010',
    sourceUrl: 'https://greentribunal.gov.in/',
    lastVerifiedDate: '2026-12-11',
    dataKind: DATA_KINDS.OFFICIAL_REFERENCE,
    dataQuality: 'complete',
    summary:
      'Official tribunal portal for environmental appeals and applications, including appeals against granted Environmental Clearances. Confirm statutory limitation periods with qualified legal counsel.',
  },
]);

/**
 * State/UT routing profiles with honest coverage.
 * Unlisted states/UTs explicitly fall back to national/district verification without guessing URLs.
 */
export const STATE_PROFILES = Object.freeze([
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    spcbName: 'Maharashtra Pollution Control Board (MPCB)',
    spcbSourceId: 'src-mpcb-mh',
    seiaaLabel: 'SEIAA Maharashtra & SEAC Maharashtra',
    rtiSourceId: 'src-rtionline-mh',
    localLanguages: 'Marathi and English (verify notice)',
    pesaNote: 'Some tribal districts fall under Fifth Schedule / PESA rules — verify Gram Sabha resolution requirements locally.',
    districtChairNote: 'District Collector / District Magistrate (or nominee not below ADM rank) chairs the Public Hearing Panel.',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    spcbName: 'Karnataka State Pollution Control Board (KSPCB)',
    spcbSourceId: 'src-kspcb-ka',
    seiaaLabel: 'SEIAA Karnataka & SEAC Karnataka',
    rtiSourceId: 'src-rtionline-ka',
    localLanguages: 'Kannada and English (verify notice)',
    pesaNote: 'Check local Gram Panchayat or Urban Local Body notice boards alongside district-level deposit offices.',
    districtChairNote: 'Deputy Commissioner / District Magistrate (or nominee not below ADM rank) chairs the Public Hearing Panel.',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    spcbName: 'Tamil Nadu Pollution Control Board (TNPCB)',
    spcbSourceId: 'src-tnpcb-tn',
    seiaaLabel: 'SEIAA Tamil Nadu & SEAC Tamil Nadu',
    rtiSourceId: 'src-rtionline-tn',
    localLanguages: 'Tamil and English (verify notice)',
    pesaNote: 'Verify Tamil executive summary availability at District Collectorate, Panchayat Union, and TNPCB district office.',
    districtChairNote: 'District Collector (or nominee not below ADM rank) chairs the Public Hearing Panel.',
  },
  {
    id: 'gujarat',
    name: 'Gujarat',
    spcbName: 'Gujarat Pollution Control Board (GPCB)',
    spcbSourceId: 'src-gpcb-gj',
    seiaaLabel: 'SEIAA Gujarat & SEAC Gujarat',
    rtiSourceId: 'src-rtionline-central',
    localLanguages: 'Gujarati and English (verify notice)',
    pesaNote: 'Scheduled tribal talukas may have additional Gram Sabha rules — verify with District Collectorate. State RTI portal is not indexed here yet.',
    districtChairNote: 'District Magistrate / Collector (or nominee not below ADM rank) chairs the Public Hearing Panel.',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    spcbName: 'Kerala State Pollution Control Board',
    spcbSourceId: 'src-kspcb-kl',
    seiaaLabel: 'SEIAA Kerala & SEAC Kerala',
    rtiSourceId: 'src-rtionline-central',
    localLanguages: 'Malayalam and English (verify notice)',
    pesaNote: 'Local self-government institutions (Grama Panchayats / Municipalities / Corporations) host local notice displays.',
    districtChairNote: 'District Collector (or nominee not below ADM rank) chairs the Public Hearing Panel.',
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi (UT)',
    spcbName: 'Delhi Pollution Control Committee (DPCC)',
    spcbSourceId: 'src-dpcc-dl',
    seiaaLabel: 'SEIAA Delhi & SEAC Delhi',
    rtiSourceId: 'src-rtionline-dl',
    localLanguages: 'Hindi and English (verify notice)',
    pesaNote: 'As an urban Union Territory, Municipal Corporation / NDMC / DCB wards replace rural Gram Panchayat display offices.',
    districtChairNote: 'District Magistrate (Revenue District) or designated ADM nominee chairs the hearing panel.',
  },
  {
    id: 'unlisted',
    name: 'Other / Unlisted State or UT',
    spcbName: 'Concerned State Pollution Control Board (SPCB) or UT PCC (verify locally)',
    spcbSourceId: null,
    seiaaLabel: 'State/UT SEIAA & SEAC (verify on PARIVESH)',
    rtiSourceId: 'src-rtionline-central',
    localLanguages: 'State/local official language and English',
    pesaNote: 'We do not guess unverified state URLs. Use PARIVESH and your District Collectorate / SPCB regional office to confirm official hearing notices.',
    districtChairNote: 'District Magistrate / District Collector / Deputy Commissioner (or nominee not below ADM rank) normally chairs the Public Hearing Panel under Appendix IV.',
  },
]);

export const PROJECT_CATEGORY_INFO = Object.freeze([
  {
    id: 'cat_a',
    label: 'Category A (Central Appraisal)',
    appraisalLevel: 'Central — MoEFCC & Expert Appraisal Committee (EAC)',
    consultationNote:
      'Public consultation generally applies unless the sector/activity is specifically exempted under EIA Notification 2006 (and amendments). Even for Category A, the SPCB/PCC and District Magistrate normally conduct the local public hearing.',
  },
  {
    id: 'cat_b1',
    label: 'Category B1 (State Appraisal — EIA Required)',
    appraisalLevel: 'State/UT — SEIAA & SEAC',
    consultationNote:
      'Public consultation generally applies unless exempted by current notification amendments. Written comments and hearing minutes go through the SPCB/PCC to SEIAA/SEAC.',
  },
  {
    id: 'cat_b2',
    label: 'Category B2 / Potentially Exempt',
    appraisalLevel: 'State/UT — SEIAA / SEAC (confirm on ToR / proposal record)',
    consultationNote:
      'Many Category B2 proposals do not require a public hearing, though screening decisions, expansions, or judicial orders can change requirements. Never assume an exemption from a summary alone—check the official classification letter.',
  },
  {
    id: 'unknown',
    label: 'Unknown / Not Yet Verified',
    appraisalLevel: 'Verify on PARIVESH or the Official Notice',
    consultationNote:
      'Look for the project category, Terms of Reference (ToR), and authority name on the official notice or PARIVESH before preparing procedural objections.',
  },
]);

export const LOCAL_BODY_INFO = Object.freeze([
  {
    id: 'gram_panchayat',
    label: 'Rural — Gram Panchayat',
    noticeDisplay:
      'Check the Gram Panchayat office notice board, Zilla Parishad / Block office, District Collectorate, and regional SPCB office for the draft EIA & local-language summary.',
    localRole:
      'Gram Panchayat receives notice copies for wide publicity. Gram Sabha discussions can produce collective written submissions or resolutions.',
  },
  {
    id: 'urban_local_body',
    label: 'Urban — Municipality / Corporation',
    noticeDisplay:
      'Check the Municipal Corporation/Council office, ward office, District Collectorate, and SPCB/PCC regional office for public consultation documents.',
    localRole:
      'Residents and resident welfare associations can coordinate factual ward-level comments on air, noise, traffic, water, sewage, and green cover.',
  },
  {
    id: 'scheduled_pesa',
    label: 'Fifth Schedule / PESA Area',
    noticeDisplay:
      'Check Gram Sabha notices, Tribal/Block office, District Collectorate, and SPCB/PCC postings—local language clarity and timing are especially important.',
    localRole:
      'Additional statutory consultation or Gram Sabha consent requirements may apply under state PESA rules and forest-rights protections alongside EIA public hearings. Confirm with qualified legal aid.',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    id: 'stage-1',
    order: 1,
    title: 'Screening & Terms of Reference (ToR)',
    authority: 'EAC (Central Cat A) or SEAC (State Cat B)',
    statusMeaning: 'Project category is screened and study scope (ToR) is issued for EIA baseline measurements.',
    residentAction: 'Find the ToR letter on PARIVESH and note key baseline studies required (air, water, ecology, health, rehabilitation).',
  },
  {
    id: 'stage-2',
    order: 2,
    title: 'Draft EIA & Executive Summary Preparation',
    authority: 'Project Proponent & Accredited Consultant',
    statusMeaning: 'Proponent prepares the Draft EIA, Environmental Management Plan (EMP), and English + local-language executive summaries.',
    residentAction: 'Keep applicant claims and consultant findings distinct from authority decisions. Check whether baseline season and study radius match local conditions.',
  },
  {
    id: 'stage-3',
    order: 3,
    title: 'Public Hearing Notice (Appendix IV)',
    authority: 'SPCB / UT PCC (in consultation with District Magistrate)',
    statusMeaning: 'Notice is published in major national and regional newspapers (plus official portals/offices) inviting public participation and written comments.',
    residentAction: 'Verify hearing date, venue, comment address/email, and whether any corrigendum changes the date or location. Check if minimum notice period appears met.',
  },
  {
    id: 'stage-4',
    order: 4,
    title: 'Public Hearing & Written Comment Submission',
    authority: 'District Magistrate / ADM (Chair) + SPCB/PCC Representative',
    statusMeaning: 'Residents attend the hearing, inspect documents, deliver oral statements, and submit dated written comments.',
    residentAction: 'Keep a stamped acknowledgement or email proof. Consider collective or organization-level submissions if personal safety or retaliation is a concern.',
  },
  {
    id: 'stage-5',
    order: 5,
    title: 'Proceedings, Video & Minutes Finalization',
    authority: 'SPCB / UT PCC Panel',
    statusMeaning: 'Hearing issues, attendance, video recording, and proponent responses are compiled into proceedings/minutes and forwarded to MoEFCC/SEIAA.',
    residentAction: 'Check published minutes against what residents actually raised. Request missing minutes/video via official portal or RTI if delayed.',
  },
  {
    id: 'stage-6',
    order: 6,
    title: 'Appraisal & Environmental Clearance Decision',
    authority: 'EAC/MoEFCC (Cat A) or SEAC/SEIAA (Cat B)',
    statusMeaning: 'Final EIA + hearing minutes are appraised, resulting in grant (often with conditions), deferral, or rejection of EC.',
    residentAction: 'Review specific EC conditions tied to community concerns. Statutory appeals against EC orders go to the NGT within applicable time limits.',
  },
]);

export const DOCUMENT_CHECKLIST = Object.freeze([
  {
    id: 'doc-notice-copies',
    tracks: ['notice_verification', 'written_comment', 'oral_statement', 'corrigendum_postponement'],
    label: 'Public hearing notice (newspaper cutting + official portal PDF)',
    why: 'Confirms hearing date, venue, presiding authority, comment deadline, and mailing/email address.',
  },
  {
    id: 'doc-corrigenda',
    tracks: ['notice_verification', 'corrigendum_postponement', 'minutes_followup'],
    label: 'Corrigenda, addenda, or postponement notices (every version)',
    why: 'Later notices can move dates, venues, or comment procedures. Keep dates side by side.',
  },
  {
    id: 'doc-exec-summary',
    tracks: ['notice_verification', 'written_comment', 'oral_statement'],
    label: 'Executive Summary (English AND local-language copy)',
    why: 'Appendix IV contemplates local-language access so affected residents can review impacts meaningfully.',
  },
  {
    id: 'doc-draft-eia-emp',
    tracks: ['written_comment', 'oral_statement'],
    label: 'Draft EIA report & Environmental Management Plan (relevant chapters/pages)',
    why: 'Cite exact chapter, page, table, or annexure numbers instead of vague claims.',
  },
  {
    id: 'doc-tor-letter',
    tracks: ['notice_verification', 'written_comment'],
    label: 'Terms of Reference (ToR) letter from PARIVESH',
    why: 'Shows what baseline studies and site assessments the consultant was instructed to include.',
  },
  {
    id: 'doc-local-evidence',
    tracks: ['written_comment', 'oral_statement'],
    label: 'Redacted public-interest evidence list (water sources, schools, health data, maps)',
    why: 'Keep private phone numbers, personal IDs, and sensitive household coordinates out of public filings.',
  },
  {
    id: 'doc-written-copy-ack',
    tracks: ['written_comment', 'oral_statement', 'minutes_followup'],
    label: 'Signed written comment copy + submission acknowledgement / receipt',
    why: 'Dated proof helps verify whether raised issues reached the appraisal authority and hearing minutes.',
  },
  {
    id: 'doc-minutes-video',
    tracks: ['minutes_followup', 'corrigendum_postponement'],
    label: 'Published hearing minutes / proceedings & video availability check',
    why: 'Compare recorded statements against your submitted written comments for omissions or errors.',
  },
]);

export const ESCALATION_LADDER = Object.freeze([
  {
    id: 'esc-spcb',
    step: '1. SPCB / UT PCC Member Secretary',
    when: 'Missing local-language summary, unreadable scanned notice, wrong comment email, or missing corrigendum notice.',
    how: 'Submit a factual written notice with the proposal/notice date asking for the official document or corrected communication.',
    sourceId: null,
  },
  {
    id: 'esc-dm',
    step: '2. District Magistrate / Collector (Panel Chair)',
    when: 'Venue accessibility barriers, safety concerns during the hearing, or disputed local notice display.',
    how: 'Address a concise representation to the Collectorate office chairing the Appendix IV panel, ideally via a community group if retaliation risk exists.',
    sourceId: null,
  },
  {
    id: 'esc-rti',
    step: '3. Right to Information (RTI Act, 2005)',
    when: 'Hearing minutes, video links, attendance logs, or EIA annexures are missing or not publicly posted.',
    how: 'File an RTI request with the concerned Public Information Officer (Central or State portal). Avoid putting third-party personal data in public drafts.',
    sourceId: 'src-rtionline-central',
  },
  {
    id: 'esc-cpgrams',
    step: '4. Administrative Grievance (CPGRAMS)',
    when: 'Persistent procedural delay or non-response from a Central Ministry/body.',
    how: 'Log a factual procedural grievance (not an appeal against an EC order). Keep a personal backup copy.',
    sourceId: 'src-pgportal-central',
  },
  {
    id: 'esc-ngt',
    step: '5. National Green Tribunal (Statutory Appeal / Application)',
    when: 'Challenging a granted Environmental Clearance order or serious statutory non-compliance.',
    how: 'Consult qualified legal aid / environmental counsel promptly — statutory limitation periods apply under the NGT Act, 2010.',
    sourceId: 'src-ngt-portal',
  },
]);

/**
 * STRICTLY SEPARATED illustrative demo records to demonstrate transparent handling of
 * incomplete, conflicting, unavailable, outdated, and superseded hearing notices.
 * Zero real project names, personal details, or fabricated government rulings.
 */
export const ILLUSTRATIVE_EDGE_CASES = Object.freeze([
  {
    id: 'demo-incomplete-notice',
    dataKind: DATA_KINDS.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    dataQuality: 'incomplete',
    title: 'Demo: Notice Missing Local-Language Executive Summary',
    geography: 'Illustrative rural district (fictional)',
    authority: 'Fictional SPCB Regional Office',
    ruleVersion: 'Illustrative Appendix IV check',
    summary:
      'Portal lists only a 2-page English newspaper notice; local-language executive summary and annexure links are blank.',
    recommendedAction:
      'Civic Help Setu shows these items as "Unknown / Missing" and never invents a summary. Request the official local-language copy from SPCB/Collectorate or via RTI.',
  },
  {
    id: 'demo-conflicting-dates',
    dataKind: DATA_KINDS.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    dataQuality: 'conflicting',
    title: 'Demo: Conflicting Hearing Dates Across Newspaper vs. Portal',
    geography: 'Illustrative coastal/industrial taluka (fictional)',
    authority: 'Fictional SPCB & District Office',
    ruleVersion: 'Illustrative version conflict',
    summary:
      'Newspaper notice shows 14 May, while an undated PDF on the portal mentions 21 May without labeling itself as a corrigendum.',
    recommendedAction:
      'Do not assume which date governs. Verify directly with the District Magistrate / SPCB regional office and keep dated screenshots of both notices.',
  },
  {
    id: 'demo-unavailable-pdf',
    dataKind: DATA_KINDS.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    dataQuality: 'unavailable',
    title: 'Demo: Broken Draft EIA PDF Link (HTTP 404 / Timeout)',
    geography: 'Illustrative urban fringe ward (fictional)',
    authority: 'Fictional UT PCC',
    ruleVersion: 'Illustrative archive availability check',
    summary:
      'Portal hyperlink to Volume II annexures fails to load when residents try to download baseline water-quality data.',
    recommendedAction:
      'Display link as unavailable rather than empty. Inspect physical deposit copy at the Collectorate/local body office and log a correction report.',
  },
  {
    id: 'demo-outdated-source',
    dataKind: DATA_KINDS.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    dataQuality: 'outdated',
    title: 'Demo: Stale Verification (>180 Days Since Last Check)',
    geography: 'Illustrative state profile (fictional)',
    authority: 'Fictional State Authority',
    ruleVersion: 'Illustrative 2024 charter reference',
    summary:
      'Contact email and office address were last checked over 8 months ago; portal redesign may have changed submission channels.',
    recommendedAction:
      'Flag as Stale (>180 days). Confirm live email/postal address directly on the official authority portal before sending written comments.',
  },
  {
    id: 'demo-superseded-corrigendum',
    dataKind: DATA_KINDS.ILLUSTRATIVE_DEMO,
    isIllustrativeDemo: true,
    dataQuality: 'superseded',
    title: 'Demo: Original Notice Superseded by Venue-Change Corrigendum',
    geography: 'Illustrative mining block (fictional)',
    authority: 'Fictional SPCB Panel',
    ruleVersion: 'Illustrative Corrigendum No. 1',
    summary:
      'Original notice remains archived on the web alongside a newer corrigendum moving the hearing venue to the district community hall.',
    recommendedAction:
      'Preserve both documents in chronological order rather than deleting the original. Mark the earlier notice as superseded by the newer official corrigendum.',
  },
]);

export const COMMENT_TOPIC_LABELS = Object.freeze({
  water: 'Water / Groundwater / Drainage',
  air: 'Air Quality / Dust / Emissions',
  noise_vibration: 'Noise / Blasting / Vibration',
  biodiversity_forest: 'Biodiversity / Forests / Trees',
  land_livelihood: 'Land / Farming / Livelihoods',
  health_safety: 'Public Health / Schools / Safety',
  waste_traffic: 'Waste / Haul Roads / Traffic',
  notice_procedure: 'Notice Access / Language / Procedure',
});

export const CORRECTION_ISSUE_LABELS = Object.freeze({
  broken_link: 'Broken or unavailable official link',
  outdated_rule: 'Outdated rule, OM, or amendment',
  wrong_authority: 'Wrong authority or jurisdiction tier',
  conflicting_info: 'Conflicting dates or instructions',
  missing_document: 'Missing notice/checklist item',
  accessibility_issue: 'Accessibility or language barrier',
});
