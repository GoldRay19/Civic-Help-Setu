const HAZARD_LEVELS = new Set(['routine', 'urgent', 'immediate-danger']);
const SUPPLY_STATES = new Set(['not-delivered', 'booking-blocked', 'distributor-closed', 'suspected-diversion', 'unknown']);
const SENSITIVE = [/\b\d{12}\b/, /\b(?:otp|password|pin)\b/i, /\b(?:bank account|ifsc)\b/i];

export function classifyLpgSupplyConcern(input = {}) {
  const text = [input.concern, input.observation].filter(Boolean).join(' ');
  const danger = /fire|explosion|gas leak|hissing|cylinder damage/i.test(text);
  const urgency = danger ? 'immediate-danger' : input.urgency || 'routine';
  return {
    urgency: HAZARD_LEVELS.has(urgency) ? urgency : 'routine',
    supplyState: SUPPLY_STATES.has(input.supplyState) ? input.supplyState : 'unknown',
    adviseEmergencyServices: danger,
    adviseDistributorComplaint: !danger,
    instruction: danger
      ? 'Move away, avoid switches/flames, warn others from a safe distance and contact local emergency services. Do not handle the cylinder.'
      : 'Use the distributor or oil-marketing-company channel published on an official source; retain the acknowledgement privately.',
  };
}

export function validateLpgSupplyReport(input = {}) {
  const errors = {};
  const required = ['district', 'locality', 'supplyState', 'observedOn', 'officialSource'];
  required.forEach((key) => {
    if (!String(input[key] || '').trim()) errors[key] = 'This field is required.';
  });
  if (input.supplyState && !SUPPLY_STATES.has(input.supplyState)) errors.supplyState = 'Choose a listed supply disruption type.';
  if (input.observation && String(input.observation).length > 500) errors.observation = 'Keep the observation within 500 characters.';
  if (SENSITIVE.some((pattern) => pattern.test(String(input.observation || '')))) errors.observation = 'Remove identity numbers and credentials.';
  try {
    const url = new URL(String(input.officialSource || ''));
    if (url.protocol !== 'https:' || url.username || url.password) errors.officialSource = 'Use a public HTTPS authority source.';
  } catch { if (input.officialSource) errors.officialSource = 'Enter a valid HTTPS source.'; }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function buildLpgFollowUpChecklist(report = {}) {
  const result = classifyLpgSupplyConcern(report);
  if (result.adviseEmergencyServices) return ['Move away from the cylinder and affected area.', 'Do not operate electrical switches or create a flame.', 'Contact local emergency responders from a safe location.', 'Do not attempt to transport or repair the cylinder.'];
  return ['Confirm the distributor and service area from an official source.', 'Record the booking or service date without publishing consumer identifiers.', 'Submit the concern through the published distributor channel.', 'Retain the complaint acknowledgement privately.', 'Escalate through the oil-marketing company grievance route if unresolved.'];
}
