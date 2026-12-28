export const CREMATION_DIRECTORY_KEY = 'civic-help-setu.cremation-burial-directory.v1';

export const SERVICE_TYPES = Object.freeze([
  { value: 'cremation', label: 'Cremation service' },
  { value: 'electric-cremation', label: 'Electric cremation facility' },
  { value: 'wood-cremation', label: 'Wood-based cremation facility' },
  { value: 'burial', label: 'Burial ground' },
  { value: 'memorial', label: 'Memorial / associated service' },
  { value: 'other', label: 'Other service' },
]);

export const FACILITY_STATES = Object.freeze(['open', 'temporarily-closed', 'closed', 'unknown']);

export const MCD_FACILITY_SOURCE = Object.freeze({
  authority: 'Municipal Corporation of Delhi (MCD)',
  url: 'https://mcdonline.nic.in/portal/downloadFile/upload_the_list_of_cremation_grounds-2_210722042556756.pdf',
  checkedAt: '2026-12-28',
  dataPublishedAt: '2021-07-22',
  feePolicyUrl: 'https://mcdonline.nic.in/portal/downloadFile/public_notice_for_expression_of_interest_regarding_cremation_ground_burial_ground_%26_cemeteries_250421115752452.pdf',
  feePolicyPublishedAt: '2025-04-21',
  availabilityUrl: 'https://mcdonline.nic.in/portal/cremationDetails',
  contactUrl: 'https://mcdonline.nic.in/portal/contactUs',
});

export const MCD_OFFICIAL_FACILITY_RECORDS = Object.freeze([
  {
    id: 'mcd-mb-road-lal-kuan',
    name: 'M.B. Road Cremation Ground',
    address: 'Near Lal Kuan, Mehrauli–Badarpur Road (locality description)',
    district: 'South Delhi',
    services: ['cremation', 'wood-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist was published in the facility list. MCD death-registration guidance separately lists a cremation / burial slip as supporting evidence for death registration; confirm facility requirements with MCD.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability at this facility is not verified.',
    fees: [],
    feeNote: 'No current amount is published in the linked directory. MCD operator terms require onsite display of rates; confirm the current board at the facility before payment.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-madanpur-khader-cremation',
    name: 'Madanpur Khader Cremation Ground',
    address: 'Near Madanpur Khader village (locality description)',
    district: 'South Delhi',
    services: ['cremation', 'wood-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-madanpur-khader-burial',
    name: 'Madanpur Khader Burial Ground',
    address: 'Near Punarwas Basti, Madanpur Khader (locality description)',
    district: 'South Delhi',
    services: ['burial'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-badarpur-burial',
    name: 'Badarpur Burial Ground',
    address: 'Behind the pumping station, Badarpur (locality description)',
    district: 'South Delhi',
    services: ['burial'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-sarai-kale-khan-electric',
    name: 'Sarai Kale Khan Electric Crematorium',
    address: 'Sarai Kale Khan (locality description)',
    district: 'Central Delhi',
    services: ['cremation', 'electric-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-harkesh-nagar-wood',
    name: 'Harkesh Nagar Cremation Ground',
    address: 'Near Metro Station, Harkesh Nagar (locality description)',
    district: 'South Delhi',
    services: ['cremation', 'wood-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-green-park-wood-cng',
    name: 'Green Park Cremation Ground',
    address: 'Green Park, near AIIMS Trauma Centre (locality description)',
    district: 'South Delhi',
    services: ['cremation', 'wood-cremation', 'electric-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-dakshin-puri-wood',
    name: 'Dakshin Puri Cremation Ground',
    address: 'Dakshin Puri village (locality description)',
    district: 'South Delhi',
    services: ['cremation', 'wood-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-basant-village-wood',
    name: 'Basant Village Cremation Ground',
    address: 'Basant Village (locality description)',
    district: 'South Delhi',
    services: ['cremation', 'wood-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-punjabi-bagh-cng-wood',
    name: 'Punjabi Bagh Cremation Ground',
    address: 'Ring Road, Punjabi Bagh (locality description)',
    district: 'West Delhi',
    services: ['cremation', 'wood-cremation', 'electric-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-subhash-nagar-wood-cng',
    name: 'Subhash Nagar Cremation Ground',
    address: 'Deen Dayal Hospital / Tihar Village locality (published description)',
    district: 'West Delhi',
    services: ['cremation', 'wood-cremation', 'electric-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-hastsal-wood',
    name: 'Hastsal / Uttam Nagar Cremation Ground',
    address: 'H-Block, Vikas Puri (published locality description)',
    district: 'West Delhi',
    services: ['cremation', 'wood-cremation'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'No facility-entry checklist published in the facility list. Ask MCD / facility operator for the current local list.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
  {
    id: 'mcd-dwarka-sector-24',
    name: 'Dwarka Sector 24 Cremation / Burial / Cemetery Grounds',
    address: 'Sector 24, Kargil Society (locality description)',
    district: 'South-West Delhi',
    services: ['cremation', 'wood-cremation', 'burial', 'memorial'],
    status: 'unknown',
    officialContact: 'MCD Call Centre: 155305 (authority-wide; not a facility direct line)',
    afterHoursContact: '',
    documents: 'The historical list separately identifies cremation, burial, infant burial and cemetery facilities. Confirm the exact current service and local documents with MCD.',
    accessibility: 'MCD operator terms describe wheelchair / stretcher access, drinking water and toilet facilities as service obligations. Site-level availability is not verified.',
    fees: [],
    feeNote: 'No current amount is published online. Confirm the onsite fee board and ask for a receipt.',
    source: { ...MCD_FACILITY_SOURCE },
    origin: 'official-mcd-seed',
    reviewState: 'official-source-historical-list',
  },
]);

export const MCD_OFFICIAL_CONTACT = Object.freeze({
  authority: 'Municipal Corporation of Delhi',
  phone: '155305',
  label: 'MCD Call Centre (authority-wide; not a facility direct line)',
  url: 'https://mcdonline.nic.in/portal/contactUs',
  lastUpdatedAt: '2026-11-06',
});

export const MCD_ACCESSIBILITY_POLICY = 'MCD operator terms require wheelchair / stretcher facility, drinking water, bathrooms, urinals and toilets. This is a general operator requirement, not confirmation that every listed facility currently has each feature.';

export const MCD_FEE_POLICY = 'MCD operator terms require the facility to display fuelwood, CNG / electric cremation, hearse van and other charges onsite. Fuelwood rates are set by MCD on a no-profit/no-loss basis and may be revised. The current amounts and effective date were not published in the linked online source.';

export const MCD_DOCUMENT_NOTE = 'The MCD death-registration process lists a cremation / burial ground slip as supporting evidence for death registration. This is not a universal facility-entry checklist. Confirm any facility-specific documents with MCD before travel.';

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
