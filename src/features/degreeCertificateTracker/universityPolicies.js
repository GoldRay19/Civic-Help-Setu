/**
 * Separate, versioned public university policy summaries for Issue #5483:
 * Public University Degree Certificate Dispatch and Duplicate Issuance Escalation Tracker.
 *
 * Important:
 * - Each university policy is maintained as an independent, versioned record so rules
 *   from one institution are never silently applied to another.
 * - No policy guarantees issuance or dispatch timelines. Graduates must verify the
 *   latest fee schedule, required documents, and timelines directly from the university's
 *   official registrar or examination branch notification.
 * - Only official university/regulator payment channels are referenced; unofficial or
 *   intermediary payment instructions are never accepted.
 */

export const POLICY_CATALOG_VERSION = '2026.1.0';

export const NON_GUARANTEE_NOTICE =
  'This tracker does not guarantee certificate issuance, verification, correction, or postal dispatch timelines. Actual processing depends on the university examination branch, convocation schedule, verification queue, and postal service.';

export const PAYMENT_SAFETY_NOTICE =
  'Use only official university portals, designated bank challans, or authorized university counters published on the university domain. Never accept personal UPI IDs, chat-app payment links, agent/middleman fees, or "fast-track guarantee" payment instructions.';

export const PRIVACY_NOTICE =
  'Do not enter passwords, OTPs, PINs, CVVs, Aadhaar/PAN numbers, bank account numbers, or raw identity documents. Record only application metadata, dates, official reference numbers, and proof availability checkboxes.';

export const DOCUMENT_DISTINCTIONS = Object.freeze([
  {
    id: 'provisional_certificate',
    name: 'Provisional Certificate',
    shortLabel: 'Provisional',
    purpose:
      'Temporary proof that you have passed the programme examinations and qualified for the degree while the final degree certificate is pending convocation or printing.',
    issuedBy: 'University Examination Branch (sometimes released via college after university approval)',
    prerequisite: 'Final result publication / consolidated marksheet.',
    replacesOriginalDegree: false,
    commonUse: 'Interim employment onboarding, higher-education admission, or fellowship documentation before convocation.',
    commonConfusion:
      'Often mistaken for the final degree certificate; many employers and foreign credential evaluators ask for the original degree once conferred.',
  },
  {
    id: 'degree_certificate',
    name: 'Degree Certificate (Original)',
    shortLabel: 'Original Degree',
    purpose:
      'Permanent official parchment/certificate conferred by the university senate/authority formally awarding the academic degree.',
    issuedBy: 'University Registrar / Controller of Examinations (under university seal and convocation authorization)',
    prerequisite: 'Result publication, eligibility verification, convocation registration or in-absentia application (as per university rule), and clearance of dues.',
    replacesOriginalDegree: true,
    commonUse: 'Permanent academic record, statutory verification, higher studies abroad, government appointments, and licensing.',
    commonConfusion:
      'Expected immediately upon result declaration; in many public universities, issuance follows formal convocation approval or a separate degree-in-absentia notification.',
  },
  {
    id: 'transcript',
    name: 'Official Academic Transcript',
    shortLabel: 'Transcript',
    purpose:
      'Consolidated, university-authenticated record listing courses/subjects, credits, grades/marks, and examination sessions across semesters/years.',
    issuedBy: 'University Examination Branch (often issued in sealed, attested envelopes where required)',
    prerequisite: 'All semester/year marksheets and prescribed transcript application/fee.',
    replacesOriginalDegree: false,
    commonUse: 'Higher education admissions, credit evaluation, overseas licensing, and employer background checks.',
    commonConfusion:
      'Does not substitute for the degree certificate itself; it details academic performance rather than formally conferring the degree.',
  },
  {
    id: 'duplicate_issuance',
    name: 'Duplicate Degree Certificate',
    shortLabel: 'Duplicate Degree',
    purpose:
      'Re-issued copy marked "DUPLICATE" when an already-conferred original degree certificate is lost, destroyed, or irreversibly damaged.',
    issuedBy: 'University Registrar / Controller of Examinations after verification and statutory formalities',
    prerequisite: 'Prior degree issuance record plus university-specific supporting proof (such as an affidavit, police loss report/FIR, or public notice ONLY if required by the current university policy).',
    replacesOriginalDegree: false,
    commonUse: 'Replacement proof after documented loss or destruction of the original degree certificate.',
    commonConfusion:
      'Not used for first-time pending issuance or name spelling corrections. Name correction on an existing certificate is a separate correction/re-issue workflow.',
  },
]);

export const NATIONAL_ESCALATION_LINKS = Object.freeze([
  {
    label: 'UGC e-Samadhaan Portal (Official Student Grievance Redressal)',
    url: 'https://samadhaan.ugc.ac.in/',
    scope: 'Recognized universities across India',
  },
  {
    label: 'CPGRAMS (Centralized Public Grievance Redress and Monitoring System)',
    url: 'https://pgportal.gov.in/',
    scope: 'Central universities and public institutions under Government of India',
  },
  {
    label: 'DigiLocker (Official Digital Document Wallet)',
    url: 'https://www.digilocker.gov.in/',
    scope: 'Check whether the university has published digitally signed awards',
  },
  {
    label: 'National Academic Depository (NAD)',
    url: 'https://nad.gov.in/',
    scope: 'University academic award digitization reference',
  },
  {
    label: 'University Grants Commission (UGC)',
    url: 'https://www.ugc.gov.in/',
    scope: 'Official regulations and higher-education notices',
  },
]);

const DEFAULT_PATH_NOTES = Object.freeze({
  standard_issuance: {
    summary: 'Follow the published first-time degree issuance flow after final results are declared.',
    extraProofRule: 'Confirm convocation notification or in-absentia option directly with the examination branch.',
  },
  convocation_delay: {
    summary: 'If convocation is postponed or pending, request official status and check whether a provisional certificate or bona-fide letter can bridge interim needs.',
    extraProofRule: 'Record the latest official convocation notice date; do not rely on verbal date estimates.',
  },
  returned_mail: {
    summary: 'Track the postal article status, verify the exact return reason, confirm the delivery address on record, and apply for official re-dispatch only through university channels.',
    extraProofRule: 'Keep the postal tracking snapshot showing return-to-sender status and any official re-dispatch fee receipt.',
  },
  duplicate_issuance: {
    summary: 'Use the duplicate-degree procedure only if the original degree was previously issued and is lost, destroyed, or damaged.',
    extraProofRule: 'Attach university-specified supporting proofs (only where required by the published policy — do not assume identical requirements across universities).',
  },
  name_correction: {
    summary: 'Treat name spelling or record mismatch separately from lost-document/duplicate requests. Request correction of underlying examination records before requesting a revised degree certificate.',
    extraProofRule: 'Keep secondary/senior-secondary or admission-record spelling proof and the exact mismatch description ready.',
  },
  lost_document: {
    summary: 'Treat loss or theft of an issued degree certificate separately from name correction. Check whether the university mandates an FIR/non-traceable report, affidavit, or newspaper notice.',
    extraProofRule: 'Confirm whether any FIR, affidavit, or public notice is currently required by the issuing university before incurring costs.',
  },
});

export const UNIVERSITY_POLICIES = Object.freeze([
  {
    id: 'sppu',
    name: 'Savitribai Phule Pune University (SPPU)',
    shortName: 'SPPU',
    type: 'state_public',
    state: 'Maharashtra',
    policyVersion: '2026.2',
    effectiveDate: '2026-01-15',
    lastReviewedDate: '2026-06-10',
    verificationStatus: 'reference_summary_verify_official',
    policyHistory: [
      {
        version: '2026.2',
        date: '2026-01-15',
        note: 'Clarified affiliated-college forwarding endorsement and DigiLocker/online convocation portal cross-check.',
      },
      {
        version: '2025.1',
        date: '2025-02-01',
        note: 'Initial structured summary for convocation, returned dispatch, duplicate, and correction routes.',
      },
    ],
    supportsAffiliatedColleges: true,
    routingNote:
      'For affiliated colleges, verify whether the college must endorse or forward the convocation/correction/duplicate application before the SPPU Examination & Evaluation Board processes it.',
    convocationPolicy:
      'Degrees are processed against published convocation cycles; confirm the current convocation notification and in-absentia/post-convocation notice on the official portal. No fixed dispatch date is guaranteed.',
    dispatchModes: ['speed_post', 'in_person_collection', 'college_forwarding', 'digilocker_digital'],
    officialPaymentChannels:
      'Official SPPU online convocation/student portal payment gateway or university-authorized challan/receipt only.',
    unofficialPaymentWarnings: [
      'Do not pay individual clerks, couriers, or third-party cafes promising expedited printing or seal clearance.',
      'Re-dispatch or duplicate fees must always carry an official SPPU receipt/transaction reference.',
    ],
    officialLinks: {
      registrarUrl: 'https://www.unipune.ac.in/',
      examBranchUrl: 'https://www.unipune.ac.in/university_files/examination.htm',
      grievanceUrl: 'https://www.unipune.ac.in/',
      ugcESamadhaanUrl: 'https://samadhaan.ugc.ac.in/',
      digilockerUrl: 'https://www.digilocker.gov.in/',
    },
    pathRules: {
      ...DEFAULT_PATH_NOTES,
      name_correction: {
        summary:
          'Submit a separate name/record correction request referencing SSC/HSC/qualifying proof and final marksheets through the affiliated college (if applicable) to the SPPU Examination Board before requesting a revised degree.',
        extraProofRule:
          'Verify current correction fee and required attestation directly from SPPU Examination Board circular v2026.2 or newer.',
      },
      lost_document: {
        summary:
          'Follow the separate Duplicate Degree Certificate application flow. Check the latest SPPU notice on whether a police complaint/FIR copy, notarized affidavit, or indemnity bond is required for your issuance year.',
        extraProofRule: 'Do not confuse duplicate-degree filing with first-time pending convocation issuance.',
      },
    },
  },
  {
    id: 'university_of_mumbai',
    name: 'University of Mumbai',
    shortName: 'MU',
    type: 'state_public',
    state: 'Maharashtra',
    policyVersion: '2026.1',
    effectiveDate: '2026-01-20',
    lastReviewedDate: '2026-06-12',
    verificationStatus: 'reference_summary_verify_official',
    policyHistory: [
      {
        version: '2026.1',
        date: '2026-01-20',
        note: 'Documented separate handling of affiliated college distribution versus university convocation section dispatch.',
      },
    ],
    supportsAffiliatedColleges: true,
    routingNote:
      'Many affiliated colleges receive conferred degree certificates in batches for student collection; verify whether your degree was forwarded to your college before filing a university dispatch grievance.',
    convocationPolicy:
      'Check the latest Board of Examinations and Evaluation (BoEE) convocation notice. Batch handovers to colleges and postal dispatches vary by faculty and cycle; no guaranteed timeline applies.',
    dispatchModes: ['college_forwarding', 'in_person_collection', 'speed_post', 'registered_post'],
    officialPaymentChannels:
      'Official University of Mumbai portal payment gateway or designated university cash counter/bank receipt only.',
    unofficialPaymentWarnings: [
      'Avoid informal agents offering direct collection from the Examination House for an extra charge.',
      'Only submit re-dispatch or duplicate fees against an official University of Mumbai notice and receipt.',
    ],
    officialLinks: {
      registrarUrl: 'https://mu.ac.in/',
      examBranchUrl: 'https://mu.ac.in/examination',
      grievanceUrl: 'https://mu.ac.in/',
      ugcESamadhaanUrl: 'https://samadhaan.ugc.ac.in/',
      digilockerUrl: 'https://www.digilocker.gov.in/',
    },
    pathRules: {
      ...DEFAULT_PATH_NOTES,
      returned_mail: {
        summary:
          'Confirm with the Convocation Section whether the parcel was returned undelivered or redirected to the affiliated college. Keep tracking logs before requesting re-dispatch.',
        extraProofRule: 'Confirm exact postal address format and official re-dispatch instruction from BoEE.',
      },
    },
  },
  {
    id: 'delhi_university',
    name: 'University of Delhi (DU)',
    shortName: 'DU',
    type: 'central',
    state: 'Delhi',
    policyVersion: '2026.2',
    effectiveDate: '2026-02-05',
    lastReviewedDate: '2026-06-15',
    verificationStatus: 'reference_summary_verify_official',
    policyHistory: [
      {
        version: '2026.2',
        date: '2026-02-05',
        note: 'Added note distinguishing digital degree availability, college-collected degrees, and Examination Branch duplicate filings.',
      },
      {
        version: '2025.1',
        date: '2025-03-10',
        note: 'Initial DU central-university policy summary.',
      },
    ],
    supportsAffiliatedColleges: true,
    routingNote:
      'Constituent/affiliated colleges often handle verification and forwarding of correction or duplicate-degree forms to the Examination Branch; verify whether collection is at your college or North/South Campus.',
    convocationPolicy:
      'Degree issuance aligns with DU convocation notifications; confirm digital degree availability separately where published. Do not assume an unannounced dispatch date.',
    dispatchModes: ['in_person_collection', 'college_forwarding', 'speed_post', 'digilocker_digital'],
    officialPaymentChannels:
      'Official DU Examination Branch portal receipt/e-payment only.',
    unofficialPaymentWarnings: [
      'Never send fees via personal UPI or courier agents claiming priority degree printing.',
      'For central-university grievances after Examination Branch escalation, use official UGC e-Samadhaan or CPGRAMS.',
    ],
    officialLinks: {
      registrarUrl: 'https://www.du.ac.in/',
      examBranchUrl: 'https://exam.du.ac.in/',
      grievanceUrl: 'https://www.du.ac.in/',
      ugcESamadhaanUrl: 'https://samadhaan.ugc.ac.in/',
      digilockerUrl: 'https://www.digilocker.gov.in/',
    },
    pathRules: {
      ...DEFAULT_PATH_NOTES,
      duplicate_issuance: {
        summary:
          'File through the DU Examination Branch duplicate-degree process after checking the latest notification on supporting affidavit, loss report, and fee receipt requirements.',
        extraProofRule: 'Confirm the exact current document checklist on exam.du.ac.in before notarizing affidavits.',
      },
    },
  },
  {
    id: 'anna_university',
    name: 'Anna University',
    shortName: 'AU',
    type: 'state_technical',
    state: 'Tamil Nadu',
    policyVersion: '2026.1',
    effectiveDate: '2026-01-28',
    lastReviewedDate: '2026-06-14',
    verificationStatus: 'reference_summary_verify_official',
    policyHistory: [
      {
        version: '2026.1',
        date: '2026-01-28',
        note: 'Separated affiliated engineering-college endorsement flow from university department direct filing.',
      },
    ],
    supportsAffiliatedColleges: true,
    routingNote:
      'Affiliated engineering/architecture college graduates generally route correction, consolidated marksheet, and duplicate requests through the Principal/college office to the Controller of Examinations (CoE).',
    convocationPolicy:
      'Confirm the latest CoE convocation notification and batch handover status to affiliated colleges. Processing times vary and are never guaranteed here.',
    dispatchModes: ['college_forwarding', 'in_person_collection', 'speed_post', 'registered_post'],
    officialPaymentChannels:
      'Official Anna University CoE portal payment or demand draft/challan strictly as specified in the current CoE notification.',
    unofficialPaymentWarnings: [
      'Do not transfer money to personal accounts of intermediaries claiming to collect from the CoE counter.',
      'Keep the official acknowledgement/challan reference for every transcript, correction, or duplicate request.',
    ],
    officialLinks: {
      registrarUrl: 'https://www.annauniv.edu/',
      examBranchUrl: 'https://coe1.annauniv.edu/',
      grievanceUrl: 'https://www.annauniv.edu/',
      ugcESamadhaanUrl: 'https://samadhaan.ugc.ac.in/',
      digilockerUrl: 'https://www.digilocker.gov.in/',
    },
    pathRules: { ...DEFAULT_PATH_NOTES },
  },
  {
    id: 'bhu',
    name: 'Banaras Hindu University (BHU)',
    shortName: 'BHU',
    type: 'central',
    state: 'Uttar Pradesh',
    policyVersion: '2026.1',
    effectiveDate: '2026-02-12',
    lastReviewedDate: '2026-06-16',
    verificationStatus: 'reference_summary_verify_official',
    policyHistory: [
      {
        version: '2026.1',
        date: '2026-02-12',
        note: 'Added central-university examination branch and official grievance escalation summary.',
      },
    ],
    supportsAffiliatedColleges: true,
    routingNote:
      'Verify faculty/affiliated-college forwarding endorsement requirements with the BHU Controller of Examinations before mailing a request.',
    convocationPolicy:
      'Degree issuance and convocation distribution follow published BHU notifications. Use official portal/branch inquiries rather than estimated timelines.',
    dispatchModes: ['in_person_collection', 'speed_post', 'registered_post', 'digilocker_digital'],
    officialPaymentChannels:
      'Official BHU portal payment receipt or authorized university fee challan only.',
    unofficialPaymentWarnings: [
      'Do not pay unofficial messengers or third-party websites claiming instant BHU duplicate degrees.',
      'Escalate unresolved delays only through official Registrar / Grievance / UGC e-Samadhaan / CPGRAMS routes.',
    ],
    officialLinks: {
      registrarUrl: 'https://www.bhu.ac.in/',
      examBranchUrl: 'https://www.bhu.ac.in/',
      grievanceUrl: 'https://www.bhu.ac.in/',
      ugcESamadhaanUrl: 'https://samadhaan.ugc.ac.in/',
      digilockerUrl: 'https://www.digilocker.gov.in/',
    },
    pathRules: { ...DEFAULT_PATH_NOTES },
  },
  {
    id: 'generic_public_university',
    name: 'Other Public University (Generic Versioned Template)',
    shortName: 'Other Public Univ.',
    type: 'generic_template',
    state: 'All States / UTs',
    policyVersion: '2026.1',
    effectiveDate: '2026-01-01',
    lastReviewedDate: '2026-06-18',
    verificationStatus: 'template_verify_named_university',
    policyHistory: [
      {
        version: '2026.1',
        date: '2026-01-01',
        note: 'Generic baseline template for public universities not yet individually cataloged.',
      },
    ],
    supportsAffiliatedColleges: true,
    routingNote:
      'Rules differ sharply across public universities. Always check your named university’s latest Registrar / Controller of Examinations notice and confirm whether affiliated-college forwarding is required.',
    convocationPolicy:
      'Never assume another university’s convocation schedule, fee structure, or dispatch method applies to yours. Confirm official notices directly.',
    dispatchModes: ['speed_post', 'registered_post', 'in_person_collection', 'college_forwarding', 'digilocker_digital'],
    officialPaymentChannels:
      'Official university website payment gateway, designated bank challan, or university cash counter receipt only.',
    unofficialPaymentWarnings: [
      'Verify every fee instruction on the university’s official domain before paying.',
      'Reject any request to pay via personal phone numbers, chat apps, or unauthorized agents.',
    ],
    officialLinks: {
      registrarUrl: 'https://www.ugc.gov.in/',
      examBranchUrl: 'https://www.ugc.gov.in/',
      grievanceUrl: 'https://samadhaan.ugc.ac.in/',
      ugcESamadhaanUrl: 'https://samadhaan.ugc.ac.in/',
      digilockerUrl: 'https://www.digilocker.gov.in/',
    },
    pathRules: { ...DEFAULT_PATH_NOTES },
  },
]);

export function getUniversityPolicyById(policyId) {
  return (
    UNIVERSITY_POLICIES.find((p) => p.id === policyId) ||
    UNIVERSITY_POLICIES[UNIVERSITY_POLICIES.length - 1]
  );
}
