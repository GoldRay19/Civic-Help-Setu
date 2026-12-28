export const CREMATION_DIRECTORY_KEY = 'civic-help-setu.cremation-burial-directory.v1';

export const SERVICE_TYPES = Object.freeze([
  { value: 'cremation', label: 'Cremation service' },
  { value: 'electric-cremation', label: 'Electric cremation facility' },
  { value: 'cng-cremation', label: 'CNG cremation facility' },
  { value: 'infant-burial', label: 'Infant burial ground' },
  { value: 'wood-cremation', label: 'Wood-based cremation facility' },
  { value: 'burial', label: 'Burial ground' },
  { value: 'memorial', label: 'Memorial / associated service' },
  { value: 'other', label: 'Other service' },
]);

export const FACILITY_STATES = Object.freeze(['open', 'temporarily-closed', 'closed', 'unknown']);

export const MCD_FACILITY_SOURCE = Object.freeze({
  authority: 'South Delhi Municipal Corporation (historical directory; now within MCD)',
  url: 'https://mcdonline.nic.in/portal/downloadFile/upload_the_list_of_cremation_grounds-2_210722042556756.pdf',
  checkedAt: '2026-12-28',
  dataPublishedAt: '2021-07-22',
  feePolicyUrl: 'https://mcdonline.nic.in/portal/downloadFile/public_notice_for_expression_of_interest_regarding_cremation_ground_burial_ground_%26_cemeteries_250421115752452.pdf',
  feePolicyPublishedAt: '2025-04-21',
  availabilityUrl: 'https://mcdonline.nic.in/portal/cremationDetails',
  contactUrl: 'https://mcdonline.nic.in/portal/contactUs',
});

function makeMcdFacility([id, name, address, zone, services]) {
  return {
    id,
    name,
    address,
    district: zone,
    services,
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist is published in the historical facility list. The MCD death-registration process separately lists a cremation / burial slip as supporting evidence for death registration; confirm facility requirements with MCD.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability at this facility is not verified.',
    fees: [],
    feeNote: 'No current amount is published in the linked directory. MCD operator terms require onsite display of rates; confirm the current fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  };
}

export const MCD_OFFICIAL_FACILITY_RECORDS = Object.freeze([
  ['mcd-mb-road-lal-kuan', 'M.B. Road Cremation Ground', 'Near Lal Kuan (locality description)', 'Central Zone', ['cremation', 'wood-cremation']],
  ['mcd-madanpur-khader-wood', 'Madanpur Khader Cremation Ground', 'Near Madanpur Khader village (locality description)', 'Central Zone', ['cremation', 'wood-cremation']],
  ['mcd-madanpur-khader-burial', 'Madan Pur Khadar Burial Ground', 'Near Punarwas Basti, Madan Pur Khadar (locality description)', 'Central Zone', ['burial']],
  ['mcd-badarpur-burial', 'Badarpur Burial Ground', 'Behind pumping station, Badarpur (locality description)', 'Central Zone', ['burial']],
  ['mcd-sarai-kale-khan-electric', 'Sarai Kale Khan Electric Crematorium', 'Sarai Kale Khan (locality description)', 'Central Zone', ['cremation', 'electric-cremation']],
  ['mcd-sarai-kale-khan-infant', 'Sarai Kale Khan Infant Burial Ground', 'Sarai Kale Khan (locality description)', 'Central Zone', ['infant-burial', 'wood-cremation']],
  ['mcd-harkesh-nagar-wood', 'Harkesh Nagar Cremation Ground', 'Ward 92-5, near Metro Station (locality description)', 'Central Zone', ['cremation', 'wood-cremation']],
  ['mcd-green-park-cng', 'Green Park Cremation Ground', 'Green Park (locality description)', 'South Zone', ['cremation', 'wood-cremation', 'cng-cremation']],
  ['mcd-dakshin-puri-wood', 'Dakshin Puri Cremation Ground', 'Dakshin Puri Village (locality description)', 'South Zone', ['cremation', 'wood-cremation']],
  ['mcd-basant-village-wood', 'Basant Village Cremation Ground', 'Behind Basant Village (locality description)', 'South Zone', ['cremation', 'wood-cremation']],
  ['mcd-kishangarh-wood', 'Kishangarh Cremation Ground', 'Kishangarh (locality description)', 'South Zone', ['cremation', 'wood-cremation']],
  ['mcd-dakshin-puri-infant', 'Dakshin Puri Infant Burial Ground', 'Dakshin Puri Cremation Ground (locality description)', 'South Zone', ['infant-burial']],
  ['mcd-begam-pur-infant', 'Begam Pur Infant Burial Ground', 'Begam Pur, Malviya Nagar (locality description)', 'South Zone', ['infant-burial']],
  ['mcd-punjabi-bagh-wood', 'Punjabi Bagh Wood Cremation Ground', 'Ring Road, Punjabi Bagh (locality description)', 'West Zone', ['cremation', 'wood-cremation']],
  ['mcd-punjabi-bagh-cng', 'Punjabi Bagh CNG Cremation Ground', 'Ring Road, Punjabi Bagh (locality description)', 'West Zone', ['cremation', 'cng-cremation']],
  ['mcd-subhash-nagar-wood-cng', 'Subhash Nagar Cremation Ground', 'Deen Dayal Hospital / Tihar Village locality (published description)', 'West Zone', ['cremation', 'wood-cremation', 'cng-cremation']],
  ['mcd-hastsal-uttam-nagar', 'Hastsal Uttam Nagar Cremation Ground', 'H-Block, Vikas Puri (locality description)', 'West Zone', ['cremation', 'wood-cremation']],
  ['mcd-keshav-pur', 'Keshav Pur Cremation Ground', 'Shah Pura, Tilak Nagar (locality description)', 'West Zone', ['cremation', 'wood-cremation']],
  ['mcd-binda-pur', 'Binda Pur Cremation Ground', 'Binda Pur Village, Chanan Devi Hospital locality', 'West Zone', ['cremation', 'wood-cremation']],
  ['mcd-palam', 'Palam Cremation Ground', 'Badiyal Choupal (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-ghumanhara', 'Ghumanhara Cremation Ground', 'Ghumanhara Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-malik-pur', 'Malik Pur Cremation Ground', 'Malik Pur Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-ujwa', 'Ujwa Cremation Ground', 'Ujwa Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-nana-heri', 'Nana Heri Cremation Ground', 'Nana Heri Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-dhansa', 'Dhansa Cremation Ground', 'Dhansa Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-kair', 'Kair Cremation Ground', 'Kair Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-surehra', 'Surehra Cremation Ground', 'Surehra Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-mangla-puri', 'Mangla Puri Cremation Ground', 'Mangla Puri (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-jhul-jhuli', 'Jhul Jhul Cremation Ground', 'Taj Pur Jhul Jhul Village locality (published description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-taj-pur', 'Taj Pur Cremation Ground', 'Taj Pur Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-rang-puri', 'Rang Puri Cremation Ground', 'Rang Puri Village, opposite Radisson (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-chhawala', 'Chhawala Cremation Ground', 'Chhawala Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-palam-village', 'Palam Village Cremation Ground', 'Dada Dev Mandir, Palam Village locality', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-kakrola', 'Kakrola Cremation Ground', 'Kakrola Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-bhartal', 'Bhartal Cremation Ground', 'Bhartal Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-kapas-hera', 'Kapas Hera Cremation Ground', 'Kapas Hera Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-sarang-pur', 'Sarang Pur Cremation Ground', 'Sarang Pur Village (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-dwarka-sec-24-wood', 'Dwarka Sector 24 Cremation Ground', 'Sector 24, Kargil Society (locality description)', 'Najafgarh Zone', ['cremation', 'wood-cremation']],
  ['mcd-dwarka-sec-24-burial', 'Dwarka Sector 24 Burial Ground', 'Sector 24, Kargil Society (locality description)', 'Najafgarh Zone', ['burial']],
  ['mcd-dwarka-sec-24-infant', 'Dwarka Sector 24 Infant Burial Ground', 'Sector 24, Dwarka (locality description)', 'Najafgarh Zone', ['infant-burial']],
  ['mcd-dwarka-sec-24-cemetery', 'Dwarka Sector 24 Cemetery', 'Sector 24, Dwarka (locality description)', 'Najafgarh Zone', ['memorial']],
].map(makeMcdFacility));


export const MCD_OFFICIAL_CONTACT = Object.freeze({
  authority: 'Municipal Corporation of Delhi',
  phone: '155305',
  label: 'MCD Call Centre (authority-wide; not a facility direct line)',
  url: 'https://mcdonline.nic.in/portal/contactUs',
  lastUpdatedAt: '2026-11-06',
});

export const MCD_RBD_REGISTRATION_URL = 'https://mcdonline.nic.in/rbdedmc/web/citizen/registration';

export const MCD_ACCESSIBILITY_POLICY = 'MCD operator terms require wheelchair / stretcher facility, drinking water, bathrooms, urinals and toilets. This is a general operator requirement, not confirmation that every listed facility currently has each feature.';

export const MCD_FEE_POLICY = 'MCD operator terms require the facility to display fuelwood, CNG / electric cremation, hearse van and other charges onsite. Fuelwood rates are set by MCD on a no-profit/no-loss basis and may be revised. The current amounts and effective date were not published in the linked online source.';

export const MCD_DOCUMENT_NOTE = 'No universal facility-entry checklist is published in the historical facility list. For separate death registration, the MCD RBD portal lists a cremation / burial ground receipt and informant / deceased evidence; late registration may require additional orders. This is not a facility-entry requirement. Confirm the current RBD checklist on the official portal.';

export function getMcdFacilityAvailabilityState(facility, now = Date.now()) {
  const updatedAt = facility?.availabilityUpdatedAt;
  if (!updatedAt) return { status: 'unknown', label: 'Live availability not verified', detail: 'Do not assume that a facility has a free slot or is open now.' };
  const updated = Date.parse(updatedAt);
  if (!Number.isFinite(updated) || updated > now + 60000) return { status: 'invalid', label: 'Availability timestamp invalid', detail: 'Confirm directly with MCD.' };
  if (now - updated > 30 * 86400000) return { status: 'stale', label: 'Availability timestamp is stale', detail: 'Confirm directly with MCD before travel.' };
  return { status: 'recent', label: 'Recent status source; call to reconfirm', detail: 'The source is not a reservation or guarantee.' };
}

export const MCD_OFFICIAL_CLOSURE_NOTICES = Object.freeze({
  checkedAt: '2026-12-28',
  sourceUrl: MCD_FACILITY_SOURCE.availabilityUrl,
  notices: [],
  summary: 'No current facility-specific closure notice is verified in this directory. Absence of a notice does not confirm that a facility is open or accepting services.',
});

export function getMcdClosureNoticeState(now = Date.now()) {
  const checked = Date.parse(MCD_OFFICIAL_CLOSURE_NOTICES.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'unknown', label: 'Closure notice source date invalid' };
  if (now - checked > 30 * 86400000) return { status: 'stale', label: 'Closure notice source needs rechecking' };
  return { status: 'unknown', label: 'No current closure notice verified; operation is still unconfirmed' };
}

export function getFacilityFeeNote(facility) {
  return facility?.feeNote || 'No published fee amount is linked. Ask the responsible authority for the current notified fee and receipt.';
}

export function getFacilityRecordLabel(facility) {
  return facility?.origin === 'official-mcd-seed'
    ? 'MCD official directory entry · historical list; current operation not confirmed'
    : 'Community-entered source record · pending review';
}

export function normalizeFacilitySearch(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateFacilitySource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Municipal / local authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function getFacilitySourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt) return { status: 'unknown', label: 'Official source not linked', detail: 'Facility details are not verified by a current local-body source.' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source verification date.' };
  const dataPublished = source.dataPublishedAt ? Date.parse(source.dataPublishedAt) : checked;
  if (!Number.isFinite(dataPublished) || now - dataPublished > 90 * 86400000) return { status: 'stale', label: 'Facility source data is historical', detail: 'The link was checked, but the published facility list is old. Confirm current operation and contact details with MCD.' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'Facility source needs rechecking', detail: 'Operating arrangements and contact details may have changed.' };
  return { status: 'current', label: 'Source details entered', detail: 'Confirm current availability directly with the local authority.' };
}

export function evaluatePublishedFee(fee, selectedDate = new Date().toISOString().slice(0, 10), now = Date.now()) {
  if (!fee || !Number.isFinite(Number(fee.amount)) || !fee.currency || !fee.unit || !fee.effectiveFrom || !fee.sourceUrl || !fee.sourceCheckedAt) {
    return { status: 'unknown', label: 'Fee not verified', detail: 'No complete fee amount, unit, effective date and source are available.' };
  }
  const start = Date.parse(fee.effectiveFrom);
  const end = fee.effectiveTo ? Date.parse(fee.effectiveTo) : null;
  const checked = Date.parse(fee.sourceCheckedAt);
  if (!Number.isFinite(start) || (fee.effectiveTo && !Number.isFinite(end)) || !Number.isFinite(checked)) {
    return { status: 'invalid', label: 'Fee dates invalid', detail: 'Check the effective period and source date.' };
  }
  if (start > Date.parse(selectedDate) || (end && end < Date.parse(selectedDate))) {
    return { status: 'out-of-range', label: 'Fee not effective on selected date', detail: 'The selected date is outside the fee schedule period.' };
  }
  if (now - checked > 90 * 86400000 || checked > now + 60000) {
    return { status: 'stale', label: 'Fee schedule needs rechecking', detail: 'Reconfirm the notified fee with the issuing authority.' };
  }
  return { status: 'current', label: 'Published fee record entered', detail: 'Confirm the fee with the facility before making a payment.' };
}

export function validateFacilityRecord(input) {
  const errors = [];
  if (!input?.name?.trim() || input.name.length > 140) errors.push('Facility name is required and must be 140 characters or fewer.');
  if (!input?.address?.trim() || input.address.length > 240) errors.push('Facility address is required and must be 240 characters or fewer.');
  if (!input?.district?.trim() || input.district.length > 100) errors.push('District is required.');
  if (!input?.services?.length || input.services.some((item) => !SERVICE_TYPES.some((service) => service.value === item))) errors.push('Choose at least one service type.');
  if (!FACILITY_STATES.includes(input?.status)) errors.push('Choose a valid operating status.');
  if ((input?.officialContact || '').length > 80) errors.push('Official contact field must be 80 characters or fewer.');
  if ((input?.afterHoursContact || '').length > 80) errors.push('After-hours contact field must be 80 characters or fewer.');
  if ((input?.documents || '').length > 300) errors.push('Document guidance must be 300 characters or fewer.');
  if ((input?.accessibility || '').length > 300) errors.push('Accessibility details must be 300 characters or fewer.');
  errors.push(...validateFacilitySource(input?.source));
  return [...new Set(errors)];
}

export function createFacilityRecord(input, id = 'memorial-facility-' + Date.now()) {
  const errors = validateFacilityRecord(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    record: {
      id,
      name: input.name.trim(),
      address: input.address.trim(),
      district: input.district.trim(),
      services: [...new Set(input.services)],
      status: input.status,
      officialContact: String(input.officialContact || '').trim(),
      afterHoursContact: String(input.afterHoursContact || '').trim(),
      documents: String(input.documents || '').trim(),
      accessibility: String(input.accessibility || '').trim(),
      fees: Array.isArray(input.fees) ? input.fees : [],
      source: { ...input.source },
      origin: 'community-entered-official-source',
      reviewState: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}

export function filterFacilities(records, filters = {}) {
  const query = normalizeFacilitySearch(filters.query);
  return (records || []).filter((record) => {
    const text = [record.name, record.address, record.district].join(' ').toLocaleLowerCase();
    return (!query || text.includes(query))
      && (!filters.service || record.services.includes(filters.service))
      && (!filters.status || record.status === filters.status);
  });
}

export function createFeeRecord(input) {
  if (!Number.isFinite(Number(input?.amount)) || Number(input.amount) < 0) return { ok: false, error: 'Fee amount must be zero or greater.' };
  if (!input?.currency?.trim() || !input?.unit?.trim()) return { ok: false, error: 'Fee currency and unit are required.' };
  if (!input?.effectiveFrom || !Number.isFinite(Date.parse(input.effectiveFrom))) return { ok: false, error: 'Fee effective-from date is required.' };
  if (!input?.sourceUrl || !/^https:\/\//i.test(input.sourceUrl)) return { ok: false, error: 'Fee source URL must use HTTPS.' };
  if (!input?.sourceCheckedAt || !Number.isFinite(Date.parse(input.sourceCheckedAt))) return { ok: false, error: 'Fee source last-checked date is required.' };
  return { ok: true, fee: { id: 'fee-' + Date.now(), label: String(input.label || 'Published service fee').trim(), amount: Number(input.amount), currency: input.currency.trim(), unit: input.unit.trim(), effectiveFrom: input.effectiveFrom, effectiveTo: input.effectiveTo || null, sourceUrl: input.sourceUrl, sourceCheckedAt: input.sourceCheckedAt } };
}

export function getRespectfulDocumentGuidance() {
  return 'Document requirements vary by local authority and circumstance. Ask the facility or municipal office for the current official list. This guide does not collect identity documents or details of an individual family case.';
}

export function readCremationWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(CREMATION_DIRECTORY_KEY) || '{}');
    const saved = Array.isArray(value.facilities) ? value.facilities : [];
    const savedIds = new Set(saved.map((facility) => facility.id));
    const missingOfficial = MCD_OFFICIAL_FACILITY_RECORDS.filter((facility) => !savedIds.has(facility.id));
    return { facilities: [...missingOfficial, ...saved] };
  } catch {
    return { facilities: [...MCD_OFFICIAL_FACILITY_RECORDS], error: 'Saved facility directory data could not be read.' };
  }
}

export function writeCremationWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(CREMATION_DIRECTORY_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy official contact and source details before leaving.' };
  }
}
