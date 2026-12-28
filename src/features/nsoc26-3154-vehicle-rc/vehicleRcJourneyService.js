export const VEHICLE_SOURCE_CHECKED_AT = '2026-12-28';

export const VEHICLE_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
]);

export const VEHICLE_TRANSACTIONS = Object.freeze([
  {
    id: 'sale-within-state',
    title: 'Ownership transfer — sale within the same State',
    forms: ['Form 29', 'Form 30'],
    deadline: 'Transferor reports the sale in Form 29; transferee applies in Form 30 within 14 days under the published Parivahan guidance.',
    responsible: 'Registering Authority / RTO for the vehicle and parties’ jurisdiction; VAHAN service availability depends on State / RTO configuration.',
    checklist: [
      'Confirm the seller and purchaser details match the registration certificate and sale record.',
      'Seller submits sale intimation in Form 29 and buyer applies in Form 30 through the current VAHAN / RTO route.',
      'Check current insurance, PUC, registration certificate, address proof and any State-specific supporting documents.',
      'Clear applicable road tax, challans or other dues where required by the RTO.',
      'Pay the fee shown in the official VAHAN fee panel for this vehicle class and jurisdiction.',
      'Keep the acknowledgement and verify that the RC record shows the transferee as registered owner.',
    ],
    sourceIds: ['ownership-guidance', 'form-29', 'form-30', 'vahan-portal'],
  },
  {
    id: 'sale-interstate',
    title: 'Ownership transfer — vehicle registered in another State',
    forms: ['Form 29', 'Form 30', 'Form 28 (NOC)'],
    deadline: 'Published Parivahan guidance states 45 days for the transferee’s Form 30 application in an inter-State transfer. Confirm the current process and any re-assignment requirement with both RTOs.',
    responsible: 'Original registering authority for NOC / clearance and destination RTO for transfer / new registration mark as applicable.',
    checklist: [
      'Confirm whether Form 28 NOC is required and apply to the original registering authority.',
      'Check for outstanding tax, challans, permit and fitness clearances, especially for transport vehicles.',
      'Submit Form 29 / Form 30 and required NOC / clearance documents through the official process.',
      'Ask the destination RTO whether a new registration mark, road-tax adjustment or additional State form is required.',
      'Pay only the amount generated in the official VAHAN / State RTO fee panel.',
      'Retain the NOC, acknowledgements and destination-RTO receipt; verify the updated RC after processing.',
    ],
    sourceIds: ['ownership-guidance', 'noc-guidance', 'form-28', 'form-29', 'form-30', 'vahan-portal'],
  },
  {
    id: 'inheritance',
    title: 'Ownership transfer — death of registered owner',
    forms: ['Form 31'],
    deadline: 'Published Parivahan guidance says apply in Form 31 within three months. A successor intending to use the vehicle during the interim period must check the separate 30-day intimation condition with the RTO.',
    responsible: 'RTO / Registering Authority that holds the vehicle registration record; legal succession documents may need verification.',
    checklist: [
      'Confirm who is legally entitled to succeed to possession / ownership and whether other legal heirs’ declarations or consent are required.',
      'Notify the registering authority within the applicable period if the successor intends to use the vehicle during the interim period.',
      'Apply in Form 31 and ask the RTO for its current succession / legal-heir evidence list.',
      'Prepare death certificate, existing RC, insurance, PUC, address evidence and succession / heir documents as required by the RTO.',
      'If the vehicle is under hire-purchase / lease / hypothecation, obtain the financier’s required consent or instructions before transfer.',
      'Pay the official fee shown by VAHAN / RTO and retain the acknowledgement.',
    ],
    sourceIds: ['ownership-guidance', 'form-31', 'vahan-portal'],
  },
  {
    id: 'address-change',
    title: 'Change of registered owner address',
    forms: ['Form 33'],
    deadline: 'Published Parivahan guidance states that the owner should apply within 14 days of the address change. Confirm the destination RTO and current State-specific documents.',
    responsible: 'Registering Authority in whose jurisdiction the new address falls; original RTO / NOC may be relevant for certain inter-State moves.',
    checklist: [
      'Confirm whether the new address is within the same RTO, another RTO in the State or another State.',
      'Apply in Form 33 and provide the registration certificate and proof of new address.',
      'Check current insurance, PUC and financier NOC requirements if hypothecation is still recorded.',
      'Ask whether an NOC / new registration mark / tax adjustment is required for an inter-State move.',
      'Pay the fee shown by the official VAHAN portal for the vehicle and destination RTO.',
      'Verify that the RC and VAHAN record reflect the corrected address.',
    ],
    sourceIds: ['address-guidance', 'form-33', 'vahan-portal'],
  },
  {
    id: 'hypothecation-closure',
    title: 'Loan closure — termination of hypothecation',
    forms: ['Form 35'],
    deadline: 'Apply after the financier confirms that the loan / hire-purchase / lease dues are cleared and issues the required no-dues / NOC documents.',
    responsible: 'Registering Authority holding the RC record; financier must sign / consent as required.',
    checklist: [
      'Confirm that all loan dues, charges and any foreclosure amount have been cleared with the financier.',
      'Obtain the financier’s no-dues certificate / NOC and required signed Form 35 copies.',
      'Check the RC, insurance, address proof and any State-specific supporting documents required by the RTO.',
      'Submit Form 35 through VAHAN / the RTO and pay the fee shown for the selected vehicle class.',
      'If the financier refuses an NOC or records dues as outstanding, resolve the account with the financier before filing a routine closure request.',
      'Verify that the hypothecation entry is removed from the RC / VAHAN record after approval.',
    ],
    sourceIds: ['hypothecation-guidance', 'form-35', 'vahan-portal'],
  },
  {
    id: 'duplicate-rc',
    title: 'Duplicate Registration Certificate',
    forms: ['Form 26'],
    deadline: 'Apply to the last registering authority that issued the RC; report loss / destruction and notify the registering authority as directed by the current procedure.',
    responsible: 'Last registering authority that issued the RC.',
    checklist: [
      'If the RC is lost or destroyed, follow the local police-report / written-intimation requirement before applying.',
      'Apply in Form 26 to the last registering authority.',
      'Prepare insurance, PUC, address proof and any affidavit / police certificate required by the RTO.',
      'Clear any traffic challan / tax dues where the RTO requires it.',
      'Pay the fee shown in the official VAHAN fee panel.',
      'Verify the new RC details against the original registration record.',
    ],
    sourceIds: ['duplicate-rc-guidance', 'form-26', 'vahan-portal'],
  },
]);

export const VEHICLE_OFFICIAL_SOURCES = Object.freeze([
  { id: 'vahan-portal', title: 'VAHAN 4.0 — Vehicle Related Services', url: 'https://vahan.parivahan.gov.in/vahanservice/', summary: 'Official portal for vehicle-related services, State / RTO selection, application, document upload, fee panel, payment and status workflow.' },
  { id: 'ownership-guidance', title: 'Parivahan — Transfer of Ownership', url: 'https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-ownership.html', summary: 'Official guidance for sale, inheritance and auction transfer, Forms 29 / 30 / 31 / 32, timelines and document checklists.' },
  { id: 'address-guidance', title: 'Parivahan — Change of Address', url: 'https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-address-change.html', summary: 'Official Form 33 guidance, 14-day timeline and address-change documents.' },
  { id: 'hypothecation-guidance', title: 'Parivahan — Hypothecation Termination', url: 'https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-hp-termination.html', summary: 'Official Form 35 guidance, financier signatures, no-dues certificate and special cases.' },
  { id: 'duplicate-rc-guidance', title: 'Parivahan — Duplicate RC', url: 'https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-duplicate-rc.html', summary: 'Official Form 26 guidance and police / RTO intimation steps for lost or damaged RC.' },
  { id: 'noc-guidance', title: 'Parivahan — No Objection Certificate', url: 'https://mparivahan.parivahan.gov.in/mstatic/english/rc-info-no-objection.html', summary: 'Official Form 28 guidance for moving / transferring a vehicle outside the registering authority jurisdiction.' },
  { id: 'form-26', title: 'Form 26 — Duplicate RC', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/FORM-26.pdf', summary: 'Official application form for issue of duplicate registration certificate.' },
  { id: 'form-28', title: 'Form 28 — NOC', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/FORM-28.pdf', summary: 'Official application for grant of no objection certificate.' },
  { id: 'form-29', title: 'Form 29 — Transferor notice', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/FORM-29.pdf', summary: 'Official notice of transfer of ownership.' },
  { id: 'form-30', title: 'Form 30 — Transfer application', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/form%2030.pdf', summary: 'Official application for intimation and transfer of ownership.' },
  { id: 'form-31', title: 'Form 31 — Succession transfer', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/cmvr/FORM-31.pdf', summary: 'Official application for transfer to nominee / successor.' },
  { id: 'form-33', title: 'Form 33 — Address change', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/cmvr/FORM-33.pdf', summary: 'Official intimation of change of address in the RC and office records.' },
  { id: 'form-35', title: 'Form 35 — Hypothecation termination', url: 'https://parivahan.gov.in/sites/default/files/DownloadForm/cmvr/FORM-35.pdf', summary: 'Official application for termination of hire-purchase / lease / hypothecation agreement.' },
]);

export const VEHICLE_STATE_NOTES = Object.freeze(
  VEHICLE_STATES_AND_UTS.map((name) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
    status: 'rto-configuration-varies',
    note: 'Service availability, required documents, appointment rules, fee components and contact routes depend on the selected State / RTO and vehicle class. Check the live VAHAN portal and State Transport Department notice for this transaction.',
    portalUrl: 'https://vahan.parivahan.gov.in/vahanservice/',
  }))
);

export const VEHICLE_RECEIPT_STATUSES = Object.freeze([
  'draft-preparation',
  'submitted',
  'fee-paid',
  'appointment-booked',
  'documents-under-review',
  'deficiency-raised',
  'approved',
  'rc-updated',
  'rejected',
]);

export const HYPOTHECATION_CASES = Object.freeze([
  {
    id: 'loan-active',
    title: 'Loan still active / dues outstanding',
    outcome: 'Do not use the routine Form 35 closure path. Ask the financier for the current outstanding statement and resolve the account / dispute first.',
  },
  {
    id: 'loan-paid-noc-pending',
    title: 'Loan paid but NOC / no-dues certificate pending',
    outcome: 'Request written confirmation and a no-dues / NOC timeline from the financier. Keep the closure acknowledgement; the RTO may require the financier-signed Form 35.',
  },
  {
    id: 'noc-issued',
    title: 'Loan paid and financier NOC issued',
    outcome: 'Prepare Form 35 with the financier’s required signature / consent and submit through the VAHAN / RTO process.',
  },
  {
    id: 'financier-dispute',
    title: 'Financier disputes closure or refuses consent',
    outcome: 'Do not declare the loan closed without evidence. Resolve the dispute through the lender grievance / nodal officer and, where applicable, the RBI CMS or legal route before asking the RTO to remove the entry.',
  },
  {
    id: 'owner-deceased',
    title: 'Registered owner deceased and loan / hypothecation remains',
    outcome: 'The successor may need both succession evidence and financier consent. Ask the RTO and financier for the combined Form 31 / hypothecation procedure; do not assume the lien ends on death.',
  },
]);

export const VEHICLE_TRANSACTION_PREPARATION = Object.freeze([
  'Identify the exact transaction: sale, inter-State transfer, inheritance, address change, hypothecation closure or duplicate RC.',
  'Confirm the registering authority / RTO shown on the current RC and the destination RTO if the vehicle is moving.',
  'Check whether the vehicle has outstanding tax, challans, permit / fitness conditions or an active financier entry.',
  'Open the official VAHAN portal and select the State, RTO, vehicle class and exact service before relying on a document list or fee.',
  'Use only the current official form version linked by Parivahan / the selected RTO.',
  'Do not send OTPs, passwords, full chassis / engine numbers, RC images or identity documents to this workspace or an unverified agent.',
  'Keep the official application acknowledgement, payment receipt and deficiency memo in a private record.',
]);

export const VEHICLE_PENDING_ESCALATION = Object.freeze([
  'Check the application status on the official VAHAN portal using the private credentials / reference requested by that portal; this guide does not collect them.',
  'Read any deficiency memo carefully and ask the processing RTO which document or verification remains pending.',
  'For an appointment or inspection issue, contact the selected RTO / Registering Authority using the State Transport Department’s published contact details.',
  'For VAHAN technical errors, use the official VAHAN helpdesk: helpdesk-vahan@gov.in or 0120-4925505 (published hours 6:00 a.m.–10:00 p.m.).',
  'If no decision is made after the published service timeline, submit a written status request / grievance to the RTO and then the State Transport Department grievance channel.',
  'Keep the acknowledgement, payment receipt, appointment proof and written replies; do not make repeated payments unless the official portal confirms the earlier payment failed.',
]);

export function getVehicleTransaction(transactionId) {
  return VEHICLE_TRANSACTIONS.find((item) => item.id === transactionId) || null;
}

export function getVehicleState(stateId) {
  return VEHICLE_STATE_NOTES.find((state) => state.id === stateId) || null;
}

export function getVehicleSourcesForTransaction(transactionId) {
  const transaction = getVehicleTransaction(transactionId);
  if (!transaction) return [];
  return VEHICLE_OFFICIAL_SOURCES.filter((source) => transaction.sourceIds.includes(source.id));
}

export function getHypothecationCase(caseId) {
  return HYPOTHECATION_CASES.find((item) => item.id === caseId) || null;
}

export function getVehicleFormFreshness(source, now = Date.now()) {
  if (!source?.url || !VEHICLE_SOURCE_CHECKED_AT) return { status: 'unknown', label: 'Source date unavailable' };
  const checked = Date.parse(VEHICLE_SOURCE_CHECKED_AT);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'unknown', label: 'Source date invalid' };
  if (now - checked > 365 * 86400000) return { status: 'stale', label: 'Recheck the current form / RTO notice' };
  return { status: 'recent', label: 'Official source checked recently; confirm live RTO instructions' };
}

export function getVehicleFeeNotice() {
  return 'Vehicle RC fees and State road-tax components vary by vehicle class, transaction, age, State and RTO. The fee panel shown after selecting the exact service in VAHAN is the payable amount to confirm. This guide does not hard-code a fee.';
}

export function getVehicleStateVariationNotice() {
  return 'VAHAN service availability, authentication, document upload, appointment / physical verification, fee components and local forms vary by State and RTO. The state list is a jurisdiction selector, not a claim that every service is contactless in every RTO.';
}

export function getVehicleSecurityNotice() {
  return 'Never share a VAHAN OTP, login password, full chassis / engine number, full RC image, Aadhaar or banking details in this workspace or with an unverified agent. Enter sensitive details only in the official VAHAN portal or an authorised RTO channel.';
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateVehicleTransactionDraft(input) {
  const errors = [];
  const stateId = String(input?.stateId || '').trim();
  const transactionId = String(input?.transactionId || '').trim();
  const rtoName = String(input?.rtoName || '').trim();
  const vehicleClass = String(input?.vehicleClass || '').trim();
  const referenceAlias = String(input?.referenceAlias || '').trim();
  const privateNote = String(input?.privateNote || '').trim();
  if (!getVehicleState(stateId)) errors.push('Choose the State / UT for the registering authority.');
  if (!getVehicleTransaction(transactionId)) errors.push('Choose a supported RC transaction.');
  if (rtoName.length < 2 || rtoName.length > 120) errors.push('Enter the public RTO / registering authority name.');
  if (!['motorcycle', 'private-lmv', 'transport-lmv', 'goods-vehicle', 'passenger-vehicle', 'other'].includes(vehicleClass)) errors.push('Choose a vehicle class.');
  if (referenceAlias.length > 40) errors.push('Private reference alias must be 40 characters or fewer.');
  if (privateNote.length > 240) errors.push('Private note must be 240 characters or fewer.');
  const sensitive = [
    /\b(?:registration number|vehicle number|chassis number|engine number|vin|otp|password|aadhaar|pan number|bank account|mobile number|phone number|full address)\b/i,
    /\b[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}\b/i,
    /\b\d{10,17}\b/,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  ];
  if (sensitive.some((pattern) => pattern.test([referenceAlias, privateNote].join(' ')))) errors.push('Remove vehicle registration / chassis / engine numbers, OTPs, passwords and personal identifiers.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    draft: {
      id: 'vehicle-transaction-' + Date.now(),
      stateId,
      transactionId,
      rtoName,
      vehicleClass,
      referenceAlias,
      privateNote,
      status: 'draft-preparation',
      createdAt: new Date().toISOString(),
      notice: 'This is a local preparation draft only. It has not been submitted to VAHAN or the RTO.',
    },
  };
}

export function validateVehicleReceipt(input) {
  const errors = [];
  const transactionId = String(input?.transactionId || '').trim();
  const date = String(input?.date || '').trim();
  const rtoName = String(input?.rtoName || '').trim();
  const status = String(input?.status || '').trim();
  const alias = String(input?.alias || '').trim();
  const note = String(input?.note || '').trim();
  if (!getVehicleTransaction(transactionId)) errors.push('Choose the transaction type.');
  if (!isValidIsoDate(date)) errors.push('Enter a valid receipt / status date.');
  if (rtoName.length < 2 || rtoName.length > 120) errors.push('Enter the RTO / registering authority name.');
  if (!VEHICLE_RECEIPT_STATUSES.includes(status)) errors.push('Choose a supported application status.');
  if (alias.length > 40 || note.length > 240) errors.push('Alias or note is too long.');
  if (/\b(?:registration number|vehicle number|chassis number|engine number|vin|otp|password|aadhaar|pan number|bank account|mobile number|phone number)\b/i.test([alias, note].join(' ')) || /\b[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{1,4}\b/i.test(alias + ' ' + note) || /\b\d{10,17}\b/.test(alias + ' ' + note) || /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(alias + ' ' + note)) errors.push('Remove vehicle identifiers, OTPs, passwords and personal details from the receipt log.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    receipt: {
      id: 'vehicle-receipt-' + Date.now(),
      transactionId,
      date,
      rtoName,
      status,
      alias,
      note,
      createdAt: new Date().toISOString(),
      privacy: 'local-non-identifying-receipt-log',
    },
  };
}

export function getVehicleDeadlineNotice(transactionId) {
  const transaction = getVehicleTransaction(transactionId);
  return transaction?.deadline || 'Check the current statutory and State / RTO timeline before applying.';
}

export function getHypothecationSafetyNotice() {
  return 'A financier NOC / no-dues certificate and owner / financier signatures may be required for Form 35. If dues are disputed, the registered owner is deceased or the vehicle is being transferred at the same time, ask the RTO and financier for the correct combined route.';
}
