export const GROUNDWATER_WORKSPACE_KEY = 'civic-help-setu.groundwater-permission-guide.v1';

export const EXTRACTION_USES = Object.freeze([
  { value: 'domestic', label: 'Domestic use' },
  { value: 'agricultural', label: 'Agricultural use' },
  { value: 'industrial', label: 'Industrial use' },
  { value: 'institutional', label: 'Institutional use' },
]);

export const RULE_STATUSES = Object.freeze([
  { value: 'required', label: 'Registration / permission required' },
  { value: 'conditional', label: 'Conditional requirement' },
  { value: 'exempt', label: 'Exemption stated in source' },
  { value: 'not-required', label: 'No requirement stated in source' },
  { value: 'unknown', label: 'Unknown / needs confirmation' },
]);

export const EXISTING_WELL_CHECKLIST = Object.freeze([
  'Identify the State / district groundwater authority and the competent central authority, if applicable.',
  'Check whether the existing borewell has a registration, NOC or permission reference under the current notification.',
  'Confirm the permitted use category and whether a change of use requires a fresh application.',
  'Ask whether renewal, metering, abstraction reporting or a periodic compliance return applies.',
  'Retain the current approval, fee receipt and any authority inspection correspondence.',
  'Use the authority’s official portal or office for corrections, renewal and status checks.',
]);

export const PUBLIC_OBJECTION_CHECKLIST = Object.freeze([
  'Find the official public notice and record its publication date, authority and objection deadline.',
  'Check whether the notice provides a public comment, hearing or objection route for the relevant jurisdiction.',
  'Describe only observed facts and distinguish them from assumptions about aquifer impact.',
  'Attach the source notice and submit through the published authority channel before the deadline.',
  'Retain the acknowledgement and any written response.',
]);

export function normalizeGroundwaterText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateGroundwaterSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Competent groundwater authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official rule / notification URL must use HTTPS.');
  if (!source?.publishedAt || !Number.isFinite(Date.parse(source.publishedAt))) errors.push('Publication date is required.');
  if (!source?.effectiveFrom || !Number.isFinite(Date.parse(source.effectiveFrom))) errors.push('Effective-from date is required.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Last-checked date is required.');
  if (source?.effectiveTo && !Number.isFinite(Date.parse(source.effectiveTo))) errors.push('Effective-to date is invalid.');
  return errors;
}

export function getGroundwaterRuleState(rule, selectedDate = new Date().toISOString().slice(0, 10), now = Date.now()) {
  if (!rule) return { status: 'unknown', label: 'Jurisdiction rule not loaded', detail: 'No current State / district source is available for this use category.' };
  const errors = validateGroundwaterSource(rule.source);
  if (errors.length) return { status: 'incomplete', label: 'Rule source incomplete', detail: errors.join(' ') };
  if (!EXTRACTION_USES.some((item) => item.value === rule.useCategory)) return { status: 'incomplete', label: 'Use category missing', detail: 'A specific extraction use category is required.' };
  const effectiveDate = Date.parse(selectedDate);
  const start = Date.parse(rule.source.effectiveFrom);
  const end = rule.source.effectiveTo ? Date.parse(rule.source.effectiveTo) : Infinity;
  const checked = Date.parse(rule.source.checkedAt);
  if (!Number.isFinite(effectiveDate) || effectiveDate < start || effectiveDate > end) return { status: 'out-of-range', label: 'Rule not effective on selected date', detail: 'The selected date is outside the source effective period.' };
  if (checked > now + 60000 || now - checked > 180 * 86400000) return { status: 'stale', label: 'Rule needs rechecking', detail: 'Reconfirm the current notification with the competent authority.' };
  if (rule.status === 'exempt' && !rule.exemptionText?.trim()) return { status: 'incomplete-exemption', label: 'Exemption not substantiated', detail: 'An exemption can only be shown when the source text explicitly supports it.' };
  if (!RULE_STATUSES.some((item) => item.value === rule.status)) return { status: 'unknown', label: 'Rule status unknown', detail: 'The source record does not establish a supported rule status.' };
  return {
    status: rule.status,
    label: RULE_STATUSES.find((item) => item.value === rule.status).label,
    detail: rule.summary || 'Read the linked notification and confirm with the issuing authority.',
    exemptionText: rule.status === 'exempt' ? rule.exemptionText : null,
  };
}

export function validateGroundwaterRule(input) {
  const errors = [];
  if (!input?.jurisdiction?.trim() || input.jurisdiction.length > 120) errors.push('State / district / local jurisdiction is required.');
  if (!EXTRACTION_USES.some((item) => item.value === input?.useCategory)) errors.push('Choose a specific use category.');
  if (!RULE_STATUSES.some((item) => item.value === input?.status)) errors.push('Choose a supported rule status.');
  if ((input?.summary || '').length > 500) errors.push('Rule summary must be 500 characters or fewer.');
  if (input?.status === 'exempt' && !input?.exemptionText?.trim()) errors.push('Exemption wording must be quoted or accurately summarized from the source.');
  if ((input?.exemptionText || '').length > 500) errors.push('Exemption wording must be 500 characters or fewer.');
  errors.push(...validateGroundwaterSource(input?.source));
  return [...new Set(errors)];
}

export function createGroundwaterRule(input, id = 'groundwater-rule-' + Date.now()) {
  const errors = validateGroundwaterRule(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    rule: {
      id,
      jurisdiction: input.jurisdiction.trim(),
      useCategory: input.useCategory,
      status: input.status,
      summary: String(input.summary || '').trim(),
      exemptionText: String(input.exemptionText || '').trim(),
      source: { ...input.source },
      origin: 'community-entered-source-record',
      reviewStatus: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}

export function findGroundwaterRuleConflicts(rules) {
  const conflicts = [];
  for (let index = 0; index < (rules || []).length; index += 1) {
    for (let next = index + 1; next < rules.length; next += 1) {
      const first = rules[index];
      const second = rules[next];
      if (normalizeGroundwaterText(first.jurisdiction) !== normalizeGroundwaterText(second.jurisdiction)) continue;
      if (first.useCategory !== second.useCategory) continue;
      const firstStart = Date.parse(first.source.effectiveFrom);
      const secondStart = Date.parse(second.source.effectiveFrom);
      const firstEnd = first.source.effectiveTo ? Date.parse(first.source.effectiveTo) : Infinity;
      const secondEnd = second.source.effectiveTo ? Date.parse(second.source.effectiveTo) : Infinity;
      if (firstStart <= secondEnd && secondStart <= firstEnd && first.status !== second.status) {
        conflicts.push({ firstId: first.id, secondId: second.id, jurisdiction: first.jurisdiction, useCategory: first.useCategory });
      }
    }
  }
  return conflicts;
}

export function createExistingWellNote(input, id = 'existing-well-' + Date.now()) {
  if (!input?.caseLabel?.trim() || input.caseLabel.length > 60) return { ok: false, error: 'Enter a private case label of 60 characters or fewer.' };
  if (/\b(?:owner name|aadhaar|phone|account|exact address|coordinates|borewell number)\b/i.test(input.caseLabel) || /\b\d{8,}\b/.test(input.caseLabel)) return { ok: false, error: 'Do not include owner identity, exact coordinates, contact or borewell identifiers.' };
  if (!EXTRACTION_USES.some((item) => item.value === input.useCategory)) return { ok: false, error: 'Choose a use category.' };
  if (!['registered', 'not-registered', 'unknown'].includes(input.registrationState)) return { ok: false, error: 'Choose a registration state.' };
  return { ok: true, note: { id, caseLabel: input.caseLabel.trim(), useCategory: input.useCategory, registrationState: input.registrationState, authorityReference: String(input.authorityReference || '').trim().slice(0, 80), createdAt: new Date().toISOString(), privacy: 'private-local-no-location-or-owner-identifiers' } };
}

export function getGroundwaterDisclaimer() {
  return 'This guide does not estimate aquifer yield, groundwater availability or sustainable extraction volume and does not encourage new borewell drilling. Confirm existing-well obligations with the competent authority.';
}

export function readGroundwaterWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(GROUNDWATER_WORKSPACE_KEY) || '{}');
    return { rules: Array.isArray(value.rules) ? value.rules : [], existingWells: Array.isArray(value.existingWells) ? value.existingWells : [] };
  } catch {
    return { rules: [], existingWells: [], error: 'Saved groundwater guide data could not be read.' };
  }
}

export function writeGroundwaterWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(GROUNDWATER_WORKSPACE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Copy official rule references before leaving.' };
  }
}
