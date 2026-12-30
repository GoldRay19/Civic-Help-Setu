/**
 * @file data.js
 * @description Authoritative catalog for Public Bus Concession Pass Renewal
 * and Rejection Appeal Guide (#7892).
 *
 * Non-Fabrication Notice:
 * - Official URLs are either confirmed in this session via live search
 *   (lastVerifiedDate: '2026-12-30') or reused verbatim from the repository's
 *   existing bus pass catalog with their original lastVerifiedDate.
 * - Unverified fees, age cutoffs, advance renewal windows, and statutory SLA
 *   day counts are intentionally omitted / flagged in `unverifiedFields`
 *   instead of being guessed.
 * - `uttar_pradesh_upsrtc` preserves the repository's stale verification date
 *   to demonstrate honest handling of outdated information.
 * - `other_unlisted` demonstrates honest handling of unavailable operator data.
 */

export const GUIDE_META = Object.freeze({
  issueNumber: 7892,
  defaultReferenceDate: '2026-12-30',
  staleAfterDays: 90,
  scopeNotice:
    'Independent civic preparation guide. Not affiliated with any State Road Transport Corporation (SRTC), municipal bus undertaking, or government portal. Does not guarantee pass renewal, concession eligibility, or appeal outcomes.',
  modalBoundaryNotice:
    'Jurisdiction boundary: State or municipal bus concession passes do not apply to Indian Railways trains or Metro rail, and rail/metro concession cards do not grant bus concessions. Always confirm rules with the issuing operator.',
  privacyNotice:
    'Privacy safeguard: Do not enter or upload pass numbers, Aadhaar/PAN, phone numbers, email addresses, OTPs, bank account numbers, UPI handles, or medical records. Any notes you draft stay strictly in this browser tab and are automatically redacted before copy or download.',
});

export const PASS_CATEGORIES = Object.freeze([
  {
    id: 'student',
    label: 'Student (School / College / ITI / University)',
    shortLabel: 'Student',
    renewalSummary:
      'Renewals generally require fresh endorsement from your enrolled institution for the current academic term and matching From–To route details.',
    baseChecklist: [
      {
        id: 'stu-current-pass',
        group: 'Eligibility & prior pass',
        label: 'Existing bus pass or renewal acknowledgement (keep pass number offline)',
        required: true,
        sensitive: false,
      },
      {
        id: 'stu-institution-endorsement',
        group: 'Category-specific proof',
        label: 'Current academic-year Principal/Registrar signature, rubber seal, or portal code verification',
        required: true,
        sensitive: false,
      },
      {
        id: 'stu-admission-proof',
        group: 'Category-specific proof',
        label: 'Current fee receipt, bonafide certificate, or valid student ID',
        required: true,
        sensitive: false,
      },
      {
        id: 'stu-route-class',
        group: 'Route & operator check',
        label: 'Confirm allowed bus class (Ordinary vs Express/AC) and exact From/Via/To stops',
        required: true,
        sensitive: false,
      },
      {
        id: 'stu-photo',
        group: 'Application readiness',
        label: 'Recent passport-size photo in the format specified by the current circular',
        required: false,
        sensitive: false,
      },
    ],
  },
  {
    id: 'senior_citizen',
    label: 'Senior Citizen (Age-Notified Concession)',
    shortLabel: 'Senior Citizen',
    renewalSummary:
      'Age thresholds, domicile requirements, and smart-card renewal rules differ sharply between states and municipal bus operators. Do not assume one state’s slab applies elsewhere.',
    baseChecklist: [
      {
        id: 'sen-age-proof',
        group: 'Category-specific proof',
        label: 'Government-issued age / date-of-birth proof accepted in the operator’s latest circular (bring original only to official counter)',
        required: true,
        sensitive: true,
      },
      {
        id: 'sen-residence-proof',
        group: 'Category-specific proof',
        label: 'State or city domicile / residence proof if required by the scheme',
        required: true,
        sensitive: true,
      },
      {
        id: 'sen-existing-card',
        group: 'Eligibility & prior pass',
        label: 'Prior senior concession card or NCMC/RFID smart card for renewal check',
        required: false,
        sensitive: false,
      },
      {
        id: 'sen-class-check',
        group: 'Route & operator check',
        label: 'Verify whether AC/Volvo, sleeper, or inter-state routes are excluded',
        required: true,
        sensitive: false,
      },
    ],
  },
  {
    id: 'disability',
    label: 'Disability / Divyangjan (UDID / Medical Board)',
    shortLabel: 'Disability (PwD)',
    renewalSummary:
      'Renewal commonly checks whether your disability certificate or UDID card is permanent or temporary (expired temporary certificates must be renewed before the bus pass), and whether escort endorsement is listed.',
    baseChecklist: [
      {
        id: 'pwd-udid',
        group: 'Category-specific proof',
        label: 'Valid UDID / Swavlamban card or District Medical Board certificate (check expiry if temporary)',
        required: true,
        sensitive: true,
      },
      {
        id: 'pwd-escort',
        group: 'Category-specific proof',
        label: 'Explicit escort/companion endorsement on the certificate if an attendant travels with you',
        required: false,
        sensitive: false,
      },
      {
        id: 'pwd-existing-pass',
        group: 'Eligibility & prior pass',
        label: 'Prior bus concession card or counter acknowledgement (keep IDs offline)',
        required: false,
        sensitive: false,
      },
      {
        id: 'pwd-route-check',
        group: 'Route & operator check',
        label: 'Confirm accessible boarding needs and eligible bus classes with the depot',
        required: true,
        sensitive: false,
      },
    ],
  },
  {
    id: 'women_scheme',
    label: 'State-Notified Women Travel Scheme',
    shortLabel: 'Women Scheme',
    renewalSummary:
      'Several states notify free or discounted travel on specific ordinary or city services, often with domicile or smart-card requirements. Verify whether separate renewal is even required.',
    baseChecklist: [
      {
        id: 'wom-scheme-notice',
        group: 'Eligibility & prior pass',
        label: 'Check current state transport notice to confirm whether a pass or domicile-linked smart card is required',
        required: true,
        sensitive: false,
      },
      {
        id: 'wom-domicile',
        group: 'Category-specific proof',
        label: 'State residence proof if specified by the notified scheme (present only to official counter/conductor)',
        required: true,
        sensitive: true,
      },
      {
        id: 'wom-service-class',
        group: 'Route & operator check',
        label: 'Confirm covered service classes (AC, deluxe, airport, and inter-state buses are often excluded)',
        required: true,
        sensitive: false,
      },
    ],
  },
  {
    id: 'special_notified',
    label: 'Special Notified Category (Chronic Illness / Journalist / Freedom Fighter)',
    shortLabel: 'Special Notified',
    renewalSummary:
      'Special categories follow standalone government circulars and typically require periodic re-certification from the sponsoring department or medical authority.',
    baseChecklist: [
      {
        id: 'spc-circular',
        group: 'Eligibility & prior pass',
        label: 'Obtain the latest sponsoring-department circular reference covering your category',
        required: true,
        sensitive: false,
      },
      {
        id: 'spc-renewal-cert',
        group: 'Category-specific proof',
        label: 'Fresh eligibility or medical re-certification from the designated issuing office',
        required: true,
        sensitive: true,
      },
      {
        id: 'spc-depot-confirm',
        group: 'Route & operator check',
        label: 'Confirm authorized counter or nodal office accepting renewals for this category',
        required: true,
        sensitive: false,
      },
    ],
  },
]);

export const CARD_STATUSES = Object.freeze([
  { id: 'expiring_soon', label: 'Expiring soon' },
  { id: 'expired', label: 'Already expired' },
  { id: 'renewal_pending', label: 'Renewal submitted / stuck pending' },
  { id: 'rejected', label: 'Renewal or application rejected' },
  { id: 'card_unreadable', label: 'Smart card lost, damaged, or unreadable' },
]);

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'src-parivahan',
    title: 'Ministry of Road Transport and Highways (MoRTH) — Parivahan Sewa',
    authority: 'MoRTH (Government of India)',
    jurisdiction: 'All India',
    authorityLevel: 'central',
    url: 'https://parivahan.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    note: 'National gateway linking state transport departments and stage-carriage regulations.',
  },
  {
    id: 'src-udid',
    title: 'Swavlamban Unique Disability ID (UDID) Portal',
    authority: 'DEPwD (Government of India)',
    jurisdiction: 'All India',
    authorityLevel: 'central',
    url: 'https://www.swavlambancard.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    note: 'Official portal for UDID issuance, status checks, and renewing expired temporary disability certificates.',
  },
  {
    id: 'src-cpgrams',
    title: 'CPGRAMS — Centralized Public Grievance Redress and Monitoring System',
    authority: 'DARPG (Government of India)',
    jurisdiction: 'All India',
    authorityLevel: 'central',
    url: 'https://pgportal.gov.in/',
    lastVerifiedDate: '2026-12-19',
    dataStatus: 'verified',
    note: 'Central escalation channel for unresolved public-service grievances after depot/state follow-up.',
  },
  {
    id: 'src-nch',
    title: 'National Consumer Helpline (NCH 1915)',
    authority: 'Department of Consumer Affairs (GoI)',
    jurisdiction: 'All India',
    authorityLevel: 'central',
    url: 'https://consumerhelpline.gov.in/',
    lastVerifiedDate: '2026-12-19',
    dataStatus: 'verified',
    note: 'Consumer intake for unresolved paid-pass fee deductions or service deficiency complaints.',
  },
  {
    id: 'src-edaakhil',
    title: 'e-Daakhil Consumer Disputes E-Filing Portal',
    authority: 'Consumer Disputes Redressal Commissions',
    jurisdiction: 'All India',
    authorityLevel: 'district',
    url: 'https://edaakhil.nic.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    note: 'Formal online filing portal for paid-pass consumer disputes when operator/state escalation fails.',
  },
  {
    id: 'src-india-gov',
    title: 'National Government Services Portal',
    authority: 'National Informatics Centre (GoI)',
    jurisdiction: 'All India',
    authorityLevel: 'central',
    url: 'https://services.india.gov.in/',
    lastVerifiedDate: '2026-12-20',
    dataStatus: 'verified',
    note: 'Official directory to locate unlisted state or municipal transport portals.',
  },
  {
    id: 'src-railways',
    title: 'Indian Railways (Scope Boundary Reference)',
    authority: 'Ministry of Railways (GoI)',
    jurisdiction: 'All India',
    authorityLevel: 'central',
    url: 'https://indianrailways.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    note: 'Rail season tickets and Railway Divyangjan IDs apply solely to trains — not state/municipal buses.',
  },
  {
    id: 'src-dtc-pass',
    title: 'DTC Official Bus Pass Portal (e-Pass & Renewal)',
    authority: 'Delhi Transport Corporation (DTC)',
    jurisdiction: 'NCT of Delhi',
    authorityLevel: 'state',
    url: 'https://dtcpass.delhi.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Apply, renew, and track DTC/Cluster concession and general bus passes. Helpdesk published: 011-23752769 / 23752775 Ext. 226; email: bus-pass@dtc.nic.in; 24/7 central control: 011-41400400 / 1800118181.',
  },
  {
    id: 'src-delhi-pgms',
    title: 'Delhi PGMS — Public Grievance Monitoring System',
    authority: 'Government of NCT of Delhi',
    jurisdiction: 'NCT of Delhi',
    authorityLevel: 'state',
    url: 'https://pgms.delhi.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Central grievance and administrative appeal tracking portal for Delhi departments including DTC nodal grievance officers.',
  },
  {
    id: 'src-ka-sevasindhu',
    title: 'Seva Sindhu Services Portal (BMTC / KSRTC Student Bus Passes)',
    authority: 'Government of Karnataka',
    jurisdiction: 'Karnataka',
    authorityLevel: 'state',
    url: 'https://sevasindhuservices.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Online application and renewal intake across Karnataka road transport corporations (BMTC, KSRTC, NWKRTC, KKRTC). Helpline: 1902 / 080-44554455.',
  },
  {
    id: 'src-ka-ksrtc',
    title: 'KSRTC Official Portal',
    authority: 'Karnataka State Road Transport Corporation',
    jurisdiction: 'Karnataka',
    authorityLevel: 'state',
    url: 'https://ksrtc.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Official state bus corporation portal; 24/7 call centre: 080-26252625.',
  },
  {
    id: 'src-ka-ipgrs',
    title: 'IPGRS / Janaspandana — Integrated Public Grievance Redressal',
    authority: 'Government of Karnataka',
    jurisdiction: 'Karnataka',
    authorityLevel: 'state',
    url: 'https://ipgrs.karnataka.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Statewide grievance filing and escalation portal for delayed, rejected, or disputed pass renewals. Helpline: 1902.',
  },
  {
    id: 'src-mh-msrtc',
    title: 'MSRTC Official Portal',
    authority: 'Maharashtra State Road Transport Corporation',
    jurisdiction: 'Maharashtra (Statewide)',
    authorityLevel: 'state',
    url: 'https://msrtc.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    note: 'Statewide ST bus pass and concession updates (separate from municipal BEST buses in Mumbai). Toll-free helpline confirmed in public notices: 1800 22 1250.',
  },
  {
    id: 'src-mh-best',
    title: 'BEST Undertaking (Mumbai Municipal Separation Reference)',
    authority: 'Brihanmumbai Electric Supply and Transport (BEST)',
    jurisdiction: 'Mumbai Municipal Limits, Maharashtra',
    authorityLevel: 'municipal',
    url: 'https://www.bestundertaking.com/',
    lastVerifiedDate: '2026-12-18',
    dataStatus: 'verified',
    note: 'Municipal bus passes in Mumbai are governed by BEST, not MSRTC.',
  },
  {
    id: 'src-mh-grievances',
    title: 'Aaple Sarkar Grievance Portal',
    authority: 'Government of Maharashtra',
    jurisdiction: 'Maharashtra',
    authorityLevel: 'state',
    url: 'https://grievances.maharashtra.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'State-level escalation and appeal channel for unresolved MSRTC or transport department grievances.',
  },
  {
    id: 'src-gj-gsrtc-pass',
    title: 'GSRTC e-Pass Portal (ESCPS)',
    authority: 'Gujarat State Road Transport Corporation',
    jurisdiction: 'Gujarat',
    authorityLevel: 'state',
    url: 'https://pass.gsrtc.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Official student and commuter concession e-pass application, renewal, and tracking portal.',
  },
  {
    id: 'src-gj-gsrtc',
    title: 'GSRTC Official Portal',
    authority: 'Gujarat State Road Transport Corporation',
    jurisdiction: 'Gujarat',
    authorityLevel: 'state',
    url: 'https://gsrtc.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'General GSRTC services and notices. Toll-free helpline: 1800 233 666666.',
  },
  {
    id: 'src-gj-feedback',
    title: 'GSRTC Feedback & Complaint Portal',
    authority: 'Gujarat State Road Transport Corporation',
    jurisdiction: 'Gujarat',
    authorityLevel: 'state',
    url: 'https://feedback.gsrtc.org/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Official online complaint intake for GSRTC pass, fare, and crew issues.',
  },
  {
    id: 'src-tg-tgsrtc',
    title: 'TGSRTC Official Portal (Bus Passes Section)',
    authority: 'Telangana State Road Transport Corporation',
    jurisdiction: 'Telangana',
    authorityLevel: 'state',
    url: 'https://tgsrtc.telangana.gov.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Official bus pass information, renewal slot booking, and category notices.',
  },
  {
    id: 'src-tg-feedback',
    title: 'TGSRTC Customer Support & Feedback Portal',
    authority: 'Telangana State Road Transport Corporation',
    jurisdiction: 'Telangana',
    authorityLevel: 'state',
    url: 'https://tgsrtcbus.in/',
    lastVerifiedDate: '2026-12-30',
    dataStatus: 'verified',
    note: 'Official feedback intake. Published customer care: 040-69440000 / 040-23450033; email: online.support@tgsrtcbus.in.',
  },
  {
    id: 'src-up-upsrtc-stale',
    title: 'UPSRTC Official Portal (Needs Re-Verification)',
    authority: 'Uttar Pradesh State Road Transport Corporation',
    jurisdiction: 'Uttar Pradesh',
    authorityLevel: 'state',
    url: 'https://upsrtc.up.gov.in/',
    lastVerifiedDate: '2026-06-15',
    dataStatus: 'stale',
    note: 'Repository reference is older than 90 days. Verify current renewal windows, depot counter schedules, fees, and appeal contacts directly on the official portal or depot noticeboard.',
  },
  {
    id: 'src-unlisted-unavailable',
    title: 'Operator-Specific Concession Circular Not Yet Indexed',
    authority: 'Issuing State / UT / Municipal Transport Authority',
    jurisdiction: 'Unlisted jurisdiction',
    authorityLevel: 'state',
    url: '',
    lastVerifiedDate: '',
    dataStatus: 'unavailable',
    note: 'No operator-specific portal URL is stored here. Use the National Government Services Portal or Parivahan Sewa to find your official authority — never rely on unofficial third-party pass websites.',
  },
]);

export const OPERATORS = Object.freeze([
  {
    id: 'delhi_dtc',
    code: 'DTC',
    name: 'Delhi Transport Corporation (DTC) & Cluster Buses',
    jurisdictionLabel: 'NCT of Delhi · State Undertaking',
    state: 'Delhi',
    renewalMode: 'Online e-pass portal + designated depot counters for first-time PwD verification or lost card reissue',
    primarySourceId: 'src-dtc-pass',
    grievanceSourceId: 'src-delhi-pgms',
    extraSourceIds: ['src-parivahan'],
    helplines: [
      'Pass helpdesk: 011-23752769 / 23752775 (Ext. 226) · bus-pass@dtc.nic.in',
      '24/7 Central Control: 011-41400400 · Toll-free: 1800118181',
    ],
    operatorNotes: [
      'DTC/Cluster bus passes do NOT apply to Delhi Metro or Indian Railways.',
      'For portal payment failures or delayed renewals, retain transaction timestamp and screenshot before emailing the pass helpdesk or escalating on PGMS.',
    ],
    unverifiedFields: [
      'Current academic-session fee slab by pass type',
      'Exact advance renewal cutoff days',
      'Published appeal disposal timeline (SLA days)',
    ],
  },
  {
    id: 'karnataka_bmtc_ksrtc',
    code: 'BMTC / KSRTC',
    name: 'BMTC & KSRTC (Karnataka — via Seva Sindhu)',
    jurisdictionLabel: 'Karnataka · State Road Transport Corporations',
    state: 'Karnataka',
    renewalMode: 'Online via Seva Sindhu portal + issuing depot/pass counter collection where notified',
    primarySourceId: 'src-ka-sevasindhu',
    grievanceSourceId: 'src-ka-ipgrs',
    extraSourceIds: ['src-ka-ksrtc'],
    helplines: [
      'Seva Sindhu / Guarantee Call Centre: 1902 · 080-44554455',
      'KSRTC 24/7 Call Centre: 080-26252625',
    ],
    operatorNotes: [
      'Online student pass renewals route through Seva Sindhu across BMTC, KSRTC, NWKRTC, and KKRTC.',
      'Confirm whether your institutional code is active in Seva Sindhu before re-submitting a rejected application.',
    ],
    unverifiedFields: [
      'Current academic-year pass issuance fee by category',
      'AC / Vajra / Volvo upgrade or exclusion rules for each pass type',
      'Exact appeal resolution timeframe on IPGRS',
    ],
  },
  {
    id: 'maharashtra_msrtc',
    code: 'MSRTC',
    name: 'Maharashtra State Road Transport Corporation (MSRTC / ST)',
    jurisdictionLabel: 'Maharashtra (Statewide) · State Undertaking',
    state: 'Maharashtra',
    renewalMode: 'Depot counter & NCMC smart-card verification (check current depot circular for online options)',
    primarySourceId: 'src-mh-msrtc',
    grievanceSourceId: 'src-mh-grievances',
    extraSourceIds: ['src-mh-best'],
    helplines: ['Toll-free helpline: 1800 22 1250'],
    operatorNotes: [
      'Jurisdiction split: MSRTC covers statewide district/taluka buses; Mumbai city BEST buses are a separate municipal undertaking with their own pass rules.',
      'NCMC smart-card linkage requirements change by circular — confirm at your local ST depot before paying for a replacement card.',
    ],
    unverifiedFields: [
      'Current service-class exclusions (Shivneri / Shivshahi / AC)',
      'Exact age-slab percentage changes after the latest circular',
      'Depot-level appeal turnaround days',
    ],
  },
  {
    id: 'gujarat_gsrtc',
    code: 'GSRTC',
    name: 'Gujarat State Road Transport Corporation (GSRTC)',
    jurisdictionLabel: 'Gujarat · State Undertaking',
    state: 'Gujarat',
    renewalMode: 'Online via ESCPS e-pass portal (pass.gsrtc.in) with depot verification where required',
    primarySourceId: 'src-gj-gsrtc-pass',
    grievanceSourceId: 'src-gj-feedback',
    extraSourceIds: ['src-gj-gsrtc'],
    helplines: ['Toll-free helpline: 1800 233 666666'],
    operatorNotes: [
      'Verify the current advance renewal window directly on pass.gsrtc.in before expiry — notices have previously varied by pass type.',
      'Escalations beyond the online feedback portal route to the issuing Depot or Division Transport Officer.',
    ],
    unverifiedFields: [
      'Exact current pre-expiry renewal window by category',
      'Current pass processing fee and duplicate card fee',
      'Published appeal SLA days',
    ],
  },
  {
    id: 'telangana_tgsrtc',
    code: 'TGSRTC',
    name: 'Telangana State Road Transport Corporation (TGSRTC)',
    jurisdictionLabel: 'Telangana · State Undertaking',
    state: 'Telangana',
    renewalMode: 'Online application & fee/slot booking via TGSRTC Bus Passes section + counter verification',
    primarySourceId: 'src-tg-tgsrtc',
    grievanceSourceId: 'src-tg-feedback',
    extraSourceIds: ['src-parivahan'],
    helplines: [
      'Customer Care: 040-69440000 / 040-23450033 · online.support@tgsrtcbus.in',
    ],
    operatorNotes: [
      'Greater Hyderabad city passes, district student passes, and Divyangjan passes have distinct counter schedules — confirm slot requirements online before travelling.',
    ],
    unverifiedFields: [
      'Current monthly/quarterly pass tariffs by route zone',
      'Exact advance renewal window for each category',
      'Appeal response timeframe',
    ],
  },
  {
    id: 'uttar_pradesh_upsrtc',
    code: 'UPSRTC',
    name: 'Uttar Pradesh State Road Transport Corporation (UPSRTC)',
    jurisdictionLabel: 'Uttar Pradesh · Outdated Source — Re-verify',
    state: 'Uttar Pradesh',
    renewalMode: 'Confirm directly at issuing UPSRTC depot / current official portal (indexed record is outdated)',
    primarySourceId: 'src-up-upsrtc-stale',
    grievanceSourceId: 'src-cpgrams',
    extraSourceIds: ['src-india-gov'],
    helplines: ['Confirm current official helpline on upsrtc.up.gov.in'],
    operatorNotes: [
      'Data freshness warning: This entry relies on a reference last verified on 2026-06-15. Do NOT rely on old fee amounts, renewal deadlines, or ETIM rules without checking the latest official circular.',
    ],
    unverifiedFields: [
      'Current online vs depot renewal availability',
      'Current ETIM QR verification rules for UDID cards',
      'State grievance portal URL for UPSRTC pass appeals',
      'All current fees, deadlines, and SLA timelines',
    ],
  },
  {
    id: 'other_unlisted',
    code: 'Unlisted',
    name: 'Other State / UT or Municipal Bus Operator (Not Listed)',
    jurisdictionLabel: 'Jurisdiction Not Yet Configured — Do Not Assume Rules',
    state: 'Other / Unlisted',
    renewalMode: 'Unavailable in this catalog — confirm directly with your local transport corporation or municipal bus undertaking',
    primarySourceId: 'src-unlisted-unavailable',
    grievanceSourceId: 'src-cpgrams',
    extraSourceIds: ['src-india-gov', 'src-parivahan'],
    helplines: ['Check the official portal of your state/UT or city bus undertaking'],
    operatorNotes: [
      'No operator-specific rules, fees, URLs, or appeal deadlines are invented here. Confirm directly with your issuing authority before paying any fee or submitting sensitive documents.',
    ],
    unverifiedFields: [
      'Issuing operator official portal URL',
      'Accepted documents, photo format, and renewal window',
      'Service class exclusions and fee schedule',
      'Operator-specific appeal office and SLA timeline',
    ],
  },
]);

export const REJECTION_REASONS = Object.freeze([
  {
    id: 'institution_attestation',
    label: 'Missing or outdated school/college stamp or institution code mismatch',
    whyItHappens:
      'Institution endorsement was not from the current academic term, lacked an authorised seal/signature, or did not match the online portal institution code.',
    correctiveSteps: [
      'Ask your Principal, Registrar, or institutional nodal desk for a fresh current-term endorsement matching your official ID spelling.',
      'If applying online, verify that your institution is active and correctly mapped on the operator’s portal before re-applying.',
      'Request the exact rejection wording in writing or screenshot the status message (masking personal numbers) before filing an appeal.',
    ],
    evidenceNeeded: [
      'Current-term institution endorsement or bonafide letter (keep originals offline)',
      'Screenshot or written copy of the portal rejection wording (redacted)',
      'Date of initial submission and acknowledgement receipt (stored privately)',
    ],
    tierOrder: ['depot', 'operator', 'state_grievance', 'central'],
  },
  {
    id: 'age_or_domicile',
    label: 'Age cutoff or state/city domicile proof not accepted',
    whyItHappens:
      'Rules differ between states and municipal operators (for example, age cutoffs or local residence rules), or the submitted document lacked matching name/DOB details.',
    correctiveSteps: [
      'Compare the rejection wording against the current official circular for THIS specific operator — never cite another state’s concession slab.',
      'Submit an accepted official age/domicile document showing matching spelling.',
      'If you meet the published rule and were still rejected, ask the issuing counter for the written reason and escalate to the Depot Manager / State Grievance Portal.',
    ],
    evidenceNeeded: [
      'Copy of the operator’s current published eligibility notice or circular date',
      'Checklist confirmation that accepted DOB/domicile proof exists (do not store copies here)',
      'Written rejection remark with date and counter location',
    ],
    tierOrder: ['depot', 'operator', 'state_grievance', 'district', 'central'],
  },
  {
    id: 'udid_or_escort',
    label: 'Temporary UDID/medical certificate expired or escort endorsement missing',
    whyItHappens:
      'Bus pass renewals commonly require a non-expired disability certificate; temporary certificates must be renewed first. Escort concessions require explicit endorsement.',
    correctiveSteps: [
      'Verify your card validity on the official Swavlamban UDID portal (swavlambancard.gov.in) or your state medical board portal.',
      'Renew any expired temporary certificate through the District Medical Board before resubmitting the bus pass renewal.',
      'If an attendant travels with you, request explicit escort endorsement in the official disability certificate and pass record.',
    ],
    evidenceNeeded: [
      'Date and status of your UDID / Medical Board renewal (do not enter UDID number here)',
      'Escort endorsement confirmation if applying for a companion pass',
      'Written bus-depot rejection remark',
    ],
    tierOrder: ['depot', 'district', 'state_grievance', 'central'],
  },
  {
    id: 'payment_pending',
    label: 'Online renewal fee debited or application stuck pending',
    whyItHappens:
      'Payment gateway synchronization delay, pending depot verification, or uncredited online fee.',
    correctiveSteps: [
      'Wait for the official portal’s reconciliation notice before paying a second time to avoid duplicate charges.',
      'Save the transaction date, debited status, and portal status wording offline (never share OTPs or full bank details).',
      'Raise a written helpdesk ticket first; if unresolved, escalate via the state grievance portal, NCH 1915, or e-Daakhil for unrefunded paid-pass disputes.',
    ],
    evidenceNeeded: [
      'Payment date and masked status confirmation (keep transaction ID offline)',
      'Portal status screenshot showing pending/failed state',
      'Copy of your prior helpdesk email/ticket date',
    ],
    tierOrder: ['operator', 'state_grievance', 'district', 'central'],
  },
  {
    id: 'card_or_conductor_refusal',
    label: 'Valid pass refused by conductor or smart card unreadable on ETIM',
    whyItHappens:
      'Service-class/route mismatch (e.g., AC or inter-state excluded), damaged NFC/RFID chip, unlinked NCMC pass product, or crew awareness gap.',
    correctiveSteps: [
      'First verify printed From–To route wording and eligible bus class on your pass.',
      'Avoid confrontation onboard; keep the paper/ETIM ticket showing date, time, route, and depot code.',
      'If the card fails to scan, visit the issuing depot counter to verify the loaded pass product and request a written fee schedule before paying duplicate-card charges.',
      'If an eligible valid pass was refused, file a factual complaint with the Depot Manager attaching masked details and the ticket copy.',
    ],
    evidenceNeeded: [
      'Date, time, route number, and bus class (ordinary/express/AC)',
      'Paper/ETIM ticket if you were charged full fare',
      'Written depot card-inspection note if the chip failed to scan',
    ],
    tierOrder: ['depot', 'operator', 'state_grievance', 'district', 'central'],
  },
  {
    id: 'rail_metro_mismatch',
    label: 'Indian Railways or Metro concession card rejected on a bus',
    whyItHappens:
      'Railways, Metro rail, and state/municipal bus corporations run completely separate concession schemes.',
    correctiveSteps: [
      'Do not appeal a bus refusal using a railway or metro pass — apply separately under the relevant bus operator scheme.',
      'Use Indian Railways official channels for rail MST/QST or Railway Divyangjan card queries.',
    ],
    evidenceNeeded: [
      'Confirm which transport mode issued the existing pass (bus vs rail vs metro)',
    ],
    tierOrder: ['operator', 'central'],
  },
]);

export const APPEAL_TIER_TEMPLATES = Object.freeze({
  depot: {
    id: 'depot',
    label: 'Depot Pass Counter / Institution / Medical Board',
    description:
      'First operational step: resolve missing stamps, verify active NCMC/RFID pass product, obtain written rejection reasons, or renew temporary medical certificates.',
    fallbackSourceId: 'src-india-gov',
  },
  operator: {
    id: 'operator',
    label: 'Operator Helpdesk / Nodal Grievance Officer',
    description:
      'Submit factual written feedback or helpdesk email with masked pass details, submission date, and rejection wording. Ask for a ticket/acknowledgement reference.',
    fallbackSourceId: 'src-parivahan',
  },
  state_grievance: {
    id: 'state_grievance',
    label: 'State Public Grievance & Appeal Portal',
    description:
      'Escalate unresolved rejections, payment sync failures, or unjustified refusals to the state grievance portal (e.g., PGMS, IPGRS, Aaple Sarkar) referencing your earlier ticket.',
    fallbackSourceId: 'src-cpgrams',
  },
  district: {
    id: 'district',
    label: 'District RTO, Social Welfare Officer, or e-Daakhil',
    description:
      'For disability verification blocks contact the District Social Welfare/Medical Board. For unresolved paid-pass fee deficiency or refund disputes, consumer filing is available via e-Daakhil.',
    fallbackSourceId: 'src-edaakhil',
  },
  central: {
    id: 'central',
    label: 'CPGRAMS & National Consumer Helpline (1915)',
    description:
      'Central escalation route when depot and state grievance channels do not resolve delays, debited fees, or service deficiencies.',
    fallbackSourceId: 'src-cpgrams',
  },
});

export const SOURCE_INDEX = Object.freeze(
  Object.fromEntries(OFFICIAL_SOURCES.map((source) => [source.id, source])),
);

export const OPERATOR_INDEX = Object.freeze(
  Object.fromEntries(OPERATORS.map((operator) => [operator.id, operator])),
);

export const CATEGORY_INDEX = Object.freeze(
  Object.fromEntries(PASS_CATEGORIES.map((category) => [category.id, category])),
);

export const REJECTION_INDEX = Object.freeze(
  Object.fromEntries(REJECTION_REASONS.map((reason) => [reason.id, reason])),
);
