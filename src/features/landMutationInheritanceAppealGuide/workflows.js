/**
 * @file workflows.js
 * @description Structured decision-point options, document preparation matrix,
 * official process stages, status explanations, and fiscal-vs-title escalation
 * rules for Issue #6893.
 *
 * Notice: Statutory timelines vary across States/UTs and circulars. This file
 * never fabricates uniform day limits or guarantees outcomes.
 */

export const MATTER_OPTIONS = Object.freeze([
  {
    id: 'inheritance_undisputed',
    label: 'Inheritance / Succession (undisputed among legal heirs)',
    shortLabel: 'Undisputed inheritance',
    summary:
      'Updating land records after the recorded owner passes away when all known legal heirs agree.',
    fiscalNote:
      'Revenue mutation records inheritance for land-revenue/tax purposes only. It does not by itself extinguish undisclosed third-party title claims.',
  },
  {
    id: 'inheritance_contested_or_will',
    label: 'Inheritance with dispute, missing heir, or Will / Probate question',
    shortLabel: 'Contested inheritance / Will',
    summary:
      'Conflicting heir claims, objections by co-owners/family members, or mutation based on an unregistered/disputed Will.',
    fiscalNote:
      'Revenue officers generally cannot adjudicate complex legal title, Will validity, or disputed heirship — those belong before a competent Civil Court.',
  },
  {
    id: 'registered_sale_deed',
    label: 'Registered Sale Deed / Conveyance',
    shortLabel: 'Registered sale deed',
    summary:
      'Updating the revenue/tax record after purchasing land or property through a registered deed.',
    fiscalNote:
      'Registration records the transaction instrument, while mutation updates the fiscal Record of Rights. In several States, deed intimation triggers mutation notice automatically; verify status rather than assuming completion.',
  },
  {
    id: 'gift_partition_family_settlement',
    label: 'Gift Deed, Partition, or Family Settlement',
    shortLabel: 'Gift / Partition',
    summary:
      'Updating shares or boundaries after a registered gift deed, formal partition deed, or court-decreed family settlement.',
    fiscalNote:
      'Check whether subdivision/boundary measurement (phodi / map correction) is also required before records split cleanly.',
  },
  {
    id: 'record_error_or_missing_entry',
    label: 'Clerical Error, Name Mismatch, or Missing Mutation Entry',
    shortLabel: 'Record error / missing entry',
    summary:
      'Correcting spelling errors, wrong area/share, unimplemented mutation orders, or missing legacy entries in digitized records.',
    fiscalNote:
      'Minor clerical corrections and legacy-entry restorations use distinct State sections from fresh transfer mutations; confirm before applying.',
  },
]);

export const LAND_CONTEXT_OPTIONS = Object.freeze([
  {
    id: 'rural_agricultural',
    label: 'Rural / Agricultural revenue land',
    routingHint: 'Handled primarily by the State Revenue Department field office (Talathi / Lekhpal / Patwari / VAO / RI / Tehsildar / CO).',
    needsLocalBodyCheck: false,
  },
  {
    id: 'urban_municipal',
    label: 'Urban property inside Municipal / Corporation limits',
    routingHint: 'Usually requires municipal property-tax / Khata / assessment mutation at the Urban Local Body (ULB), separate from State land-revenue City Survey records where applicable.',
    needsLocalBodyCheck: true,
  },
  {
    id: 'urbanised_village_or_converted',
    label: 'Urbanised village, NA-converted plot, or peri-urban Gram Panchayat',
    routingHint: 'Frequently splits authority between revenue records (e.g., Bhoomi/DLRC) and Panchayat/ULB records (e.g., e-Swathu or municipal Khata). Confirm boundary notification first.',
    needsLocalBodyCheck: true,
  },
  {
    id: 'forest_tribal_scheduled',
    label: 'Scheduled / Tribal / Forest-rights / Protected land',
    routingHint: 'Special statutory restrictions on transfer, inheritance, and alienation apply under Fifth/Sixth Schedule laws, State tenancy Acts, or Forest Rights Act. Verify with District Collectorate / legal aid before filing.',
    needsLocalBodyCheck: false,
  },
  {
    id: 'cooperative_society_or_leasehold',
    label: 'Cooperative housing society, DDA / development authority, or leasehold plot',
    routingHint: 'Leasehold transfer/substitution typically involves the lessor authority (e.g., housing board, DDA, JDA, improvement trust) and society bylaws — not merely agricultural revenue mutation.',
    needsLocalBodyCheck: true,
  },
  {
    id: 'unsure',
    label: 'Not sure which land classification applies',
    routingHint: 'Verify whether the parcel carries a Rural Survey/Khasra/RTC number, City Survey / TSLR number, Gram Panchayat property ID, or Municipal Assessment ID before paying any fee.',
    needsLocalBodyCheck: true,
  },
]);

export const CASE_STATUS_OPTIONS = Object.freeze([
  {
    id: 'not_started',
    label: 'Not started yet (planning & preparation)',
    meaning: 'No mutation application or intimation has been filed yet.',
    nextStep: 'Confirm land classification and active official portal/office, collect certified copies, and check whether deed auto-intimation already created an entry.',
    urgency: 'normal',
    escalationEligible: false,
  },
  {
    id: 'pending_intake',
    label: 'Application submitted / Pending intake acknowledgement',
    meaning: 'You applied online or at a field/e-Seva counter, or a registered deed should have forwarded intimation, and no notice has been posted yet.',
    nextStep: 'Keep the dated acknowledgement number (store only masked last 4 digits here) and verify the entry on the official State portal or at the Circle/Tehsil counter.',
    urgency: 'normal',
    escalationEligible: false,
  },
  {
    id: 'notice_issued',
    label: 'Public / party notice issued (objection window active)',
    meaning: 'The revenue office has published notice to co-holders, heirs, or recorded parties before certifying or finalizing the entry.',
    nextStep: 'Confirm notice service to all necessary parties and monitor the local objection deadline on the official portal/notice board (statutory days vary by State).',
    urgency: 'watch',
    escalationEligible: false,
  },
  {
    id: 'objection_filed',
    label: 'Objection / caveat received (Takrari / contested)',
    meaning: 'An objection has been filed against the proposed mutation entry, moving it out of routine undisputed certification.',
    nextStep: 'Request a certified copy of the objection memo, note the scheduled hearing date from RCCMS/Tehsil notice board, and gather documentary evidence. Consider consulting NALSA legal aid if eligible.',
    urgency: 'high',
    escalationEligible: true,
  },
  {
    id: 'disputed_referred',
    label: 'Referred to revenue court / higher officer (disputed)',
    meaning: 'The field officer cannot decide a contested entry and has placed it on a formal revenue-court docket (e.g., Tehsildar, Naib Tehsildar, CO, or Mamlatdar court).',
    nextStep: 'Track the official case number on your State revenue-court portal (such as Vaad/RCMS) or notice board; if core title or Will validity is disputed, evaluate civil-court remedies with qualified legal counsel.',
    urgency: 'high',
    escalationEligible: true,
  },
  {
    id: 'order_passed_unupdated',
    label: 'Order passed, but online Record of Rights is still unupdated',
    meaning: 'The mutation order has been signed/certified, yet the displayed digital extract (7/12, Khatauni, RTC, Patta, Jamabandi) still shows the old name or share.',
    nextStep: 'Obtain a certified copy of the mutation order and submit a written implementation follow-up citing the order date and docket reference before filing an appeal or service-guarantee complaint.',
    urgency: 'watch',
    escalationEligible: true,
  },
  {
    id: 'rejected_or_returned',
    label: 'Returned for defect or formally rejected',
    meaning: 'Returned applications usually lack a document, map, or correct authority jurisdiction; formal rejection orders carry statutory appeal windows.',
    nextStep: 'Obtain the written defect memo or signed rejection order immediately. Fix curable defects by refiling at the right forum, or check the State statutory appeal limitation period carefully (exact days vary by State — verify on the order and Act).',
    urgency: 'high',
    escalationEligible: true,
  },
  {
    id: 'mutation_updated',
    label: 'Mutation reflected in digital Record of Rights',
    meaning: 'The updated owner/heir names and shares appear on the live Record of Rights extract.',
    nextStep: 'Verify spelling, share fraction, plot/survey number, area, and encumbrance/crop remarks. Download a certified copy if required, and separately check whether municipal/panchayat property-tax records need updating.',
    urgency: 'normal',
    escalationEligible: false,
  },
  {
    id: 'no_record_or_unavailable',
    label: 'Portal record missing, conflicting, or offline',
    meaning: 'Online search shows no matching record, portal downtime, or conflicting legacy vs new portal data.',
    nextStep: 'Do not assume your record was deleted. Cross-check alternate official mirrors flagged in this guide, check with the Village/Tehsil record room for the physical register, and save dated screenshots for local verification.',
    urgency: 'watch',
    escalationEligible: false,
  },
]);

export const DOCUMENT_LIBRARY = Object.freeze([
  {
    docId: 'current-ror-extract',
    label: 'Latest Record of Rights extract (7/12, Khatauni, RTC, Patta, Jamabandi, Khatian, or Adangal)',
    group: 'required',
    matters: ['ALL'],
    contexts: ['rural_agricultural', 'urbanised_village_or_converted', 'forest_tribal_scheduled', 'unsure'],
    note: 'Confirms current recorded holder, plot/survey number, area, and existing remarks/charges.',
    privacyTip: 'Verify you only share official extracts where required; never upload unredacted identity numbers into third-party websites.',
  },
  {
    docId: 'municipal-tax-receipt',
    label: 'Latest municipal / Gram Panchayat property-tax receipt & assessment ID',
    group: 'required',
    matters: ['ALL'],
    contexts: ['urban_municipal', 'urbanised_village_or_converted', 'cooperative_society_or_leasehold'],
    note: 'Used to match the property ID on ULB or Panchayat mutation portals (e.g., e-Swathu / Khata).',
    privacyTip: 'Store only the masked reference tail if keeping private notes here.',
  },
  {
    docId: 'application-form-affidavit',
    label: 'Prescribed State/local mutation application form & declaration (where mandated)',
    group: 'required',
    matters: ['ALL'],
    contexts: ['ALL'],
    note: 'Use only the official format downloaded from your State revenue portal, e-Seva, or local body.',
    privacyTip: 'Confirm current stamp-paper/court-fee rules locally; this guide does not publish unverified fee amounts.',
  },
  {
    docId: 'death-certificate',
    label: 'Official Death Certificate of the recorded owner',
    group: 'required',
    matters: ['inheritance_undisputed', 'inheritance_contested_or_will'],
    contexts: ['ALL'],
    note: 'Issued by the Registrar of Births and Deaths under the municipal/panchayat authority.',
    privacyTip: 'Carry original for inspection and submit copies only through the official office/portal.',
  },
  {
    docId: 'legal-heir-family-tree',
    label: 'Legal Heir / Warish / Family-tree certificate or Vanshavali (per State rule)',
    group: 'required',
    matters: ['inheritance_undisputed', 'inheritance_contested_or_will'],
    contexts: ['ALL'],
    note: 'Names all surviving Class-I / statutory heirs; terminology and issuing officer differ by State.',
    privacyTip: 'Double-check all heirs are listed accurately to reduce omission objections.',
  },
  {
    docId: 'registered-sale-deed',
    label: 'Certified copy of Registered Sale Deed / Conveyance & Index-II / EC (if used)',
    group: 'required',
    matters: ['registered_sale_deed'],
    contexts: ['ALL'],
    note: 'Ensure registration date, plot boundaries, area, and consideration match the existing record.',
    privacyTip: 'Avoid posting scanned deeds or PAN details in public forums.',
  },
  {
    docId: 'gift-partition-deed',
    label: 'Registered Gift Deed, Partition Deed, or Court Decree / Settlement',
    group: 'required',
    matters: ['gift_partition_family_settlement'],
    contexts: ['ALL'],
    note: 'For oral family settlements, check State-specific rules — many offices require registration or a civil decree.',
    privacyTip: 'Keep copies of registration endorsements and schedule of shares.',
  },
  {
    docId: 'error-proof-comparison',
    label: 'Side-by-side certified old vs current extract + supporting deed/order',
    group: 'required',
    matters: ['record_error_or_missing_entry'],
    contexts: ['ALL'],
    note: 'Clearly highlights the exact clerical typo, missing mutation order, or mismatch to correct.',
    privacyTip: 'Cross-reference plot number and entry number rather than personal banking IDs.',
  },
  {
    docId: 'will-probate-succession',
    label: 'Copy of Will, Probate / Letters of Administration / Succession Certificate (where legally required)',
    group: 'conditional',
    matters: ['inheritance_contested_or_will'],
    contexts: ['ALL'],
    note: 'Probate or court-declaration requirements vary by State, religion/personal law, and dispute status — seek legal advice before relying on an unregistered Will.',
    privacyTip: 'Do not paste full private Wills into public trackers or AI prompts.',
  },
  {
    docId: 'co-heir-noc-consent',
    label: 'No-Objection / Relinquishment / Release Deed (only if an heir waives a share)',
    group: 'conditional',
    matters: ['inheritance_undisputed', 'inheritance_contested_or_will', 'gift_partition_family_settlement'],
    contexts: ['ALL'],
    note: 'Where a co-heir relinquishes rights, States typically require a duly stamped & registered relinquishment deed rather than a plain affidavit.',
    privacyTip: 'Verify stamp/registration rules at the local Sub-Registrar office.',
  },
  {
    docId: 'subdivision-survey-map',
    label: 'Cadastral sketch / FMB / Tippan / Phodi or boundary survey map',
    group: 'conditional',
    matters: ['registered_sale_deed', 'gift_partition_family_settlement', 'record_error_or_missing_entry'],
    contexts: ['rural_agricultural', 'urbanised_village_or_converted', 'unsure'],
    note: 'Often needed when transferring part of a survey number or resolving boundary/area mismatches.',
    privacyTip: 'Check official map portals (BhuNaksha / FMB) or licensed surveyor procedures.',
  },
  {
    docId: 'scheduled-land-permission',
    label: 'Statutory Collector / competent-authority permission (if restricted/tribal/ceiling land)',
    group: 'conditional',
    matters: ['registered_sale_deed', 'gift_partition_family_settlement', 'inheritance_contested_or_will'],
    contexts: ['forest_tribal_scheduled'],
    note: 'Alienation of restricted/scheduled lands without prior statutory permission can render entries voidable.',
    privacyTip: 'Consult District Collectorate or NALSA legal aid for statutory compliance.',
  },
  {
    docId: 'lessor-society-noc',
    label: 'Cooperative society NOC, allotment letter, or development-authority substitution form',
    group: 'conditional',
    matters: ['ALL'],
    contexts: ['cooperative_society_or_leasehold'],
    note: 'Leasehold/society transfers generally require lessor or managing-committee processing alongside tax-roll changes.',
    privacyTip: 'Request official written checklists and stamped receipts for any transfer charge.',
  },
  {
    docId: 'id-address-verification',
    label: 'Officially accepted applicant ID proof (present only at official government desk/portal)',
    group: 'local_check',
    matters: ['ALL'],
    contexts: ['ALL'],
    note: 'Confirm whether masked ID or alternate official IDs are accepted where Aadhaar is not mandatory.',
    privacyTip: 'NEVER enter Aadhaar, PAN, OTP, PIN, or bank account numbers in Civic Help Setu.',
  },
  {
    docId: 'acknowledgement-challan',
    label: 'Dated acknowledgement slip, official fee receipt, and hearing notice copy',
    group: 'local_check',
    matters: ['ALL'],
    contexts: ['ALL'],
    note: 'Essential proof if an entry is delayed, misplaced, or requires statutory appeal.',
    privacyTip: 'Store only the last 4 digits of a reference ID in local notes here.',
  },
  {
    docId: 'local-encumbrance-check',
    label: 'Encumbrance Certificate (EC), bank-charge NOC, or pending civil-stay check',
    group: 'local_check',
    matters: ['registered_sale_deed', 'gift_partition_family_settlement', 'inheritance_contested_or_will'],
    contexts: ['ALL'],
    note: 'Mortgages, government dues, or civil-court injunctions can block or pause mutation certification.',
    privacyTip: 'Confirm directly at the Sub-Registrar and eCourts portal.',
  },
]);

export const PROCESS_STAGES = Object.freeze([
  {
    stageNumber: 1,
    id: 'verify-record-and-forum',
    title: 'Verify Land Classification & Active Authority',
    authorityTier: 'local_body',
    description:
      'Pull the latest official Record of Rights (or municipal tax extract) and confirm whether your parcel sits under rural revenue records, Gram Panchayat, City Survey, ULB property tax, or a leasehold authority.',
    decisionPoint:
      'If the parcel is urbanised, leasehold, or in a dual-portal State, confirm the active forum before submitting or paying fees.',
  },
  {
    stageNumber: 2,
    id: 'prepare-packet',
    title: 'Prepare Supporting Documents & Check Intimation',
    authorityTier: 'state',
    description:
      'Assemble certified copies of the deed/death/heirship records and verify whether Sub-Registrar registration already auto-forwarded mutation intimation to the revenue office.',
    decisionPoint:
      'If a co-heir objects, a Will is disputed, or scheduled/tribal restrictions apply, pause routine filing assumptions and verify statutory prerequisites.',
  },
  {
    stageNumber: 3,
    id: 'intake-and-notice',
    title: 'Official Intake, Diary Entry & Public/Party Notice',
    authorityTier: 'local_body',
    description:
      'The field office (or online State portal) generates a mutation diary/case number and issues notices to recorded owners, co-sharers, and legal heirs inviting objections.',
    decisionPoint:
      'Always collect a dated acknowledgement receipt. Statutory notice windows vary by State (e.g., notice-service rules such as 135-D or regional equivalents) — verify exact days on the notice itself.',
  },
  {
    stageNumber: 4,
    id: 'objection-or-verification',
    title: 'Field Verification, Objection Window & Undisputed vs Contested Split',
    authorityTier: 'district',
    description:
      'Undisputed entries move to certification after notice expiry and verification; objected or disputed entries transfer to a formal revenue-court hearing docket.',
    decisionPoint:
      'If an objection is raised, request the objection copy, attend scheduled hearings, and track the docket on your State revenue-court portal (Vaad/RCMS).',
  },
  {
    stageNumber: 5,
    id: 'order-and-implementation',
    title: 'Signed Order, Record Update & Municipal Follow-Up',
    authorityTier: 'state',
    description:
      'After the competent officer passes a mutation order, verify that the live digital Record of Rights actually reflects the corrected names, shares, and plot area.',
    decisionPoint:
      'Separately update municipal/Gram Panchayat property-tax rolls where applicable — revenue mutation rarely updates urban house-tax records automatically.',
  },
  {
    stageNumber: 6,
    id: 'appeal-or-civil-remedy',
    title: 'Statutory Revenue Appeal or Civil Title Adjudication (if needed)',
    authorityTier: 'district',
    description:
      'If rejected, returned unlawfully, or contradicted by a disputed order, file a timely appeal/revision before the designated State revenue appellate authority. Core legal title, ownership declaration, or contested Will validity must go to a Civil Court.',
    decisionPoint:
      'Do not rely on CPGRAMS or general grievance portals to pause statutory appeal limitation periods — confirm limitation deadlines from the written order and State Act.',
  },
]);

export const APPEAL_LADDER_TEMPLATE = Object.freeze([
  {
    step: 1,
    tier: 'local_body',
    label: 'Written Record Follow-up / Certified Copy Request',
    whenToUse:
      'Before escalating a delay, unimplemented order, or missing notice — obtain the certified order/objection memo and written acknowledgement.',
    forumTemplate: 'Field Office (Talathi / Lekhpal / Patwari / VAO / RI / ULB Ward Office)',
    caution: 'Keep verbal assurances out of the record; rely on dated written acknowledgements.',
  },
  {
    step: 2,
    tier: 'district',
    label: 'First Statutory Appeal (Revenue)',
    whenToUse:
      'When a mutation application is formally rejected or certified wrongly by the Tehsildar / Circle Officer / Mamlatdar / Tahsildar.',
    forumTemplate: null, // populated from jurisdiction.firstAppealAuthority
    caution: 'Exact limitation period (often 30–60 days depending on State law) must be verified from the written order and current State Land Revenue Code.',
  },
  {
    step: 3,
    tier: 'state',
    label: 'Second Appeal / Revision / State Land Tribunal',
    whenToUse:
      'If aggrieved by the first appellate order on grounds permitted under the applicable State revenue statute.',
    forumTemplate: null, // populated from jurisdiction.secondOrRevisionAuthority
    caution: 'Check whether a statutory State tribunal or Board of Revenue exercises revision jurisdiction.',
  },
  {
    step: 4,
    tier: 'central',
    label: 'Civil Court (Title, Partition, Declaration, Probate)',
    whenToUse:
      'Whenever legal title, Will authenticity, fraud, share declaration, or contested heirship is at issue — revenue entries remain fiscal and cannot replace civil title decrees.',
    forumTemplate: 'Competent Civil Court (trackable via eCourts) — NALSA for free legal aid eligibility',
    caution: 'Mutation entries follow binding civil-court decrees. Consult a qualified advocate or District Legal Services Authority (DLSA).',
  },
  {
    step: 5,
    tier: 'central',
    label: 'Out-of-Scope Boundary: CPGRAMS & Central Portals',
    whenToUse:
      'Do NOT use central grievance portals as a substitute for statutory State revenue appeals.',
    forumTemplate: 'CPGRAMS (pgportal.gov.in) — informational scope boundary only',
    caution: 'Central grievance submissions do NOT stay revenue orders or extend State appeal deadlines.',
  },
]);
