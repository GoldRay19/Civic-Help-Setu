/**
 * @file catalog.js
 * @description Official government sources, service guides, expected document fields,
 * authorized channels, state/district/department/tier variations, grievance escalation
 * ladder, and synthetic non-PII sample scenarios for the Public Hospital Patient Discharge
 * Summary, Referral and Record Access Guide (#6441).
 *
 * Notice on accuracy:
 * - Every official source URL is HTTPS on .gov.in, .nic.in, or allowlisted nmc.org.in.
 * - Real national & state portal sources verified in this session carry lastVerifiedDate '2026-12-29'.
 * - Source-health demonstration records (stale, unavailable, conflicting, missing provenance)
 *   are explicitly flagged with isHealthStateDemo: true so no real portal is misrepresented.
 * - No real personal information, patient names, phone numbers, emails, or clinical records exist here.
 */

import { DATA_LAYERS } from './schemas.js';

export const EMERGENCY_CARE_NOTICE =
  'Not for emergency medical decisions: This guide only explains administrative steps for obtaining discharge summaries, investigation reports, referral notes, and demographic error corrections from public hospitals. For urgent medical care, clinical advice, or emergency transfers, contact emergency services or the treating clinical team directly.';

export const NON_SUBMISSION_DISCLAIMER =
  'Information guide only — not a government portal: This tool does not submit applications, file grievances, upload clinical records, check live hospital status, or certify legal or technical eligibility. All checklists stay on your device unless you clear them.';

export const PRIVACY_NOTICE =
  'Do not enter clinical records or sensitive IDs: Never enter diagnoses, lab values, prescriptions, passwords, OTPs, ABHA credentials, Aadhaar numbers, or real hospital UHID/MRN numbers. Sensitive patterns are automatically masked before local saves or exports.';

export const OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'nmc-ethics-2002',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'IMC (Professional Conduct, Etiquette and Ethics) Regulations, 2002 — Regulations 1.3.1, 1.3.2 & 7.2',
    sourceType: 'rule',
    issuingAuthority: 'National Medical Commission (NMC)',
    jurisdiction: 'India (national professional regulation)',
    canonicalUrl: 'https://www.nmc.org.in/rules-regulations/code-of-medical-ethics-regulations-2002/',
    publicationDate: '2002-04-06',
    effectiveDate: '2002-04-06',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Reg. 1.3.1 covers 3-year maintenance of indoor patient records. Reg. 1.3.2 states requests by a patient, authorised attendant, or legal authority should be duly acknowledged and issued within 72 hours. Reg. 7.2 notes refusal or failure to maintain indoor records as professional misconduct. Confirm applicability to the specific facility and practitioner.',
  },
  {
    id: 'nmc-2023-abeyance',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'NMC Notification holding 2023 Professional Conduct Regulations in abeyance',
    sourceType: 'rule',
    issuingAuthority: 'National Medical Commission, Ethics and Medical Registration Board',
    jurisdiction: 'India (national professional regulation)',
    canonicalUrl:
      'https://www.nmc.org.in/ActivitiWebClient/open/getDocument?path=%2FDocuments%2FPublic%2FPortal%2FLatestNews%2F248297.pdf',
    publicationDate: '2023-08-23',
    effectiveDate: '2023-08-23',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_context',
    scopeNote:
      'Documents why the 2002 Ethics Regulations continue to be cited as the active framework. Always check NMC’s portal for subsequent amendments.',
  },
  {
    id: 'mohfw-charter',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Charter of Patients’ Rights and Responsibilities',
    sourceType: 'rule',
    issuingAuthority: 'Ministry of Health and Family Welfare (MoHFW), Clinical Establishments Division',
    jurisdiction: 'India (charter framework; state adoption varies)',
    canonicalUrl: 'https://clinicalestablishments.mohfw.gov.in/sites/default/files/2023-06/3181.pdf',
    publicationDate: '2021-08-23',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'guidance_with_scope_caveat',
    scopeNote:
      'Describes patient access to copies of case papers, indoor records, investigation reports, discharge/death summaries, and itemized bills. Adoption and enforcement mechanisms vary by state.',
  },
  {
    id: 'clinical-establishments-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Clinical Establishments (Registration and Regulation) Act, 2010 Portal',
    sourceType: 'portal',
    issuingAuthority: 'Ministry of Health and Family Welfare (MoHFW)',
    jurisdiction: 'India (applicable in states/UTs that adopted the Act)',
    canonicalUrl: 'https://clinicalestablishments.mohfw.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Lists Act framework, minimum standards, and adoption status. Not all Indian states have adopted the central Act; several operate separate state clinical-establishment statutes.',
  },
  {
    id: 'mohfw-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Ministry of Health and Family Welfare (MoHFW) Official Portal',
    sourceType: 'portal',
    issuingAuthority: 'Government of India — MoHFW',
    jurisdiction: 'All India',
    canonicalUrl: 'https://mohfw.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified',
    scopeNote: 'Central health policy circulars, public advisories, and links to central hospitals.',
  },
  {
    id: 'nhrc-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'National Human Rights Commission (NHRC) — Helpline 14433',
    sourceType: 'contact',
    issuingAuthority: 'National Human Rights Commission of India',
    jurisdiction: 'All India (human-rights complaints)',
    canonicalUrl: 'https://nhrc.nic.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Co-developed the draft Patients’ Rights Charter. Check current complaint admissibility rules on NHRC’s portal; NHRC is not a substitute for hospital MRD desks.',
  },
  {
    id: 'ors-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Online Registration System (ORS) — Participating Public Hospital Lab Reports',
    sourceType: 'status',
    issuingAuthority: 'National Informatics Centre (NIC) / MoHFW',
    jurisdiction: 'India (participating central and state hospitals only)',
    canonicalUrl: 'https://ors.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Participating hospitals expose select OPD appointments and lab reports via UHID + registered mobile OTP. Availability of discharge summaries and referral notes varies by hospital.',
  },
  {
    id: 'ehospital-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'NIC e-Hospital HMIS Portal',
    sourceType: 'portal',
    issuingAuthority: 'National Informatics Centre (NIC)',
    jurisdiction: 'India (e-Hospital onboarded public facilities)',
    canonicalUrl: 'https://ehospital.nic.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Digital HMIS framework used by participating government hospitals. Citizen-facing download modules differ by state and facility rollout.',
  },
  {
    id: 'abdm-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Ayushman Bharat Digital Mission (ABDM) — Toll-Free 1800-11-4477',
    sourceType: 'contact',
    issuingAuthority: 'National Health Authority (NHA)',
    jurisdiction: 'All India (voluntary digital health ecosystem)',
    canonicalUrl: 'https://abdm.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Optional consent-based linking of discharge summaries, prescriptions, and lab reports at ABDM-enabled facilities. Hospitals may not make ABHA mandatory where alternatives apply — confirm locally.',
  },
  {
    id: 'abha-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'ABHA Official Portal (Profile & Demographic Sync)',
    sourceType: 'portal',
    issuingAuthority: 'National Health Authority (NHA)',
    jurisdiction: 'All India (voluntary ABHA accounts)',
    canonicalUrl: 'https://abha.abdm.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'If ABHA was created via Aadhaar e-KYC, name/DoB/gender/address reflect UIDAI data and generally require UIDAI update followed by re-KYC sync. Mobile-created profiles follow ABHA portal update steps.',
  },
  {
    id: 'dpdp-meity',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Digital Personal Data Protection (DPDP) Act, 2023 — MeitY',
    sourceType: 'rule',
    issuingAuthority: 'Ministry of Electronics and Information Technology (MeitY)',
    jurisdiction: 'India (statutory framework; verify commencement notifications)',
    canonicalUrl: 'https://www.meity.gov.in',
    publicationDate: '2023-08-11',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Provides rights of access, correction, completion, updating, and grievance redressal for digital personal data. Check MeitY for current Rules, commencement dates, and statutory exemptions.',
  },
  {
    id: 'rti-online',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'RTI Online Portal — Public Authorities (First Appeal under Sec. 19(1))',
    sourceType: 'form',
    issuingAuthority: 'Department of Personnel and Training (DoPT)',
    jurisdiction: 'Central public authorities (states maintain separate RTI portals/rules)',
    canonicalUrl: 'https://rtionline.gov.in',
    publicationDate: null,
    effectiveDate: '2005-10-12',
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Applies to public authorities covered by the RTI Act, 2005 when routine MRD requests go unanswered. Third-party personal health information may face exemption review under Sec. 8(1)(j). Do not use this portal for urgent clinical handover.',
  },
  {
    id: 'cpgrams-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'CPGRAMS — Centralised Public Grievance Redress and Monitoring System',
    sourceType: 'status',
    issuingAuthority: 'DARPG, Government of India',
    jurisdiction: 'Central ministries/hospitals (routed to states where configured)',
    canonicalUrl: 'https://pgportal.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified',
    scopeNote:
      'Administrative grievance tracking portal for central government hospitals and MoHFW-linked departments. Not a clinical review mechanism.',
  },
  {
    id: 'pmjay-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Ayushman Bharat PM-JAY Portal — Helpline 14555',
    sourceType: 'contact',
    issuingAuthority: 'National Health Authority (NHA)',
    jurisdiction: 'All India (empanelled hospitals / PM-JAY beneficiaries only)',
    canonicalUrl: 'https://pmjay.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Relevant only when discharge paperwork or demographic errors affect an active PM-JAY pre-authorization or cashless claim. Does not govern non-scheme records.',
  },
  {
    id: 'nch-portal',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'National Consumer Helpline (NCH) — Toll-Free 1915',
    sourceType: 'contact',
    issuingAuthority: 'Department of Consumer Affairs, Government of India',
    jurisdiction: 'All India (consumer grievances; applicability depends on paid service status)',
    canonicalUrl: 'https://consumerhelpline.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Completely free treatment at a government hospital may not always fall under consumer-service jurisdiction; confirm eligibility independently before filing.',
  },
  // Verified State / UT Health Department & Grievance Portals
  {
    id: 'state-mh-phd',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Maharashtra Public Health Department',
    sourceType: 'portal',
    issuingAuthority: 'Government of Maharashtra — Public Health Department',
    jurisdiction: 'Maharashtra',
    canonicalUrl: 'https://phd.maharashtra.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'State department portal for circulars and public health services. Check district civil-hospital MRD counters directly for record-copy fees and timings.',
  },
  {
    id: 'state-ka-hfw',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Karnataka Department of Health and Family Welfare',
    sourceType: 'portal',
    issuingAuthority: 'Government of Karnataka — Health & Family Welfare',
    jurisdiction: 'Karnataka',
    canonicalUrl: 'https://karunadu.karnataka.gov.in/hfw',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'State department portal. Local medical colleges and district hospitals publish separate desk hours and grievance contacts.',
  },
  {
    id: 'state-tn-health',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Tamil Nadu Health and Family Welfare Department',
    sourceType: 'portal',
    issuingAuthority: 'Government of Tamil Nadu — Health & Family Welfare',
    jurisdiction: 'Tamil Nadu',
    canonicalUrl: 'https://tnhealth.tn.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote: 'State department portal; verify district medical college MRD procedures locally.',
  },
  {
    id: 'state-kl-dhs',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Kerala Directorate of Health Services (DHS)',
    sourceType: 'portal',
    issuingAuthority: 'Government of Kerala — Health & Family Welfare',
    jurisdiction: 'Kerala',
    canonicalUrl: 'https://dhs.kerala.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote: 'State directorate portal. e-Health enabled hospitals provide separate digital workflows.',
  },
  {
    id: 'state-kl-ehealth',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Kerala e-Health Citizen Portal',
    sourceType: 'portal',
    issuingAuthority: 'Government of Kerala — e-Health Project',
    jurisdiction: 'Kerala (e-Health onboarded public facilities only)',
    canonicalUrl: 'https://ehealth.kerala.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote: 'Applies only to Kerala facilities integrated into the e-Health system.',
  },
  {
    id: 'state-dl-health',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Delhi Health & Family Welfare Department (GNCTD)',
    sourceType: 'portal',
    issuingAuthority: 'Government of NCT of Delhi',
    jurisdiction: 'NCT of Delhi (GNCTD hospitals; central/MCD hospitals differ)',
    canonicalUrl: 'https://health.delhi.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Covers GNCTD hospitals; central autonomous institutes (e.g., AIIMS) and municipal hospitals operate independent MRD rules.',
  },
  {
    id: 'state-up-jansunwai',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Uttar Pradesh Jansunwai — Integrated Grievance Redressal (IGRS)',
    sourceType: 'status',
    issuingAuthority: 'Government of Uttar Pradesh',
    jurisdiction: 'Uttar Pradesh',
    canonicalUrl: 'https://jansunwai.up.nic.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Routes state administrative complaints, including public hospital record delays, to DGMHUP or district authorities.',
  },
  {
    id: 'state-rj-rajswasthya',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Rajasthan Medical, Health & Family Welfare (Rajswasthya)',
    sourceType: 'portal',
    issuingAuthority: 'Government of Rajasthan',
    jurisdiction: 'Rajasthan',
    canonicalUrl: 'https://rajswasthya.nic.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote: 'Official state health portal for circulars, orders, and hospital programs.',
  },
  {
    id: 'state-rj-sampark',
    dataLayer: DATA_LAYERS.OFFICIAL_SOURCE,
    title: 'Rajasthan Sampark Grievance Portal — Helpline 181',
    sourceType: 'status',
    issuingAuthority: 'Government of Rajasthan',
    jurisdiction: 'Rajasthan',
    canonicalUrl: 'https://sampark.rajasthan.gov.in',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '2026-12-29',
    status: 'verified_with_scope_caveat',
    scopeNote: 'Integrated state grievance portal where delays at state public hospitals can be escalated.',
  },
  // Explicit Health-State Demonstration Snapshots (clearly labeled synthetic snapshots!)
  {
    id: 'demo-stale-snapshot',
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    isHealthStateDemo: true,
    title: 'Sample Local Circular Snapshot — District MRD Copy Fee Schedule (Stale Demo)',
    sourceType: 'rule',
    issuingAuthority: 'Synthetic Illustration (Not a Live Government Circular)',
    jurisdiction: 'All India (source-health demo only)',
    canonicalUrl: 'https://mohfw.gov.in',
    publicationDate: '2026-06-15',
    effectiveDate: null,
    lastVerifiedDate: '2026-07-01',
    status: 'verified_with_scope_caveat',
    scopeNote:
      'Demonstration record only (>90 days old): shows how this guide warns citizens instead of presenting outdated copy-fee schedules as current.',
  },
  {
    id: 'demo-unavailable-snapshot',
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    isHealthStateDemo: true,
    title: 'Sample Facility Form Link — Offline Annex Check (Unavailable Demo)',
    sourceType: 'form',
    issuingAuthority: 'Synthetic Illustration (Not a Live Government Form)',
    jurisdiction: 'All India (source-health demo only)',
    canonicalUrl: 'https://ehospital.nic.in',
    publicationDate: '2026-08-01',
    effectiveDate: null,
    lastVerifiedDate: '2026-08-05',
    status: 'unavailable',
    statusNote:
      'Demonstration record only: simulates an unconfirmed/unavailable hospital annex link so users are instructed to collect the paper form at the facility desk.',
    scopeNote: 'Do not interpret this demo record as an outage of ehospital.nic.in.',
  },
  {
    id: 'demo-conflicting-snapshot',
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    isHealthStateDemo: true,
    title: 'Sample Disclosure — Conflicting Turnaround Notice (Conflict Demo)',
    sourceType: 'rule',
    issuingAuthority: 'Synthetic Illustration (Not a Live Conflict Claim)',
    jurisdiction: 'All India (source-health demo only)',
    canonicalUrl: 'https://clinicalestablishments.mohfw.gov.in',
    publicationDate: '2026-11-20',
    effectiveDate: null,
    lastVerifiedDate: '2026-12-10',
    status: 'conflicting',
    conflicts: [
      { sourceLabel: 'Illustrative Noticeboard A', claim: 'Copy counter open 9:00–13:00' },
      { sourceLabel: 'Illustrative Circular B', claim: 'Copy counter open 10:00–16:00' },
    ],
    conflictNote:
      'Demonstration record only: shows side-by-side conflicting local disclosures without guessing which one is current.',
    scopeNote: 'Always verify current MRD counter hours directly with the hospital.',
  },
  {
    id: 'demo-missing-provenance',
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    isHealthStateDemo: true,
    title: 'Sample Unverified Tip — Undated Third-Party Pamphlet (Missing Provenance Demo)',
    sourceType: 'portal',
    issuingAuthority: 'Unattributed Illustration',
    jurisdiction: '',
    canonicalUrl: 'http://example.invalid/unofficial-form',
    publicationDate: null,
    effectiveDate: null,
    lastVerifiedDate: '',
    status: 'unverified',
    scopeNote:
      'Demonstration record only: missing HTTPS official domain, jurisdiction, and verification date — automatically suppressed from actionable steps.',
  },
]);

export const SERVICE_GUIDES = Object.freeze([
  {
    id: 'discharge_summary',
    label: 'Discharge Summary',
    shortLabel: 'Discharge Summary',
    primaryCustodian: 'Treating Ward / Nursing Station at discharge; Medical Records Department (MRD) for later duplicates',
    turnaroundSummary:
      'National NMC Reg. 1.3.2 sets a 72-hour issuance period after a duly acknowledged request to a registered medical practitioner for indoor records; the MoHFW Charter describes prompt discharge/death summary handover. Local facility counter timelines vary — confirm directly.',
    sourceIds: ['nmc-ethics-2002', 'nmc-2023-abeyance', 'mohfw-charter'],
    authorizedChannels: [
      {
        channel: 'Treating ward / discharge desk (at discharge)',
        detail: 'Ask for the signed original discharge summary (or death summary in case of demise) before leaving the ward.',
      },
      {
        channel: 'Hospital Medical Records Department (MRD) (post-discharge duplicate)',
        detail: 'Submit the hospital’s official written copy request form and obtain a dated acknowledgement slip or diary number.',
      },
      {
        channel: 'Official ABDM / PHR app (voluntary, only if facility is ABDM-linked)',
        detail: 'If the public hospital supports digital record linking and you opted in with consent, check your linked PHR app.',
      },
    ],
    steps: [
      'Confirm whether you are asking for the first discharge summary at release from the ward or a duplicate copy from MRD archives.',
      'Check the facility’s official noticeboard or website for MRD desk hours, request form, and any published photocopy fee or exemption.',
      'Submit the facility’s request form directly to the authorized counter — never upload clinical papers into unofficial tools.',
      'Collect a stamped/dated acknowledgement slip with a diary or token reference.',
      'Before leaving the counter, inspect every expected field below and verify continuation pages are numbered (e.g., Page 1 of 3).',
      'If pages are missing or release is delayed beyond the facility’s stated timeline, note the gap privately and follow the grievance ladder.',
    ],
    documentsToPrepareOffline: [
      'Hospital’s official record-copy request form (available at MRD / ward counter)',
      'Admission/discharge slip or OPD card reference (keep numbers offline)',
      'Accepted photo ID proof specified by the hospital (for identity check at counter)',
      'If applying for someone else: ask the MRD which consent or legal authority proof is accepted',
    ],
    expectedFields: [
      { id: 'ds_facility', field: 'Facility name, ward / unit, and department', required: true, checkHint: 'Confirms which public hospital and treating unit issued the summary.' },
      { id: 'ds_dates', field: 'Admission date and discharge / transfer date', required: true, checkHint: 'Check both dates match your stay; ask immediately if swapped or blank.' },
      { id: 'ds_demographics', field: 'Correct patient name, age / DoB, and sex', required: true, checkHint: 'Spot spelling or age errors early — use the Demographic Correction guide if wrong.' },
      { id: 'ds_diagnosis_course', field: 'Diagnosis and hospital course summary section', required: true, checkHint: 'Confirm the section is present and legible (do not enter clinical text in this tool).' },
      { id: 'ds_procedures', field: 'Procedures, surgeries, or key investigations noted', required: false, checkHint: 'Relevant for surgical, trauma, maternity, or ICU stays; confirm implant stickers if applicable.' },
      { id: 'ds_discharge_advice', field: 'Discharge medication list and follow-up plan', required: true, checkHint: 'Verify dosage handwriting/print clarity, next OPD date, and urgent warning-sign instructions.' },
      { id: 'ds_signoff', field: 'Treating doctor / unit signature, stamp, and issue date', required: true, checkHint: 'Unsigned drafts are often rejected by follow-up hospitals or insurance/scheme desks.' },
      { id: 'ds_pagination', field: 'Continuation page numbering (e.g., Page 1 of N)', required: true, checkHint: 'Ensures trailing advice or medication pages were not missed during photocopying.' },
    ],
    doesNotCover:
      'Does not decide whether a patient is medically fit for discharge, assess clinical care quality, or obtain LAMA/DAMA/MLC clearance rules without facility confirmation.',
  },
  {
    id: 'investigation_report',
    label: 'Investigation Reports',
    shortLabel: 'Investigation Reports',
    primaryCustodian: 'Central Laboratory / Pathology / Microbiology / Radiology Dept. (recent); MRD Archive (older IPD reports)',
    turnaroundSummary:
      'Written reports are covered alongside patient records in the MoHFW Charter and NMC Reg. 1.3.2 context; imaging films/CDs or outsourced test panels may follow separate counter fees or custody rules.',
    sourceIds: ['mohfw-charter', 'nmc-ethics-2002', 'ors-portal', 'ehospital-portal'],
    authorizedChannels: [
      {
        channel: 'Lab / Radiology report collection counter',
        detail: 'Use your official test receipt or barcode slip directly at the counter specified by the hospital.',
      },
      {
        channel: 'ORS Patient Portal (ors.gov.in — participating hospitals only)',
        detail: 'Select hospitals allow lab report PDF lookup via UHID and registered mobile OTP directly on the official portal.',
      },
      {
        channel: 'MRD Archive (for discharged indoor-patient report copies)',
        detail: 'Request consolidated inpatient lab/radiology copies when older test slips are no longer at the collection window.',
      },
    ],
    steps: [
      'List which test categories (blood/biochemistry, pathology/biopsy, microbiology, ECG/ECHO, X-ray/USG/CT/MRI) and approximate test dates you need.',
      'Separate pending/in-process tests from already-issued reports; specialized cultures and histopathology often finalize later.',
      'If your hospital is listed on ors.gov.in or a state e-Hospital portal, try checking directly on that official portal (never enter OTPs elsewhere).',
      'Ask explicitly whether written radiology reports and imaging films/CDs are issued at the same counter or separately.',
      'Inspect every expected field below before leaving the counter so missing pages or unsigned preliminary printouts are caught immediately.',
    ],
    documentsToPrepareOffline: [
      'Official diagnostic receipt, barcode slip, or OPD/IPD request slip',
      'Registered mobile phone (only if using the official ORS / e-Hospital OTP portal directly)',
      'MRD request form if collecting archived inpatient reports post-discharge',
      'Accepted ID / representative consent document if required by the facility',
    ],
    expectedFields: [
      { id: 'ir_lab_identity', field: 'Hospital / lab unit name and accreditation or dept. stamp', required: true, checkHint: 'Distinguishes internal hospital reports from outsourced referral labs.' },
      { id: 'ir_demographics', field: 'Patient name, age, sex, and registration reference match', required: true, checkHint: 'Report mismatches are a patient-safety risk — flag clerical errors immediately.' },
      { id: 'ir_dates', field: 'Sample collection date and report release date', required: true, checkHint: 'Helps match reports against test receipts so pending panels are not skipped.' },
      { id: 'ir_test_details', field: 'Test name, method/specimen type, units, and reference range', required: true, checkHint: 'Check both sides and continuation sheets for multi-parameter panels.' },
      { id: 'ir_status_flag', field: 'Final vs. Provisional / Preliminary label', required: true, checkHint: 'Provisional lab or imaging printouts should be replaced by final authorized reports.' },
      { id: 'ir_signoff', field: 'Authorized pathologist / microbiologist / radiologist sign-off', required: true, checkHint: 'Confirms report authenticity for referrals or follow-up treatment.' },
      { id: 'ir_media_note', field: 'Imaging film / CD / digital link handover note (if imaging)', required: false, checkHint: 'Confirm whether written impression alone or films/DICOM CD are also provided.' },
    ],
    doesNotCover:
      'Does not interpret laboratory values, predict diagnoses, confirm whether a specific test is free, or fetch live reports from hospital servers.',
  },
  {
    id: 'referral_note',
    label: 'Referral & Transfer Notes',
    shortLabel: 'Referral Notes',
    primaryCustodian: 'Referring OPD / Emergency / Ward Unit & Receiving Hospital Desk (copies archived in MRD)',
    turnaroundSummary:
      'Emergency or active transfer handovers are issued by the referring clinical team at the time of referral. Archival copies of prior referrals are requested from the sending facility’s MRD.',
    sourceIds: ['mohfw-charter', 'nmc-ethics-2002', 'abdm-portal'],
    authorizedChannels: [
      {
        channel: 'Referring doctor / Emergency / Casualty desk',
        detail: 'Request the signed referral slip or transfer handover note at the time of referral so the receiving team has clinical context.',
      },
      {
        channel: 'Sending facility MRD (retrospective copy)',
        detail: 'If the original slip stayed at the receiving hospital or was incomplete, request an archival copy from the sending hospital’s MRD.',
      },
      {
        channel: 'Receiving facility registration / casualty counter',
        detail: 'Confirm which documents actually arrived with the patient and request a receipt note if original slips are retained.',
      },
    ],
    steps: [
      'Clarify whether you need a live transfer handover note right now (contact the treating team immediately!) or a past referral copy for records.',
      'Ask both the sending and receiving hospitals which papers accompanied the transfer — do not assume the receiving unit received the full prior file.',
      'Carry photocopies of your referral slip and key reports where practical, keeping the originals safe unless the hospital requires submission.',
      'Verify that the referral clearly names the destination facility/department and states whether supporting investigation reports are enclosed.',
      'If a referral copy is withheld after transfer, request it in writing through MRD with a dated acknowledgement and track follow-ups.',
    ],
    documentsToPrepareOffline: [
      'Sending hospital OPD slip, admission/transfer sheet, or casualty ticket',
      'List of enclosed investigation slips or imaging films handed over during transfer',
      'Scheme/PM-JAY referral approval form if treatment is under a public health scheme',
      'ID proof and representative authorization if requesting retrospectively',
    ],
    expectedFields: [
      { id: 'rn_parties', field: 'Referring facility/unit and receiving facility/department', required: true, checkHint: 'Avoids arriving at the wrong specialty clinic or tertiary counter.' },
      { id: 'rn_demographics', field: 'Patient name, age, sex, and registration match', required: true, checkHint: 'Check consistency with discharge summary and ID.' },
      { id: 'rn_date_urgency', field: 'Referral date, time, and urgency/routine indication', required: true, checkHint: 'Important for casualty prioritization and appointment scheduling.' },
      { id: 'rn_reason', field: 'Reason for referral & summary of treatment given so far', required: true, checkHint: 'Ensures the receiving clinician sees stabilization care already provided.' },
      { id: 'rn_vitals', field: 'Handover vitals / stabilization status (for active transfers)', required: false, checkHint: 'Expected on emergency/ambulance inter-hospital transfer sheets.' },
      { id: 'rn_enclosures', field: 'List of attached reports, films, or medication sheets', required: true, checkHint: 'Prevents confusion about whether lab/imaging reports were handed over.' },
      { id: 'rn_signoff', field: 'Referring clinician name, designation, signature, and stamp', required: true, checkHint: 'Required for official acceptance at many higher-tier public hospitals.' },
    ],
    doesNotCover:
      'Does not book referral appointments, arrange ambulances, decide medical triage priority, or confirm bed availability at receiving hospitals.',
  },
  {
    id: 'demographic_correction',
    label: 'Correction of Demographic Errors',
    shortLabel: 'Demographic Correction',
    primaryCustodian: 'Hospital Registration / MRD / Records Office (plus UIDAI / ABHA for e-KYC linked profiles)',
    turnaroundSummary:
      'Administrative spelling/date/contact corrections are handled via a documented erratum or dated addendum that preserves the original audit trail. Clinical observations cannot be overwritten by clerical desks.',
    sourceIds: ['dpdp-meity', 'abha-portal', 'abdm-portal', 'mohfw-charter', 'pmjay-portal'],
    authorizedChannels: [
      {
        channel: 'Hospital Registration / MRD Demographic Correction Desk',
        detail: 'Submit a signed written correction request with supporting ID proof and ask for a dated addendum/erratum slip.',
      },
      {
        channel: 'ABHA official portal (abha.abdm.gov.in) — if linked',
        detail: 'For Aadhaar e-KYC ABHA profiles, update demographics with UIDAI first, then re-authenticate/sync on ABHA. Mobile-created profiles follow ABHA’s direct update flow.',
      },
      {
        channel: 'PM-JAY / State Scheme Helpdesk (only if scheme claim is affected)',
        detail: 'Confirm mismatch correction steps separately so hospital records and beneficiary cards align without blocking care.',
      },
    ],
    steps: [
      'List the exact administrative field that is wrong (e.g., spelling of name, age/DoB, gender, address, mobile number, relation label) — do not confuse this with disputing a doctor’s clinical opinion.',
      'Check whether the error originated at the hospital registration desk, on a lab slip, in a discharge summary, or in your linked ABHA/Aadhaar profile.',
      'Prepare a short written request citing the wrong value and the corrected value offline, along with the official supporting document requested by the desk.',
      'Ask the hospital to issue a dated addendum / erratum or corrected copy with an official stamp while preserving the record audit trail.',
      'Check that downstream copies (lab reports, discharge summary, referral note, PM-JAY card) are updated consistently where needed.',
      'If your request is ignored or refused without a written reason, escalate through the Facility GRO / Medical Superintendent or state grievance portal.',
    ],
    documentsToPrepareOffline: [
      'Copy of the hospital slip, discharge summary, or report containing the error (bring offline to counter)',
      'Accepted official proof supporting the corrected demographic value (verify accepted list with the hospital)',
      'Written correction application noting only the field to be corrected and desired wording',
      'Acknowledgement receipt after submission showing date and diary number',
    ],
    expectedFields: [
      { id: 'dc_original_ref', field: 'Cross-reference to the original document and issue date', required: true, checkHint: 'Links the correction cleanly to the underlying record.' },
      { id: 'dc_exact_field', field: 'Exact administrative field changed (name / DoB / sex / address / contact)', required: true, checkHint: 'Should clearly distinguish what was changed.' },
      { id: 'dc_old_new', field: 'Prior entry and corrected entry clearly shown', required: true, checkHint: 'Maintains a transparent audit trail instead of silent overwriting.' },
      { id: 'dc_addendum_mark', field: 'Marked as "Corrected Copy / Dated Addendum / Erratum"', required: true, checkHint: 'Clinical notes and original timestamps must remain preserved for safety.' },
      { id: 'dc_authority_sign', field: 'Authorized Medical Records Officer / unit counter-signature & stamp', required: true, checkHint: 'Prevents rejection at scheme, passport, insurance, or referral counters.' },
      { id: 'dc_sync_check', field: 'Confirmation whether linked HMIS / ABHA / scheme record was also updated', required: false, checkHint: 'Prevents old spelling from reappearing on future visit printouts.' },
    ],
    doesNotCover:
      'Does not alter clinical diagnoses, treatment histories, or medico-legal findings, does not update UIDAI/Aadhaar directly, and does not guarantee legal acceptance of a corrected record.',
  },
]);

export const DEMOGRAPHIC_CORRECTION_FIELDS = Object.freeze([
  { id: 'name_spelling', label: 'Name spelling / initials', scope: 'clerical_addendum', note: 'Usually verified against official photo ID proof accepted by the hospital.' },
  { id: 'age_dob', label: 'Age / Date of Birth', scope: 'clerical_addendum', note: 'Check birth proof or official ID requirement; may require Medical Superintendent sign-off on finalized inpatient summaries.' },
  { id: 'gender', label: 'Gender marker', scope: 'clerical_addendum', note: 'Confirm accepted documentary/self-declaration procedure directly with the facility.' },
  { id: 'address_contact', label: 'Address / Mobile number', scope: 'clerical_addendum', note: 'Affects OTP access for ORS / e-Hospital portals once updated in HMIS.' },
  { id: 'relation_label', label: 'Relative / Guardian / S/o, D/o, W/o label', scope: 'clerical_addendum', note: 'Keep family details off public exports; update directly at the hospital desk.' },
  { id: 'clinical_opinion', label: 'Diagnosis / Clinical finding (NOT a demographic error)', scope: 'clinical_review_required', note: 'Cannot be changed at a registration/clerical counter. Request a documented medical review or addendum from the treating unit.' },
]);

export const REQUESTER_ROLES = Object.freeze([
  {
    id: 'patient_self',
    label: 'Adult Patient (Self)',
    assumesAuthority: false,
    guidance:
      'Competent adult requesting their own records or demographic correction. Facilities still verify identity directly using their published process.',
    askFacility: [
      'Which photo ID proof is accepted at the MRD / registration counter?',
      'Is an OPD slip or discharge token needed to locate the file?',
      'What written acknowledgement slip will be issued on submission?',
    ],
    caution: 'This guide does not verify identity or guarantee immediate release.',
  },
  {
    id: 'minor_parent_guardian',
    label: 'Parent / Legal Guardian (Minor <18)',
    assumesAuthority: false,
    guidance:
      'Requests involving a minor require confirming accepted parent/guardian authority directly with the facility. Accompaniment alone does not establish authority.',
    askFacility: [
      'Which relationship or legal-guardianship proof does the hospital accept?',
      'Are separate confidentiality steps applied to sensitive adolescent records?',
      'Who must sign the official correction or copy request form?',
    ],
    caution: 'Never assume a relative’s presence establishes legal guardianship or access rights.',
  },
  {
    id: 'authorized_representative',
    label: 'Authorized Representative (Adult Patient)',
    assumesAuthority: false,
    guidance:
      'A caregiver, relative, or representative requesting on behalf of an adult patient must confirm accepted consent or incapacity documentation with the facility.',
    askFacility: [
      'Does the hospital require a signed authorization letter, specific consent form, or witness?',
      'What procedure applies if the patient cannot currently give consent?',
      'Which ID proofs are required for both patient and representative?',
    ],
    caution: 'Family status or caregiving alone is not assumed to authorize disclosure.',
  },
  {
    id: 'deceased_next_of_kin',
    label: 'Next of Kin / Legal Heir (Deceased Patient)',
    assumesAuthority: false,
    guidance:
      'Release of a deceased patient’s records or death summary follows hospital policy and applicable law. Medico-legal/post-mortem records often follow separate authorities.',
    askFacility: [
      'Which proof of death and legal-heir/authority document does the facility accept?',
      'Is the case treated as non-MLC (routine MRD) or MLC/post-mortem (separate authority)?',
      'What is the official written procedure and expected timeline for review?',
    ],
    caution: 'This guide does not determine legal heirship or post-mortem record eligibility.',
  },
]);

export const FACILITY_TIERS = Object.freeze([
  {
    id: 'central_autonomous',
    label: 'Central Govt. / Autonomous Tertiary Hospital',
    hint: 'e.g., Central institutes / MoHFW hospitals. Often integrated with ORS/e-Hospital; central RTI and CPGRAMS generally apply.',
    rtiHint: 'Central RTI portal (rtionline.gov.in) generally applies to covered central public authorities.',
    sourceIds: ['mohfw-portal', 'ors-portal', 'cpgrams-portal', 'rti-online'],
  },
  {
    id: 'state_medical_college',
    label: 'State Medical College / Teaching Hospital',
    hint: 'Managed by State Medical Education / Health Dept. Separate MRD archive and department labs are common.',
    rtiHint: 'Use the respective State RTI rules/portal rather than the central RTI portal.',
    sourceIds: ['nmc-ethics-2002', 'mohfw-charter', 'ehospital-portal'],
  },
  {
    id: 'district_hospital',
    label: 'District / Sub-District Hospital',
    hint: 'Typically overseen by Civil Surgeon / Chief Medical Officer (CMO) / Medical Superintendent.',
    rtiHint: 'Use the respective State RTI mechanism or written PIO request.',
    sourceIds: ['nmc-ethics-2002', 'mohfw-charter', 'clinical-establishments-portal'],
  },
  {
    id: 'chc_phc',
    label: 'Community Health Centre (CHC) / Primary Health Centre (PHC)',
    hint: 'Smaller record rooms; inpatient summaries may be simpler and specialized labs/radiology are often referred out to district hospitals.',
    rtiHint: 'Check with the Block Medical Officer / District CMO for the designated PIO.',
    sourceIds: ['mohfw-charter', 'abdm-portal'],
  },
  {
    id: 'municipal_hospital',
    label: 'Municipal / Urban Local Body Hospital',
    hint: 'Operated by Municipal Corporation / local health wing; confirm grievance and RTI authorities locally.',
    rtiHint: 'Designated municipal/local-body PIO applies — confirm locally.',
    sourceIds: ['mohfw-charter', 'nmc-ethics-2002'],
  },
]);

export const DEPARTMENTS = Object.freeze([
  { id: 'general_inpatient', label: 'General Medicine / Inpatient Ward', custodianNote: 'Discharge summary drafted by treating ward unit; older duplicates move to MRD.' },
  { id: 'surgery_ortho', label: 'Surgery / Orthopaedics / OT', custodianNote: 'Ask whether operative notes and implant batch stickers are included alongside discharge summary.' },
  { id: 'maternity_paediatrics', label: 'Maternity / Paediatrics / NICU', custodianNote: 'Separate maternal and newborn record references may apply; check birth-event slip accuracy separately.' },
  { id: 'emergency_trauma', label: 'Emergency / Casualty / Trauma', custodianNote: 'Distinguish immediate stabilization/referral sheets from MLC police/court documentation.' },
  { id: 'laboratory_pathology', label: 'Central Laboratory / Pathology / Microbiology', custodianNote: 'Confirm whether outsourced panels or biopsy slides/reports have separate release windows.' },
  { id: 'radiology_imaging', label: 'Radiology / Imaging (X-ray, USG, CT, MRI)', custodianNote: 'Verify separately whether written report PDFs and films/DICOM CDs follow different fees.' },
  { id: 'opd_registration', label: 'OPD / Registration Counter', custodianNote: 'Primary counter for demographic errors on visit slips and registered mobile OTP updates.' },
  { id: 'mrd', label: 'Medical Records Department (MRD)', custodianNote: 'Central archive for post-discharge inpatient files, duplicate summaries, and formal copy acknowledgements.' },
]);

export const STATE_PROFILES = Object.freeze([
  {
    id: 'all_india',
    name: 'All India (National Baseline)',
    code: 'IN',
    healthPortalSourceIds: ['mohfw-portal', 'clinical-establishments-portal', 'ors-portal', 'abdm-portal'],
    grievancePortalSourceIds: ['cpgrams-portal', 'nhrc-portal', 'rti-online'],
    localNote:
      'National regulations (NMC 2002) and MoHFW Charter are shown as baseline guidance. Select a state for state health portals, or keep this baseline if your state is not listed.',
    ceaNote: 'Verify whether your state has adopted the central Clinical Establishments Act, 2010 or follows its own state statute.',
  },
  {
    id: 'maharashtra',
    name: 'Maharashtra',
    code: 'MH',
    healthPortalSourceIds: ['state-mh-phd', 'mohfw-charter'],
    grievancePortalSourceIds: ['cpgrams-portal', 'nhrc-portal'],
    localNote:
      'Confirm state-level public hospital MRD copy fees, citizen charter hours, and Maharashtra State Medical Council / State RTI procedures directly on official state portals.',
    ceaNote: 'Confirm applicable state clinical establishment / nursing-home statute and public hospital directorate rules locally.',
  },
  {
    id: 'karnataka',
    name: 'Karnataka',
    code: 'KA',
    healthPortalSourceIds: ['state-ka-hfw', 'mohfw-charter'],
    grievancePortalSourceIds: ['cpgrams-portal', 'nhrc-portal'],
    localNote:
      'Karnataka maintains state-specific health portals and medical education hospital desks. Confirm MRD and demographic correction procedures directly with the hospital.',
    ceaNote: 'Check Karnataka-specific establishment registration rules alongside the national Charter.',
  },
  {
    id: 'tamil_nadu',
    name: 'Tamil Nadu',
    code: 'TN',
    healthPortalSourceIds: ['state-tn-health', 'mohfw-charter'],
    grievancePortalSourceIds: ['cpgrams-portal', 'nhrc-portal'],
    localNote:
      'Confirm whether the hospital falls under DMS, DME, or DPH for directing MRD delays or demographic addendum requests.',
    ceaNote: 'Check Tamil Nadu-specific clinical establishment rules on official state portals.',
  },
  {
    id: 'kerala',
    name: 'Kerala',
    code: 'KL',
    healthPortalSourceIds: ['state-kl-dhs', 'state-kl-ehealth', 'mohfw-charter'],
    grievancePortalSourceIds: ['cpgrams-portal', 'nhrc-portal'],
    localNote:
      'For e-Health onboarded facilities, ask whether digital discharge/lab copies appear in the e-Health portal; non-onboarded units use physical MRD counters.',
    ceaNote: 'Check Kerala-specific clinical establishment legislation and hospital grievance officers locally.',
  },
  {
    id: 'delhi',
    name: 'NCT of Delhi',
    code: 'DL',
    healthPortalSourceIds: ['state-dl-health', 'ors-portal', 'mohfw-charter'],
    grievancePortalSourceIds: ['cpgrams-portal', 'rti-online', 'nhrc-portal'],
    localNote:
      'Check hospital ownership first: GNCTD, Central Government (e.g., autonomous institutes), and Municipal hospitals follow separate MRD and RTI authorities.',
    ceaNote: 'Confirm whether central, GNCTD, or municipal oversight applies to the selected hospital.',
  },
  {
    id: 'uttar_pradesh',
    name: 'Uttar Pradesh',
    code: 'UP',
    healthPortalSourceIds: ['ehospital-portal', 'mohfw-charter'],
    grievancePortalSourceIds: ['state-up-jansunwai', 'nhrc-portal'],
    localNote:
      'State hospital delays can be escalated through the district CMO / Medical Superintendent and Uttar Pradesh Jansunwai (IGRS). Confirm exact hospital counter rules locally.',
    ceaNote: 'Verify current state adoption and district registering authority status directly.',
  },
  {
    id: 'rajasthan',
    name: 'Rajasthan',
    code: 'RJ',
    healthPortalSourceIds: ['state-rj-rajswasthya', 'mohfw-charter'],
    grievancePortalSourceIds: ['state-rj-sampark', 'nhrc-portal'],
    localNote:
      'State hospital delays and demographic correction disputes can be referenced on Rajasthan Sampark (181) after documenting written facility follow-ups.',
    ceaNote: 'Confirm applicable state rules and hospital scheme desk instructions locally.',
  },
  {
    id: 'other',
    name: 'Other State / UT (General Fallback)',
    code: 'XX',
    healthPortalSourceIds: ['mohfw-portal', 'clinical-establishments-portal', 'ors-portal', 'abdm-portal'],
    grievancePortalSourceIds: ['cpgrams-portal', 'nhrc-portal'],
    localNote:
      'Your selected state/UT does not have a dedicated state profile in this guide yet. National baseline sources apply; verify state health department, State RTI, and State Medical Council contacts locally.',
    ceaNote: 'Do not assume central Act adoption without checking the MoHFW portal or state health website.',
  },
]);

/**
 * District context profiles — intentionally synthetic/illustrative so no real facility phone,
 * officer name, or unpublished ward policy is fabricated.
 */
export const DISTRICT_PROFILES = Object.freeze([
  { id: 'general_district', stateId: 'all_india', name: 'Any / Unlisted District (General Guidance)', isSyntheticSample: false, note: 'Use your district hospital / Civil Surgeon / CMO official noticeboard to confirm desk timings, fee schedule, and local PIO.' },
  { id: 'mh_pune_demo', stateId: 'maharashtra', name: 'Pune (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — confirm actual MRD hours, copy fee, and Civil Surgeon desk on the hospital’s official website.' },
  { id: 'mh_nagpur_demo', stateId: 'maharashtra', name: 'Nagpur (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — verify whether medical-college or district-hospital MRD holds your file.' },
  { id: 'ka_bengaluru_demo', stateId: 'karnataka', name: 'Bengaluru Urban (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — autonomous institutes and state hospitals use separate MRD desks.' },
  { id: 'tn_chennai_demo', stateId: 'tamil_nadu', name: 'Chennai (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — confirm DME/DMS/GCC hospital ownership before escalating.' },
  { id: 'kl_ernakulam_demo', stateId: 'kerala', name: 'Ernakulam (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — verify e-Health onboarding status before assuming online download.' },
  { id: 'dl_central_demo', stateId: 'delhi', name: 'Central Delhi (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — confirm whether facility is Central, GNCTD, or Municipal.' },
  { id: 'up_lucknow_demo', stateId: 'uttar_pradesh', name: 'Lucknow (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — use Jansunwai (IGRS) only after keeping a written facility request acknowledgement.' },
  { id: 'rj_jaipur_demo', stateId: 'rajasthan', name: 'Jaipur (Illustrative District Context)', isSyntheticSample: true, note: 'Synthetic example profile — use Rajasthan Sampark (181) for unresolved administrative delays.' },
]);

export const GRIEVANCE_LADDER = Object.freeze([
  {
    step: 1,
    authority: 'Treating Ward Unit / Lab or Radiology Desk / Registration Counter',
    whenToUse: 'Immediately when a page is missing, a report is unsigned, a demographic spelling error is noticed, or handover is delayed.',
    action: 'Politely point out the specific missing field/page (without sharing documents with unofficial apps) and request a stamped acknowledgement or dated addendum.',
    prepare: 'Visit/discharge date, list of missing fields/pages, original slip shown offline.',
    sourceIds: ['mohfw-charter'],
    eligibilityCaveat: 'First administrative step — not a formal legal complaint.',
  },
  {
    step: 2,
    authority: 'Medical Records Department (MRD) Officer / Public Relations Officer (PRO)',
    whenToUse: 'If the ward/lab refers you elsewhere, claims custody moved, or issues a partial copy without explanation.',
    action: 'Submit a concise written request specifying the record category, approximate dates, and exact missing item. Ask for a diary/token number.',
    prepare: 'Written request note, copy of prior acknowledgement slip, ID/authority proof confirmed with MRD.',
    sourceIds: ['nmc-ethics-2002', 'mohfw-charter'],
    eligibilityCaveat: 'Record custody and copy-fee exemptions depend on the facility’s published rules.',
  },
  {
    step: 3,
    authority: 'Medical Superintendent / Hospital Grievance Redressal Officer (GRO)',
    whenToUse: 'If the request remains unanswered beyond the facility’s stated timeline (or 72 hours where NMC Reg. 1.3.2 applies to indoor-patient records).',
    action: 'Send or submit a dated follow-up referencing your diary number and prior attempts (keep personal/clinical details strictly minimal).',
    prepare: 'Timeline log of prior requests, diary number, specific administrative remedy sought (copy / addendum / written reason).',
    sourceIds: ['nmc-ethics-2002', 'nmc-2023-abeyance', 'dpdp-meity'],
    eligibilityCaveat: 'This guide does not determine whether a legal breach occurred or guarantee a deadline ruling.',
  },
  {
    step: 4,
    authority: 'District CMO / Civil Surgeon / State Health Department Grievance Portal',
    whenToUse: 'When hospital-level escalation stalls or refuses records/corrections without written justification.',
    action: 'Route a concise administrative complaint through the state’s official grievance portal or designated district health office. Use PM-JAY (14555) only if tied to a PM-JAY claim.',
    prepare: 'Facility name, dates, acknowledgement numbers (do not attach full clinical files unless the official portal securely requests them).',
    sourceIds: ['cpgrams-portal', 'state-up-jansunwai', 'state-rj-sampark', 'pmjay-portal'],
    eligibilityCaveat: 'Availability of state portals varies by ownership (Central vs. State vs. Municipal).',
  },
  {
    step: 5,
    authority: 'Statutory & Oversight Channels (RTI / State Medical Council / NHRC / NCH)',
    whenToUse: 'If routine health-department escalation fails or written reasons remain denied.',
    action:
      'Public hospitals are public authorities — RTI (central rtionline.gov.in or state equivalent) can request your own records/status (note Sec. 8(1)(j) privacy review for third-party records). Professional-conduct questions go to the relevant State Medical Council / NMC. Human-rights concerns may be reviewed on nhrc.nic.in (14433).',
    prepare: 'Complete written trail of earlier requests, diary references, and dates. Consult official instructions for jurisdiction and fees.',
    sourceIds: ['rti-online', 'nmc-ethics-2002', 'nhrc-portal', 'nch-portal', 'clinical-establishments-portal'],
    eligibilityCaveat:
      'This guide does NOT certify eligibility for RTI exemptions, NMC misconduct proceedings, NHRC complaints, or Consumer Helpline cases (free public treatment rules vary).',
  },
]);

export const DRAFT_STATUS_OPTIONS = Object.freeze([
  { id: 'preparing', label: 'Preparing checklist' },
  { id: 'submitted_offline', label: 'Submitted offline at hospital counter' },
  { id: 'awaiting_ack', label: 'Awaiting acknowledgement slip' },
  { id: 'partial_copy_received', label: 'Partial copy received (missing pages/fields)' },
  { id: 'delayed', label: 'Delayed — past stated timeline' },
  { id: 'escalated', label: 'Escalated to GRO / MS / official portal' },
  { id: 'resolved', label: 'Resolved — copies / correction verified' },
]);

/**
 * Fictional sample scenarios strictly free of real personal data, phone numbers,
 * UHIDs, Aadhaar/ABHA numbers, or clinical findings.
 */
export const SYNTHETIC_SAMPLE_SCENARIOS = Object.freeze([
  {
    id: 'sample_missing_discharge_page',
    isSyntheticSample: true,
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    title: 'Sample A — Missing continuation page on discharge summary',
    summary: 'Illustrates checking pagination and following up with MRD using a synthetic ward label.',
    draft: {
      serviceTypeId: 'discharge_summary',
      stateId: 'maharashtra',
      districtId: 'mh_pune_demo',
      facilityTierId: 'district_hospital',
      departmentId: 'general_inpatient',
      requesterRoleId: 'patient_self',
      statusId: 'partial_copy_received',
      referenceAlias: 'DEMO-WARD-A',
      facilityLabel: 'Sample District Hospital (Fictional)',
      eventDate: '2026-12-10',
      requestDate: '2026-12-14',
      checkedFieldIds: ['ds_facility', 'ds_dates', 'ds_demographics', 'ds_signoff'],
      localNote: 'Example note: page 2 of 2 appears missing; ask MRD desk for complete copy.',
    },
  },
  {
    id: 'sample_pending_lab_report',
    isSyntheticSample: true,
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    title: 'Sample B — Checking pending lab report & ORS portal option',
    summary: 'Shows separating provisional printouts from final signed investigation reports.',
    draft: {
      serviceTypeId: 'investigation_report',
      stateId: 'delhi',
      districtId: 'dl_central_demo',
      facilityTierId: 'central_autonomous',
      departmentId: 'laboratory_pathology',
      requesterRoleId: 'authorized_representative',
      statusId: 'awaiting_ack',
      referenceAlias: 'DEMO-LAB-B',
      facilityLabel: 'Sample Central Institute (Fictional)',
      eventDate: '2026-12-18',
      requestDate: '2026-12-20',
      checkedFieldIds: ['ir_lab_identity', 'ir_dates'],
      localNote: 'Example note: confirm whether final signed report is ready at counter or ORS.',
    },
  },
  {
    id: 'sample_demographic_spelling',
    isSyntheticSample: true,
    dataLayer: DATA_LAYERS.SYNTHETIC_SAMPLE,
    title: 'Sample C — Requesting a dated addendum for a spelling error',
    summary: 'Demonstrates clerical correction workflow without altering clinical notes.',
    draft: {
      serviceTypeId: 'demographic_correction',
      stateId: 'uttar_pradesh',
      districtId: 'up_lucknow_demo',
      facilityTierId: 'state_medical_college',
      departmentId: 'opd_registration',
      requesterRoleId: 'minor_parent_guardian',
      statusId: 'preparing',
      referenceAlias: 'DEMO-CORR-C',
      facilityLabel: 'Sample Medical College (Fictional)',
      eventDate: '2026-12-05',
      requestDate: '2026-12-22',
      correctionFieldId: 'name_spelling',
      correctionFieldNote: 'Clerical spelling mismatch on registration slip (keep real names offline).',
      checkedFieldIds: ['dc_original_ref', 'dc_exact_field'],
      localNote: 'Example note: ask registration desk what ID/authority proof is accepted.',
    },
  },
]);
