export const CDW_SOURCE_CHECKED_AT = '2026-12-28';
export const MAX_CDW_FACILITIES = 100;
export const MAX_CDW_BOOKINGS = 100;

export const CDW_MATERIALS = Object.freeze([
  { id: 'concrete', label: 'Concrete and reinforced concrete', description: 'Concrete rubble, slabs and masonry concrete.' },
  { id: 'bricks-masonry', label: 'Bricks, tiles and masonry', description: 'Bricks, blocks, tiles, mortar and masonry fragments.' },
  { id: 'soil-sand-gravel', label: 'Soil, sand and gravel', description: 'Excavated soil, sand and granular inert material.' },
  { id: 'metals', label: 'Metals', description: 'Ferrous and non-ferrous metal scrap from construction activity.' },
  { id: 'wood', label: 'Wood and timber', description: 'Clean wood, doors, frames and timber offcuts.' },
  { id: 'glass-ceramic', label: 'Glass and ceramics', description: 'Window glass, sanitary ceramics and similar inert material.' },
  { id: 'plastic', label: 'Construction plastics', description: 'Clean plastic pipes, sheets and packaging from the site.' },
  { id: 'mixed-inert', label: 'Mixed inert C&D waste', description: 'Mixed inert material accepted only when the receiving facility confirms it.' },
  { id: 'asbestos-hazardous', label: 'Asbestos / hazardous material — separate handling', description: 'Do not add to ordinary C&D bookings. Obtain specialist advice and follow the applicable hazardous-waste and worker-safety requirements.' },
  { id: 'e-waste-batteries', label: 'E-waste and batteries — separate streams', description: 'Electrical equipment and waste batteries must use their own applicable waste-management channels.' },
]);

export const CDW_FACILITY_ROLES = Object.freeze([
  {
    id: 'collection-point',
    title: 'Designated collection point',
    description: 'A designated place within the local authority jurisdiction where eligible waste generators deposit C&D waste.',
    verify: 'Confirm the site is designated by the local authority and check material, quantity and access conditions.',
  },
  {
    id: 'intermediate-storage',
    title: 'Intermediate waste storage facility',
    description: 'A facility operated by the local authority or an authorised operator to store C&D waste before onward management.',
    verify: 'Confirm the operating authority / authorised operator and the onward processing route.',
  },
  {
    id: 'processing-facility',
    title: 'Recycler / processing facility',
    description: 'A registered recycler or designated processing facility receiving, segregating, processing and recovering reusable materials.',
    verify: 'Check the current CPCB portal record, facility address, accepted material and published operating conditions.',
  },
  {
    id: 'authorised-collector',
    title: 'Authorised collection / transport operator',
    description: 'An entity authorised by the local authority for collection, transportation or both.',
    verify: 'Confirm the local authority authorisation and service area before booking transport.',
  },
]);

export const CDW_OFFICIAL_SOURCES = Object.freeze([
  {
    id: 'cpcb-cdwm',
    title: 'CPCB Construction and Demolition Waste Management Portal',
    url: 'https://cdwm.cpcb.gov.in/',
    summary: 'Central portal for C&D Rules 2025, amendments, notifications, producer / recycler SOPs, compliance guide and monitoring.',
    sourceType: 'official-central-portal',
    checkedAt: CDW_SOURCE_CHECKED_AT,
  },
  {
    id: 'cpcb-about',
    title: 'CPCB — Environment (C&D) Waste Management Rules, 2025 overview',
    url: 'https://cdwm.cpcb.gov.in/about-construction-demolition',
    summary: 'Explains the 2025 rules, EPR framework, processed-waste utilization and key stakeholders.',
    sourceType: 'official-guidance',
    checkedAt: CDW_SOURCE_CHECKED_AT,
  },
  {
    id: 'moefcc-rules-2025',
    title: 'MoEFCC Gazette — Environment (Construction and Demolition) Waste Management Rules, 2025',
    url: 'https://www.moef.gov.in/uploads/pdf-uploads/pdf_68400a20010e08.34881498.pdf',
    summary: 'Official Gazette notification G.S.R. 219(E), dated 2 April 2025; rules came into force on 1 April 2026.',
    sourceType: 'official-regulation',
    checkedAt: CDW_SOURCE_CHECKED_AT,
  },
  {
    id: 'pib-rules-status',
    title: 'Press Information Bureau — 2025 C&D Rules commencement',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2354870&lang=2&reg=48',
    summary: 'Government update confirming the 2025 C&D Rules superseded the 2016 rules and commenced 1 April 2026.',
    sourceType: 'official-government-release',
    checkedAt: CDW_SOURCE_CHECKED_AT,
  },
  {
    id: 'spcb-directory',
    title: 'CPCB — State Pollution Control Boards / Pollution Control Committees',
    url: 'https://cpcb.nic.in/state-pollution-control-boards/',
    summary: 'Directory of state and union territory pollution regulators for local compliance questions.',
    sourceType: 'official-regulator-directory',
    checkedAt: CDW_SOURCE_CHECKED_AT,
  },
]);

export const CDW_SEGREGATION_GUIDANCE = Object.freeze([
  'Estimate and separate concrete, bricks / masonry, soil / sand, metals, wood, glass / ceramics and plastics where the local authority or facility provides separate streams.',
  'Keep C&D waste contained within the project site until an authorised collection or drop-off arrangement is confirmed.',
  'Do not mix household garbage, food waste, sewage sludge, biomedical waste, e-waste, batteries, chemicals, paint containers or asbestos-containing material into ordinary C&D loads.',
  'Do not block footpaths, drains, roads, public land or neighbouring properties with debris.',
  'Ask the facility whether mixed loads are accepted, whether sorting is required and whether minimum load / vehicle restrictions apply.',
  'Use covered transport and follow the local authority instructions for safe loading, dust control and route / time restrictions.',
]);

export const CDW_PREPARATION_CHECKLIST = Object.freeze([
  'Confirm the responsible municipal corporation, municipality, panchayat or development authority for the project address.',
  'Check whether the project requires a waste-management plan, waste-utilisation plan, prior declaration or other approval under the current rules.',
  'Separate the waste into material categories and estimate quantity in the unit requested by the local authority.',
  'Verify that the collection point or processing facility is designated / registered and currently operating.',
  'Confirm the notified charge, effective date, minimum quantity, maximum quantity, vehicle type, loading rules and booking window.',
  'Ask whether transport is included or must be booked separately through an authorised operator.',
  'Photograph the segregated load and retain the official booking acknowledgement and final receipt.',
  'Keep the public road, drain, footpath and neighbouring property clear during loading and collection.',
]);

export const CDW_ILLEGAL_DUMPING_STEPS = Object.freeze([
  'Do not confront a suspected dumper or enter a hazardous debris site.',
  'Record the public location, date and time and, only where safe, a photograph from a public place.',
  'Report the issue through the municipal corporation / local body grievance channel or the local authority C&D portal.',
  'For a regulator-level environmental concern, use the relevant State Pollution Control Board / Pollution Control Committee contact route.',
  'Include observable facts such as debris location, blocked drain or repeat dumping; avoid publishing private personal data or unsupported allegations.',
  'Keep the complaint acknowledgement and follow up through the official grievance reference.',
]);

export function normaliseCdwText(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function getCdwMaterial(id) {
  return CDW_MATERIALS.find((item) => item.id === id) || null;
}

export function getCdwFacilityRole(id) {
  return CDW_FACILITY_ROLES.find((item) => item.id === id) || null;
}

export function validateCdwFacility(input) {
  const errors = [];
  const name = normaliseCdwText(input?.name);
  const operator = normaliseCdwText(input?.operator);
  const roleId = normaliseCdwText(input?.roleId);
  const city = normaliseCdwText(input?.city);
  const state = normaliseCdwText(input?.state);
  const address = normaliseCdwText(input?.address);
  const sourceUrl = normaliseCdwText(input?.sourceUrl);
  const materials = Array.isArray(input?.materials) ? [...new Set(input.materials)] : [];
  if (name.length < 2 || name.length > 140) errors.push('Facility name must be between 2 and 140 characters.');
  if (operator.length < 2 || operator.length > 140) errors.push('Enter the local authority or legal operator name.');
  if (!getCdwFacilityRole(roleId)) errors.push('Choose a supported C&D facility role.');
  if (city.length < 2 || city.length > 100) errors.push('Enter a valid city or local-body area.');
  if (state.length < 2 || state.length > 80) errors.push('Enter a valid state or union territory.');
  if (address.length < 5 || address.length > 240) errors.push('Enter a public facility address.');
  if (!/^https:\/\//i.test(sourceUrl) || sourceUrl.length > 500) errors.push('Provide an official HTTPS source for this facility.');
  if (!materials.length || materials.some((id) => !getCdwMaterial(id))) errors.push('Select at least one supported material category.');
  const checkedAt = normaliseCdwText(input?.checkedAt);
  if (checkedAt && !validDate(checkedAt)) errors.push('Source checked date must use a valid YYYY-MM-DD date.');
  const status = ['unverified', 'verified', 'closed', 'disputed'].includes(input?.status) ? input.status : 'unverified';
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    facility: {
      id: normaliseCdwText(input.id) || 'cdw-facility-' + Date.now(),
      name,
      operator,
      roleId,
      city,
      state,
      address,
      sourceUrl,
      materials,
      status,
      checkedAt: checkedAt || '',
      provenance: 'User-submitted candidate; not independently verified',
      notes: normaliseCdwText(input.notes).slice(0, 240),
    },
  };
}

export function getCdwFacilityStatus(facility) {
  if (!facility) return { status: 'unknown', label: 'No facility record' };
  if (facility.status === 'closed') return { status: 'closed', label: 'Reported closed — confirm before visiting' };
  if (facility.status === 'disputed') return { status: 'disputed', label: 'Disputed — do not rely on this candidate' };
  if (facility.status !== 'verified') return { status: 'unverified', label: 'Unverified candidate — check local authority record' };
  if (!facility.checkedAt) return { status: 'unverified', label: 'Verification date missing' };
  return { status: 'verified', label: 'Marked verified — reconfirm with local authority before booking' };
}

export function filterCdwFacilities(facilities, filters = {}) {
  const city = normaliseCdwText(filters.city).toLowerCase();
  const state = normaliseCdwText(filters.state).toLowerCase();
  const roleId = normaliseCdwText(filters.roleId);
  const materialId = normaliseCdwText(filters.materialId);
  const query = normaliseCdwText(filters.query).toLowerCase();
  const status = normaliseCdwText(filters.status);
  return (facilities || []).filter((facility) => {
    if (city && facility.city.toLowerCase() !== city) return false;
    if (state && facility.state.toLowerCase() !== state) return false;
    if (roleId && facility.roleId !== roleId) return false;
    if (materialId && !facility.materials.includes(materialId)) return false;
    if (status && getCdwFacilityStatus(facility).status !== status) return false;
    if (query && ![facility.name, facility.operator, facility.city, facility.state, facility.address].join(' ').toLowerCase().includes(query)) return false;
    return true;
  });
}

export function deduplicateCdwFacilities(facilities) {
  const seen = new Map();
  for (const facility of facilities || []) {
    const key = [
      facility.operator.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(),
      facility.address.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(),
      facility.city.toLowerCase(),
      facility.state.toLowerCase(),
      facility.roleId,
    ].join('|');
    if (!seen.has(key)) seen.set(key, facility);
  }
  return [...seen.values()];
}

export function validateCdwFee(input) {
  const errors = [];
  const facilityId = normaliseCdwText(input?.facilityId);
  const amount = Number(input?.amount);
  const currency = normaliseCdwText(input?.currency || 'INR');
  const unit = normaliseCdwText(input?.unit);
  const effectiveFrom = normaliseCdwText(input?.effectiveFrom);
  const effectiveTo = normaliseCdwText(input?.effectiveTo);
  const sourceUrl = normaliseCdwText(input?.sourceUrl);
  if (!facilityId) errors.push('Select a facility candidate for this fee record.');
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) errors.push('Enter a non-negative fee amount within the supported range.');
  if (currency !== 'INR') errors.push('Only INR fee records are supported.');
  if (!['per-trip', 'per-tonne', 'per-kg', 'per-cubic-metre', 'per-item', 'flat'].includes(unit)) errors.push('Choose a supported fee unit.');
  if (!validDate(effectiveFrom)) errors.push('Enter a valid fee effective-from date.');
  if (effectiveTo && (!validDate(effectiveTo) || effectiveTo < effectiveFrom)) errors.push('Fee effective-to date must be valid and not earlier than the start date.');
  if (!/^https:\/\//i.test(sourceUrl)) errors.push('Fee schedule requires an official HTTPS source URL.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    fee: {
      id: 'cdw-fee-' + Date.now(),
      facilityId,
      amount,
      currency,
      unit,
      effectiveFrom,
      effectiveTo,
      sourceUrl,
      status: 'user-entered-unverified',
      note: 'Confirm this charge and effective period with the issuing local authority before booking.',
    },
  };
}

export function getCdwFeeStatus(fee, date = new Date().toISOString().slice(0, 10)) {
  if (!fee) return { status: 'unknown', label: 'No fee schedule' };
  if (fee.status !== 'verified') return { status: 'unverified', label: 'Unverified charge — confirm with the authority' };
  if (fee.effectiveFrom > date) return { status: 'future', label: 'Not yet effective' };
  if (fee.effectiveTo && fee.effectiveTo < date) return { status: 'expired', label: 'Fee schedule expired' };
  return { status: 'current', label: 'Marked current — confirm before payment' };
}

export function validateCdwBooking(input) {
  const errors = [];
  const date = normaliseCdwText(input?.date);
  const facilityId = normaliseCdwText(input?.facilityId);
  const materialId = normaliseCdwText(input?.materialId);
  const quantity = Number(input?.quantity);
  const unit = normaliseCdwText(input?.unit);
  const address = normaliseCdwText(input?.address);
  const contactMethod = normaliseCdwText(input?.contactMethod);
  if (!validDate(date)) errors.push('Choose a valid requested collection date.');
  if (!facilityId) errors.push('Choose a facility candidate before preparing a booking.');
  if (!getCdwMaterial(materialId)) errors.push('Choose a supported material category.');
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000) errors.push('Enter a positive estimated quantity.');
  if (!['kg', 'tonnes', 'cubic-metres', 'trips', 'bags'].includes(unit)) errors.push('Choose a supported quantity unit.');
  if (address.length < 5 || address.length > 240) errors.push('Enter the project collection address.');
  if (!['phone', 'email', 'portal'].includes(contactMethod)) errors.push('Choose a contact method for the authority / operator.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    booking: {
      id: 'cdw-booking-' + Date.now(),
      date,
      facilityId,
      materialId,
      quantity,
      unit,
      address,
      contactMethod,
      notes: normaliseCdwText(input.notes).slice(0, 240),
      status: 'draft-not-submitted',
      createdAt: new Date().toISOString(),
      notice: 'This is a preparation draft only. It has not been sent to the local authority or operator. Confirm charges, availability, quantity limits and collection slot through the official booking channel.',
    },
  };
}

export function validateCdwReceipt(input) {
  const errors = [];
  const bookingId = normaliseCdwText(input?.bookingId);
  const handoverDate = normaliseCdwText(input?.handoverDate);
  const reference = normaliseCdwText(input?.reference);
  const facilityName = normaliseCdwText(input?.facilityName);
  const quantity = Number(input?.quantity);
  const unit = normaliseCdwText(input?.unit);
  if (!bookingId) errors.push('Choose a booking draft or enter a booking reference.');
  if (!validDate(handoverDate)) errors.push('Enter a valid handover date.');
  if (reference.length < 1 || reference.length > 80) errors.push('Receipt reference must be 1 to 80 characters.');
  if (/\b\d{10,12}\b|\b(?:aadhaar|pan|password|otp|account number)\b/i.test(reference)) errors.push('Do not enter identity numbers, passwords, OTPs or bank details.');
  if (facilityName.length < 2 || facilityName.length > 140) errors.push('Enter the receiving facility name.');
  if (!Number.isFinite(quantity) || quantity <= 0) errors.push('Enter a positive handed-over quantity.');
  if (!['kg', 'tonnes', 'cubic-metres', 'trips', 'bags'].includes(unit)) errors.push('Choose a supported quantity unit.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    receipt: {
      id: 'cdw-receipt-' + Date.now(),
      bookingId,
      handoverDate,
      reference,
      facilityName,
      quantity,
      unit,
      createdAt: new Date().toISOString(),
      retention: 'in-memory-only',
    },
  };
}

export function createCdwCorrection(input) {
  const facilityName = normaliseCdwText(input?.facilityName);
  const issueType = normaliseCdwText(input?.issueType);
  const sourceUrl = normaliseCdwText(input?.sourceUrl);
  const details = normaliseCdwText(input?.details);
  const errors = [];
  if (facilityName.length < 2 || facilityName.length > 140) errors.push('Enter the facility name.');
  if (!['closed', 'wrong-location', 'wrong-materials', 'fee-outdated', 'unauthorised-claim', 'other'].includes(issueType)) errors.push('Choose a correction reason.');
  if (sourceUrl && !/^https:\/\//i.test(sourceUrl)) errors.push('Use an official HTTPS source URL.');
  if (details.length < 10 || details.length > 500) errors.push('Describe the issue in 10 to 500 characters.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    draft: {
      id: 'cdw-correction-' + Date.now(),
      facilityName,
      issueType,
      sourceUrl,
      details,
      status: 'draft-not-submitted',
      notice: 'This correction has not been sent. Submit it through the local authority or relevant SPCB / PCC official contact route.',
    },
  };
}

export function getCdwFeeDisplay(fee) {
  if (!fee) return 'No official fee record supplied.';
  return '₹' + Number(fee.amount).toLocaleString('en-IN') + ' ' + fee.currency + ' ' + fee.unit +
    ' · effective ' + fee.effectiveFrom + (fee.effectiveTo ? ' to ' + fee.effectiveTo : ' onward');
}

export function getCdwRulesNotice() {
  return 'The Environment (Construction and Demolition) Waste Management Rules, 2025 superseded the 2016 Rules and came into force on 1 April 2026. Always use the latest CPCB portal notifications and local authority instructions.';
}

export function getCdwFeeNotice() {
  return 'Charges, booking windows, minimum loads and quantity limits are set by the relevant local authority / authorised operator and can vary by city, material, vehicle and service. This release shows no invented fee or limit; only add a fee with an official source and effective dates.';
}

export function getCdwHazardNotice() {
  return 'Asbestos-containing materials, chemicals, paints, e-waste, batteries, biomedical waste and other sector-specific streams must not be mixed into ordinary C&D loads. Confirm the applicable specialist waste route with the competent authority.';
}

export function getCdwBookingNotice() {
  return 'The booking workflow prepares a checklist and a local draft only. It does not reserve a vehicle, confirm a collection slot, submit a request or collect a payment.';
}

export function getCdwReceiptNotice() {
  return 'Booking drafts and handover receipts are stored in page memory only. Export or copy official acknowledgements separately and never enter personal identity numbers, passwords, OTPs or bank details.';
}

export function getCdwFacilitySummary(facilities) {
  const records = facilities || [];
  return {
    total: records.length,
    verified: records.filter((item) => getCdwFacilityStatus(item).status === 'verified').length,
    closed: records.filter((item) => getCdwFacilityStatus(item).status === 'closed').length,
    unverified: records.filter((item) => getCdwFacilityStatus(item).status === 'unverified').length,
  };
}
