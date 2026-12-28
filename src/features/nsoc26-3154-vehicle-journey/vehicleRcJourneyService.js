export const VEHICLE_JOURNEY_STORAGE_KEY = 'civic-help-setu.vehicle-rc-journey.v1';

export const VEHICLE_PATHWAYS = Object.freeze([
  {
    value: 'sale-transfer',
    label: 'Sale / purchase ownership transfer',
    purpose: 'Transfer the registered owner after a sale or purchase.',
    checklist: [
      'Confirm the current registered owner and receiving RTO jurisdiction through the official record.',
      'Ask the RTO / official portal for the current transfer forms and seller / buyer declarations.',
      'Confirm whether the vehicle is under finance and whether a financier consent or hypothecation step is needed.',
      'Check the notified fee, tax or additional charge for the transaction and retain the official payment receipt.',
      'Submit the application through the official RTO / portal and retain the acknowledgement number.',
      'Check the application status and confirm the updated registration certificate after approval.',
    ],
  },
  {
    value: 'inheritance-transfer',
    label: 'Transfer after death / inheritance',
    purpose: 'Understand the documents and authority route for transfer to a legal heir or successor.',
    checklist: [
      'Contact the RTO responsible for the current vehicle registration and ask for its current succession / transfer checklist.',
      'Confirm which legal-heir, succession, death-certificate or consent evidence is required in that jurisdiction.',
      'Check whether a financier or insurer must be contacted before the transfer.',
      'Submit only the documents requested through the official channel; do not upload originals to this workspace.',
      'Retain the acknowledgement and follow up with the RTO using its official status channel.',
    ],
  },
  {
    value: 'address-change',
    label: 'Address change in registration certificate',
    purpose: 'Update the registered address after a move.',
    checklist: [
      'Confirm whether the new address is within the same RTO jurisdiction or requires an inter-RTO / State process.',
      'Ask for the current address-change form and accepted proof list.',
      'Check whether a physical inspection, tax clearance or NOC applies in the specific case.',
      'Pay only the notified fee through the official payment route and retain the receipt.',
      'Verify the corrected address on the updated registration certificate.',
    ],
  },
  {
    value: 'hypothecation-termination',
    label: 'Loan closure / hypothecation termination',
    purpose: 'Remove a financier interest after the vehicle loan is closed.',
    checklist: [
      'Obtain the financier’s official loan-closure / no-dues document and confirm whether it is sufficient for the RTO.',
      'Ask the RTO for the current hypothecation-termination form and any required financier confirmation.',
      'Check whether the original RC or other proof is required and how the authority accepts it.',
      'Submit the request through the official channel and keep the acknowledgement.',
      'Verify that the financier / hypothecation entry has been updated in the registration record.',
    ],
  },
  {
    value: 'duplicate-rc',
    label: 'Duplicate / replacement registration certificate',
    purpose: 'Request a replacement when an RC is lost, damaged or unavailable.',
    checklist: [
      'Ask the RTO for the current duplicate-RC form, declaration and any police report requirement.',
      'Confirm the current fee and whether the application is online or requires an in-person step.',
      'Do not post a copy of the RC, vehicle registration number or identity document publicly.',
      'Submit through the official RTO / portal and retain the acknowledgement.',
      'Verify the issued replacement certificate and keep the receipt.',
    ],
  },
]);

export function normalizeVehicleText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateRtoSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('RTO / transport authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function getRtoSourceState(source, now = Date.now()) {
  if (!source?.authority || !source?.url || !source?.checkedAt) return { status: 'unknown', label: 'RTO source not verified', detail: 'No current official RTO source is attached.' };
  const checked = Date.parse(source.checkedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Source date invalid', detail: 'Check the source date.' };
  if (now - checked > 90 * 86400000) return { status: 'stale', label: 'RTO information needs rechecking', detail: 'Forms, fees and local process details may have changed.' };
  return { status: 'current', label: 'Official source details entered', detail: 'The source is user-entered and should be confirmed with the RTO.' };
}

export function validateVehicleTransaction(input) {
  const errors = [];
  if (!VEHICLE_PATHWAYS.some((item) => item.value === input?.type)) errors.push('Choose a supported transaction type.');
  if (!input?.caseLabel?.trim() || input.caseLabel.length > 60) errors.push('Enter a private case label of 60 characters or fewer.');
  if (/\b(?:registration number|vehicle number|chassis|engine number|aadhaar|otp|password)\b/i.test(input.caseLabel) || /\b\d{8,}\b/.test(input.caseLabel)) errors.push('Do not include vehicle identifiers, identity numbers, OTPs or passwords in the case label.');
  if (!input?.state?.trim() || input.state.length > 80) errors.push('State / Union Territory is required.');
  if (!input?.rtoName?.trim() || input.rtoName.length > 120) errors.push('Responsible RTO is required; enter “not confirmed” if unknown.');
  if ((input?.notes || '').length > 400) errors.push('Notes must be 400 characters or fewer.');
  if (input?.source) errors.push(...validateRtoSource(input.source));
  return [...new Set(errors)];
}

export function createVehicleTransaction(input, id = 'vehicle-case-' + Date.now()) {
  const errors = validateVehicleTransaction(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    transaction: {
      id,
      type: input.type,
      caseLabel: input.caseLabel.trim(),
      state: input.state.trim(),
      rtoName: input.rtoName.trim(),
      notes: String(input.notes || '').trim(),
      source: input.source ? { ...input.source } : null,
      createdAt: new Date().toISOString(),
      privacy: 'private-local-no-vehicle-or-identity-number',
    },
  };
}

export function buildVehicleChecklist(type, sourceDetails = {}) {
  const pathway = VEHICLE_PATHWAYS.find((item) => item.value === type);
  if (!pathway) return [];
  return [
    ...pathway.checklist,
    sourceDetails.formName ? 'Official form recorded: ' + sourceDetails.formName : 'Confirm the current official form name and version with the RTO.',
    sourceDetails.fee ? 'Notified fee entered: ' + sourceDetails.fee + ' — reconfirm before payment.' : 'Confirm the notified fee and effective date before payment.',
    'Never share an OTP, password or full identity document in a public comment or this workspace.',
  ];
}

export function createVehicleTimelineEntry(input, id = 'vehicle-event-' + Date.now()) {
  if (!input?.transactionId) return { ok: false, error: 'Choose a transaction case.' };
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) return { ok: false, error: 'Enter a valid follow-up date.' };
  if (!input?.event?.trim() || input.event.length > 180) return { ok: false, error: 'Enter an event description of 180 characters or fewer.' };
  if (/\b(?:otp|password|aadhaar|chassis number|engine number|vehicle registration number)\b/i.test(input.event)) return { ok: false, error: 'Do not include OTPs, passwords, identity or vehicle identifiers.' };
  return { ok: true, entry: { id, transactionId: input.transactionId, date: new Date(input.date).toISOString(), event: input.event.trim(), status: input.status || 'recorded', createdAt: new Date().toISOString() } };
}

export function createVehicleReceipt(input, id = 'vehicle-receipt-' + Date.now()) {
  if (!input?.transactionId) return { ok: false, error: 'Choose a transaction case.' };
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) return { ok: false, error: 'Enter a valid receipt date.' };
  if (!input?.reference?.trim() || input.reference.length > 80) return { ok: false, error: 'Receipt / acknowledgement reference is required and must be 80 characters or fewer.' };
  return { ok: true, receipt: { id, transactionId: input.transactionId, date: new Date(input.date).toISOString(), reference: input.reference.trim(), description: String(input.description || '').trim().slice(0, 180), createdAt: new Date().toISOString(), privateLocal: true } };
}

export function readVehicleWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(VEHICLE_JOURNEY_STORAGE_KEY) || '{}');
    return {
      transactions: Array.isArray(value.transactions) ? value.transactions : [],
      timeline: Array.isArray(value.timeline) ? value.timeline : [],
      receipts: Array.isArray(value.receipts) ? value.receipts : [],
    };
  } catch {
    return { transactions: [], timeline: [], receipts: [], error: 'Saved vehicle journey data could not be read.' };
  }
}

export function writeVehicleWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(VEHICLE_JOURNEY_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy your acknowledgement references before leaving.' };
  }
}
