export const DOMESTIC_WORKER_STORAGE_KEY = 'civic-help-setu.domestic-worker-welfare-guide.v1';

export const INDIAN_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
]);

export const REGISTRATION_STATES = Object.freeze([
  { value: 'operational', label: 'Operational — source says open' },
  { value: 'announced', label: 'Announced — implementation needs confirmation' },
  { value: 'not-operational', label: 'Not operational — source says unavailable' },
  { value: 'unknown', label: 'Unknown / not verified' },
]);

export const WORKER_GUIDANCE = Object.freeze([
  {
    id: 'registration',
    title: 'Registration and renewal',
    detail: 'Ask the State labour department or notified welfare board whether a domestic-worker registration mechanism is currently accepting applications, what eligibility rules apply and how renewal works.',
  },
  {
    id: 'benefits',
    title: 'Welfare benefits',
    detail: 'Confirm the current benefit name, eligibility, application window, documents and payment process directly from the official State notice. Do not assume a benefit is available because another State offers it.',
  },
  {
    id: 'wages',
    title: 'Wage dispute preparation',
    detail: 'Keep a private record of agreed work, hours, wage dates and amounts. Seek assistance from the labour department, legal services authority or a recognized worker support organization. Do not publish household addresses or employer details.',
  },
  {
    id: 'safety',
    title: 'Workplace abuse or immediate safety concern',
    detail: 'If there is immediate danger, move to a safe place and contact local emergency services or a trusted support organization. For non-immediate complaints, ask the State labour department or legal services authority about safe referral options.',
  },
  {
    id: 'privacy',
    title: 'Protect personal information',
    detail: 'Do not upload identity documents, bank details, employer addresses, household photographs or private contact information to public forms or community posts.',
  },
]);

export function normalizeStateName(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateStateSource(source) {
  const errors = [];
  if (!source?.department?.trim()) errors.push('Labour department or welfare board is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official source URL must use HTTPS.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function getStateRecordState(record, now = Date.now()) {
  if (!record) return { status: 'unknown', label: 'State information not verified', detail: 'No State-specific domestic-worker record is loaded.' };
  if (record.registrationStatus === 'unknown') return { status: 'unknown', label: 'Registration status unknown', detail: 'No current official record establishes whether registration is operational.' };
  const errors = validateStateSource(record.source);
  if (errors.length) return { status: 'incomplete', label: 'Source record incomplete', detail: errors.join(' ') };
  const checked = Date.parse(record.source.checkedAt);
  if (now - checked > 90 * 86400000 || checked > now + 60000) return { status: 'stale', label: 'State information needs rechecking', detail: 'Reconfirm current implementation, eligibility and benefit notices with the State authority.' };
  return { status: record.registrationStatus, label: REGISTRATION_STATES.find((item) => item.value === record.registrationStatus)?.label || 'Unknown', detail: 'Source details are entered; confirm directly with the issuing State authority.' };
}

export function validateStateProfile(input) {
  const errors = [];
  if (!INDIAN_STATES_AND_UTS.includes(input?.state)) errors.push('Choose a listed State or Union Territory.');
  if (!REGISTRATION_STATES.some((item) => item.value === input?.registrationStatus)) errors.push('Choose a supported registration status.');
  if (!input?.eligibility?.trim()) errors.push('Eligibility details are required; enter “not published” if unavailable.');
  if (!input?.renewal?.trim()) errors.push('Renewal details are required; enter “not published” if unavailable.');
  if (!input?.benefits?.trim()) errors.push('Benefit details are required; enter “not published” if unavailable.');
  if (!input?.complaintRoute?.trim()) errors.push('Complaint / referral route is required; enter “not published” if unavailable.');
  errors.push(...validateStateSource(input?.source));
  return [...new Set(errors)];
}

export function createStateProfile(input, id = 'domestic-worker-state-' + Date.now()) {
  const errors = validateStateProfile(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    profile: {
      id,
      state: input.state,
      registrationStatus: input.registrationStatus,
      eligibility: input.eligibility.trim().slice(0, 500),
      renewal: input.renewal.trim().slice(0, 300),
      benefits: input.benefits.trim().slice(0, 500),
      complaintRoute: input.complaintRoute.trim().slice(0, 500),
      source: { ...input.source },
      submittedAt: new Date().toISOString(),
      origin: 'community-entered',
      reviewStatus: 'pending-review',
    },
  };
}

export function filterStateProfiles(profiles, query = '') {
  const normalized = normalizeStateName(query);
  if (!normalized) return profiles || [];
  return (profiles || []).filter((profile) =>
    normalizeStateName([profile.state, profile.source?.department].join(' ')).includes(normalized)
  );
}

export function createPrivateFollowUp(input, id = 'worker-follow-up-' + Date.now()) {
  if (!input?.state || !INDIAN_STATES_AND_UTS.includes(input.state)) return { ok: false, error: 'Choose a State or Union Territory.' };
  if (!input?.date || !Number.isFinite(Date.parse(input.date))) return { ok: false, error: 'Enter a valid follow-up date.' };
  if (!input?.event?.trim() || input.event.length > 180) return { ok: false, error: 'Enter an event description of 180 characters or fewer.' };
  if (/\b(?:aadhaar|account number|phone number|employer address|house no|full name)\b/i.test(input.event)) return { ok: false, error: 'Do not include identity, bank, phone or household details in this private note.' };
  return { ok: true, entry: { id, state: input.state, date: new Date(input.date).toISOString(), event: input.event.trim(), status: 'private-local-note', createdAt: new Date().toISOString() } };
}

export function readDomesticWorkerWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(DOMESTIC_WORKER_STORAGE_KEY) || '{}');
    return {
      profiles: Array.isArray(value.profiles) ? value.profiles : [],
      followUps: Array.isArray(value.followUps) ? value.followUps : [],
    };
  } catch {
    return { profiles: [], followUps: [], error: 'Saved local welfare guide data could not be read.' };
  }
}

export function writeDomesticWorkerWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(DOMESTIC_WORKER_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy your private notes before leaving.' };
  }
}
