export const EWASTE_VERIFIED_AT = '2026-12-28';
export const MAX_RECEIPT_REFERENCE_LENGTH = 80;
export const MAX_FACILITY_SUBMISSIONS = 100;
export const RECEIPT_RETENTION_NOTICE = 'Handover records remain in this browser session only. Export a copy and store it securely; never enter identity numbers or payment credentials.';

export const EWASTE_ROLES = Object.freeze([
  {
    id: 'producer',
    title: 'Producer take-back',
    description: 'A producer is responsible for its EPR obligations under the E-Waste (Management) Rules, 2022. A brand take-back channel may arrange collection and transfer to a registered recycler.',
    verifyAt: 'CPCB E-Waste EPR Portal — Registered Producers List',
    sourceIds: ['cpcb-epr', 'rules-2022', 'cpcb-faq'],
    publicCanUse: true,
    caution: 'Confirm the brand, product category, collection terms and downstream authorised recycler directly with the producer.',
  },
  {
    id: 'collection-centre',
    title: 'Collection point / take-back location',
    description: 'A physical drop-off or collection location operated by or on behalf of a producer, registered recycler or refurbisher. A location label alone is not proof of independent CPCB registration.',
    verifyAt: 'Verify the operating entity and its current registration / authorization on the CPCB portal and with the relevant SPCB/PCC.',
    sourceIds: ['cpcb-epr', 'cpcb-faq', 'spcb-directory'],
    publicCanUse: true,
    caution: 'Do not assume every collection-centre listing is independently registered. Check the legal entity and the downstream handover route.',
  },
  {
    id: 'refurbisher',
    title: 'Registered refurbisher',
    description: 'A refurbisher registered on the CPCB E-Waste EPR Portal that receives eligible equipment for refurbishment under the applicable rules.',
    verifyAt: 'CPCB E-Waste EPR Portal — registered entity / category',
    sourceIds: ['cpcb-epr', 'rules-2022', 'cpcb-faq'],
    publicCanUse: true,
    caution: 'Ask whether the device is accepted for refurbishment and how non-repairable residues are transferred to registered recyclers.',
  },
  {
    id: 'recycler',
    title: 'Registered recycler',
    description: 'A recycler registered on the CPCB E-Waste EPR Portal. Recyclers process e-waste and report required records through the official system.',
    verifyAt: 'CPCB E-Waste EPR Portal — Registered Recyclers List',
    sourceIds: ['cpcb-epr', 'rules-2022', 'cpcb-faq'],
    publicCanUse: true,
    caution: 'Check the registration category, current status, accepted equipment categories, facility address and relevant state consent / authorization.',
  },
]);

export const EWASTE_CATEGORIES = Object.freeze([
  { id: 'computers', label: 'Computers, laptops and peripherals', examples: 'Desktop computers, laptops, monitors, keyboards, printers and accessories.' },
  { id: 'telecom', label: 'Telecom and communication equipment', examples: 'Mobile phones, routers, modems, telephones and network equipment.' },
  { id: 'consumer-electronics', label: 'Consumer electronics', examples: 'Televisions, audio equipment, cameras and other notified electrical/electronic equipment.' },
  { id: 'large-appliances', label: 'Large household appliances', examples: 'Refrigerators, washing machines, air conditioners and other listed equipment.' },
  { id: 'small-appliances', label: 'Small household appliances', examples: 'Small kitchen, cleaning, personal-care and household electrical equipment.' },
  { id: 'lighting', label: 'Lighting equipment', examples: 'Notified lamps and lighting equipment; check the applicable Schedule I category.' },
  { id: 'solar-pv', label: 'Solar photovoltaic equipment', examples: 'Solar PV modules, panels and cells; follow the specific storage and handling guidance.' },
  { id: 'batteries', label: 'Waste batteries — separate legal stream', examples: 'Portable, automotive and industrial batteries. Battery waste is governed by the Battery Waste Management Rules, 2022, not treated as ordinary e-waste.' },
  { id: 'other-notified', label: 'Other Schedule I equipment', examples: 'Check the current Schedule I list and the facility’s accepted categories before handover.' },
]);

export const EWASTE_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'cpcb-epr',
    title: 'CPCB E-Waste EPR Portal',
    url: 'https://eprewaste.cpcb.gov.in/',
    sourceType: 'official-regulatory-portal',
    summary: 'Official portal with E-Waste Rules, registered producers, stakeholder information, FAQs and standard operating procedures.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'rules-2022',
    title: 'E-Waste (Management) Rules, 2022 and amendments',
    url: 'https://eprewaste.cpcb.gov.in/',
    sourceType: 'official-rules-index',
    summary: 'Open the E-Waste Rules section on the CPCB portal and check the 2022 Rules and all current amendments before relying on a requirement.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'cpcb-faq',
    title: 'CPCB FAQ — E-Waste (Management) Rules, 2022',
    url: 'https://eprewaste.cpcb.gov.in/assets/PDF/faqewaste.pdf',
    sourceType: 'official-guidance',
    summary: 'Explains registered stakeholder categories, handover channels and operational questions. Confirm against the current rules and portal notices.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'spcb-directory',
    title: 'State Pollution Control Boards and Pollution Control Committees',
    url: 'https://cpcb.nic.in/state-pollution-control-boards/',
    sourceType: 'official-regulator-directory',
    summary: 'Use the relevant State Pollution Control Board / Pollution Control Committee for local consent, authorization and complaint verification.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'battery-epr',
    title: 'CPCB Battery Waste EPR Portal',
    url: 'https://eprbatterycpcb.in/',
    sourceType: 'official-regulatory-portal',
    summary: 'Separate CPCB portal for Battery Waste Management Rules, 2022 registrations and battery EPR.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'battery-cpcb-notice',
    title: 'CPCB notice — EPR Portal for Battery Waste Management',
    url: 'https://cpcb.nic.in/uploads/hwmd/Notice_for_BMW.pdf',
    sourceType: 'official-guidance',
    summary: 'CPCB notice describing the separate battery EPR portal and Battery Waste Management Rules, 2022.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'battery-rules',
    title: 'Battery Waste Management Rules, 2022 — MoEFCC',
    url: 'https://eprbatterycpcb.in/',
    sourceType: 'official-rules-index',
    summary: 'Battery waste follows a separate regulatory stream. Check the Ministry and CPCB battery EPR resources for current registered channels.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
  {
    id: 'cpcb-home',
    title: 'Central Pollution Control Board',
    url: 'https://cpcb.nic.in/',
    sourceType: 'official-regulator',
    summary: 'Central Pollution Control Board information and official waste-management resources.',
    verifiedAt: EWASTE_VERIFIED_AT,
  },
]);

export const BATTERY_SAFETY_GUIDANCE = Object.freeze([
  'Keep loose batteries away from metal objects and prevent terminals from touching conductive items; follow the device maker’s instructions.',
  'Do not puncture, crush, open, burn, heat, or attempt to dismantle a battery.',
  'If a battery is swollen, leaking, unusually hot, smoking or damaged, do not place it in a normal e-waste box. Keep people away and contact the local fire / emergency service or an authorised battery handler for advice.',
  'Do not put batteries in household trash, mixed recycling or an ordinary e-waste drop box unless the operator explicitly confirms that it accepts that battery stream.',
  'Use a separate battery collection channel under the Battery Waste Management Rules, 2022.',
  'Ask the authorised operator for safe packaging and transport instructions, especially for damaged lithium-ion batteries.',
]);

export const DATA_WIPING_GUIDANCE = Object.freeze([
  'Back up personal files to a location you control and confirm that the backup can be opened before handover.',
  'Sign out of accounts, disable device locks and remove linked-device or activation-lock associations using the manufacturer’s official instructions.',
  'Remove SIM cards, memory cards, removable storage and accessories that you intend to keep.',
  'Use the device manufacturer’s supported factory-reset or secure-erase procedure. A factory reset may not meet every organisation’s data-sanitisation requirement.',
  'For business, government or regulated devices, follow the organisation’s approved sanitisation standard and retain its authorised disposal approval.',
  'Ask the recipient whether it provides a documented data-destruction service and obtain a separate certificate if required.',
  'Do not share passwords, recovery codes, account credentials or private files with a collection agent.',
]);

export const RECEIPT_CHECKLIST = Object.freeze([
  'Record the handover date and the facility / producer channel name.',
  'Ask for a dated receipt or collection acknowledgement before leaving the device.',
  'Check that the receipt identifies the receiving legal entity and the handover location.',
  'Record the receipt or reference number exactly as printed; do not record passwords, OTPs, Aadhaar, PAN or bank details.',
  'Ask for the equipment category and approximate item count or weight to be shown on the receipt.',
  'Ask whether the next destination is a registered refurbisher or registered recycler, as applicable.',
  'Keep the receipt and any data-destruction certificate in a secure place.',
]);

export const FACILITY_CORRECTION_STEPS = Object.freeze([
  'Open the CPCB E-Waste EPR Portal and check the current registered entity / facility details.',
  'Contact the relevant State Pollution Control Board or Pollution Control Committee for local consent or authorization questions.',
  'Contact the operator through a phone number or email published on its own official website, not through an unverified third-party listing.',
  'If a listing is closed, duplicated, incorrectly located or claims an authorization that cannot be verified, submit a correction with the official regulator or directory owner.',
  'Keep the report factual: facility name, public address, public source URL, observed issue and the date checked.',
  'Do not post personal contact details, identity documents, private conversations or allegations that cannot be substantiated.',
]);

const normaliseText = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
const isValidIsoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const normaliseKey = (value) => normaliseText(value).toLocaleLowerCase('en-IN').replace(/[^a-z0-9]+/g, ' ').trim();

export function normaliseBrandAlias(value) {
  return normaliseKey(value).replace(/\b(private limited|pvt ltd|limited|ltd|india)\b/g, '').trim();
}

export function getBrandAliasKeys(brand, aliases = []) {
  return [...new Set([brand, ...aliases].map(normaliseBrandAlias).filter(Boolean))];
}

export function findProducerBrandMatches(producers, query) {
  const needle = normaliseBrandAlias(query);
  if (!needle) return [];
  return (producers || []).filter((producer) =>
    getBrandAliasKeys(producer.brand, producer.aliases).some((key) => key === needle || key.includes(needle) || needle.includes(key)),
  );
}

export function getRole(roleId) {
  return EWASTE_ROLES.find((role) => role.id === roleId) || null;
}

export function getCategory(categoryId) {
  return EWASTE_CATEGORIES.find((category) => category.id === categoryId) || null;
}

export function getSourcesForRole(roleId) {
  const role = getRole(roleId);
  if (!role) return [];
  return EWASTE_OFFICIAL_SOURCES.filter((source) => role.sourceIds.includes(source.id));
}

export function getSourceFreshness(source, now = Date.now()) {
  if (!source?.url || !source?.verifiedAt) return { status: 'unknown', label: 'Verification date unavailable' };
  const verified = Date.parse(source.verifiedAt);
  if (!Number.isFinite(verified) || verified > now + 60000) return { status: 'invalid', label: 'Verification date is invalid' };
  if (now - verified > 180 * 86400000) return { status: 'stale', label: 'Recheck the official source' };
  return { status: 'current', label: 'Official link checked recently; verify live record before handover' };
}

export function validateFacilityRecord(input) {
  const errors = [];
  const name = normaliseText(input?.name);
  const roleId = normaliseText(input?.roleId);
  const state = normaliseText(input?.state);
  const address = normaliseText(input?.address);
  const sourceUrl = normaliseText(input?.sourceUrl);
  const entityName = normaliseText(input?.entityName || name);
  if (name.length < 2 || name.length > 140) errors.push('Facility or channel name must be between 2 and 140 characters.');
  if (!getRole(roleId)) errors.push('Choose a supported producer, collection point, refurbisher or recycler role.');
  if (state.length < 2 || state.length > 80) errors.push('Enter a valid state or union territory.');
  if (address.length < 5 || address.length > 240) errors.push('Enter a public facility address between 5 and 240 characters.');
  if (entityName.length < 2 || entityName.length > 140) errors.push('Enter the receiving legal entity or operator name.');
  if (!/^https:\/\//i.test(sourceUrl) || sourceUrl.length > 500) errors.push('Provide an HTTPS official source URL for verification.');
  const categories = Array.isArray(input?.categories) ? [...new Set(input.categories)] : [];
  if (!categories.length || categories.some((id) => !getCategory(id))) errors.push('Select at least one supported equipment category.');
  const status = ['unverified', 'verified', 'expired', 'closed', 'disputed'].includes(input?.status) ? input.status : 'unverified';
  const verifiedAt = input?.verifiedAt ? normaliseText(input.verifiedAt) : '';
  const expiresAt = input?.expiresAt ? normaliseText(input.expiresAt) : '';
  if (verifiedAt && !isValidIsoDate(verifiedAt)) errors.push('Verification date must use YYYY-MM-DD.');
  if (expiresAt && !isValidIsoDate(expiresAt)) errors.push('Authorization expiry date must use YYYY-MM-DD.');
  if (verifiedAt && expiresAt && expiresAt < verifiedAt) errors.push('Authorization expiry cannot be earlier than the verification date.');
  const registrationNumber = normaliseText(input?.registrationNumber);
  if (registrationNumber.length > 100) errors.push('Registration reference must be 100 characters or fewer.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id: normaliseText(input.id) || 'facility-' + Date.now(),
      name,
      entityName,
      roleId,
      state,
      address,
      sourceUrl,
      categories,
      registrationNumber,
      status,
      verifiedAt,
      expiresAt,
      lastCheckedAt: normaliseText(input.lastCheckedAt) || EWASTE_VERIFIED_AT,
      provenance: normaliseText(input.provenance) || 'User-submitted candidate; not independently verified',
      publicPhone: normaliseText(input.publicPhone).slice(0, 30),
      publicEmail: normaliseText(input.publicEmail).slice(0, 120),
      notes: note,
    },
  };
}

export function getAuthorizationStatus(record, today = new Date().toISOString().slice(0, 10)) {
  if (!record) return { status: 'unknown', label: 'No facility record' };
  if (record.status === 'closed') return { status: 'closed', label: 'Reported closed — confirm before visiting' };
  if (record.status === 'disputed') return { status: 'disputed', label: 'Verification disputed — do not rely on this listing' };
  if (record.status !== 'verified') return { status: 'unverified', label: 'Not independently verified' };
  if (!record.registrationNumber) return { status: 'unverified', label: 'Registration reference missing — verify with regulator' };
  if (!record.verifiedAt) return { status: 'unverified', label: 'Verification date missing' };
  if (record.expiresAt && record.expiresAt < today) return { status: 'expired', label: 'Authorization expiry date has passed' };
  return { status: 'verified', label: 'Marked verified — confirm live registration with CPCB / SPCB' };
}

export function isFacilityUsable(record, today) {
  return getAuthorizationStatus(record, today).status === 'verified';
}

export function deduplicateFacilities(records) {
  const seen = new Map();
  for (const record of records || []) {
    const key = [
      normaliseKey(record.entityName || record.name),
      normaliseKey(record.address),
      normaliseKey(record.state),
      record.roleId,
    ].join('|');
    if (!seen.has(key)) seen.set(key, record);
  }
  return [...seen.values()];
}

export function filterFacilities(records, filters = {}) {
  const state = normaliseKey(filters.state);
  const roleId = normaliseText(filters.roleId);
  const categoryId = normaliseText(filters.categoryId);
  const query = normaliseKey(filters.query);
  const status = normaliseText(filters.status);
  return (records || []).filter((record) => {
    if (state && normaliseKey(record.state) !== state) return false;
    if (roleId && record.roleId !== roleId) return false;
    if (categoryId && !(record.categories || []).includes(categoryId)) return false;
    if (status && getAuthorizationStatus(record, filters.today).status !== status) return false;
    if (query) {
      const haystack = normaliseKey([record.name, record.entityName, record.address, record.state, record.registrationNumber].join(' '));
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

export function getFacilityDirectorySummary(records, today) {
  const list = records || [];
  const statuses = list.map((record) => getAuthorizationStatus(record, today).status);
  return {
    total: list.length,
    verified: statuses.filter((status) => status === 'verified').length,
    unverified: statuses.filter((status) => status === 'unverified').length,
    expired: statuses.filter((status) => status === 'expired').length,
    closed: statuses.filter((status) => status === 'closed').length,
    disputed: statuses.filter((status) => status === 'disputed').length,
    note: 'Candidate records are not official endorsements. Verify current registration and facility acceptance directly with the regulator and operator.',
  };
}

export function createFacilityCorrection(input) {
  const facilityName = normaliseText(input?.facilityName);
  const issueType = normaliseText(input?.issueType);
  const sourceUrl = normaliseText(input?.sourceUrl);
  const details = normaliseText(input?.details);
  const errors = [];
  if (facilityName.length < 2 || facilityName.length > 140) errors.push('Enter the public facility name.');
  if (!['closed', 'duplicate', 'wrong-address', 'expired-authorization', 'wrong-role', 'other'].includes(issueType)) errors.push('Choose a correction reason.');
  if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) errors.push('Source link must use HTTPS.');
  if (details.length < 10 || details.length > 500) errors.push('Describe the observed issue in 10 to 500 characters.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    correction: {
      id: 'correction-' + Date.now(),
      facilityName,
      issueType,
      sourceUrl,
      details,
      createdAt: new Date().toISOString(),
      status: 'draft-for-user-submission',
      notice: 'This draft has not been sent to CPCB, an SPCB or the facility operator. Use the official source links to submit it.',
    },
  };
}

export function validateReceipt(input) {
  const errors = [];
  const handoverDate = normaliseText(input?.handoverDate);
  const facilityName = normaliseText(input?.facilityName);
  const roleId = normaliseText(input?.roleId);
  const reference = normaliseText(input?.reference);
  const categoryId = normaliseText(input?.categoryId);
  const quantity = Number(input?.quantity);
  const unit = normaliseText(input?.unit);
  const note = normaliseText(input?.notes);
  if (!isValidIsoDate(handoverDate)) errors.push('Enter a valid handover date.');
  if (facilityName.length < 2 || facilityName.length > 140) errors.push('Enter the receiving facility or producer channel.');
  if (!getRole(roleId)) errors.push('Choose the receiving role.');
  if (reference.length < 1 || reference.length > MAX_RECEIPT_REFERENCE_LENGTH) errors.push('Receipt reference must be 1 to 80 characters.');
  if (/\b\d{10,}\b|\b(?:aadhaar|pan|password|otp|cvv|account number)\b/i.test(reference)) errors.push('Do not enter identity numbers, passwords, OTPs, payment or bank details in the receipt reference.');
  if (!getCategory(categoryId)) errors.push('Choose the equipment category.');
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) errors.push('Enter a positive quantity up to 100,000.');
  if (!['items', 'kg', 'boxes'].includes(unit)) errors.push('Choose items, kilograms or boxes as the unit.');
  if (note.length > 240) errors.push('Receipt notes must be 240 characters or fewer.');
  if (/\\b(?:aadhaar|pan|passport|date of birth|dob|password|otp|account number)\\b/i.test(note) || /\\b\\d{10,12}\\b/.test(note)) errors.push('Do not enter identity, health or account details in receipt notes.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    receipt: {
      id: 'handover-' + Date.now(),
      handoverDate,
      facilityName,
      roleId,
      reference,
      categoryId,
      quantity,
      unit,
      notes: normaliseText(input.notes).slice(0, 240),
      createdAt: new Date().toISOString(),
      retention: 'in-memory-only',
    },
  };
}

export function createReceiptExport(receipts) {
  const rows = [
    'E-waste handover record export',
    'Generated: ' + new Date().toISOString(),
    'Records are user-entered and are not independently verified.',
    '',
    'Date | Facility | Role | Receipt reference | Category | Quantity | Unit',
  ];
  for (const receipt of receipts || []) {
    rows.push([
      receipt.handoverDate,
      receipt.facilityName,
      receipt.roleId,
      receipt.reference,
      receipt.categoryId,
      receipt.quantity,
      receipt.unit,
    ].map((value) => String(value).replace(/[|\r\n]/g, ' ')).join(' | '));
  }
  return rows.join('\n');
}

export function getRoleBoundaryNotice() {
  return 'The 2022 Rules identify manufacturer, producer, refurbisher and recycler as portal registration categories. A collection point may be a location operated by or for a registered entity; verify the legal operator and its current registration rather than assuming the location itself is a separately registered category.';
}

export function getBatteryBoundaryNotice() {
  return 'Waste batteries are a separate stream under the Battery Waste Management Rules, 2022. Do not mix batteries into an ordinary e-waste handover unless the authorised operator confirms that it accepts that battery category under the applicable rules.';
}

export function getDirectoryLimitations() {
  return 'This release does not invent or seed facility addresses, registration numbers or authorization claims. Candidate listings added by users remain unverified until checked against the live CPCB portal and relevant SPCB/PCC records.';
}

export function getSafeHandoverNotice() {
  return 'Before handover, remove personal storage where appropriate, follow the manufacturer’s supported reset / secure-erase instructions and obtain a dated receipt. This guide does not certify data destruction or provide device-specific erase instructions.';
}

export function getReceiptPrivacyNotice() {
  return RECEIPT_RETENTION_NOTICE + ' Records are not sent to a server and will be lost when the page session ends unless you export them.';
}

export function getCorrectionSubmissionNotice() {
  return 'Correction drafts are not transmitted automatically. Submit reports through the CPCB / relevant SPCB official contact route and retain a copy of the submission acknowledgement.';
}

export function getSourceIds() {
  return EWASTE_OFFICIAL_SOURCES.map((source) => source.id);
}

export function getStateNames() {
  return [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
    'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
    'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
    'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
    'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
  ];
}
