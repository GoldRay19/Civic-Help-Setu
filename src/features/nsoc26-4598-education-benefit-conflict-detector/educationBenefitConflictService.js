export const CATALOG_VERSION = '0.1.0';
export const CATALOGUE_VERSION = CATALOG_VERSION;
export const CATALOG_REVIEW_STATE = 'human-validation-required';
export const CATALOG_UPDATED_AT = '2026-12-28';

export const RULE_TYPES = Object.freeze([
  { value: 'combination-permitted', label: 'Combination expressly permitted' },
  { value: 'combination-prohibited', label: 'Combination expressly prohibited' },
  { value: 'non-stacking', label: 'Non-stacking / choose one benefit' },
  { value: 'conditional', label: 'Conditional combination' },
  { value: 'unclear', label: 'Official wording unclear' },
  { value: 'not-addressed', label: 'Combination not addressed by this source' },
]);

export const RULE_CONFIDENCE = Object.freeze([
  { value: 'draft', label: 'Draft — not reviewed' },
  { value: 'reviewed', label: 'Human reviewed against source' },
  { value: 'authority-confirmed', label: 'Confirmed in writing by scheme authority' },
  { value: 'superseded', label: 'Superseded / withdrawn' },
]);

export const SCHEME_CATEGORIES = Object.freeze([
  'Central government scholarship',
  'State government scholarship',
  'Institutional fee support',
  'Tuition fee reimbursement',
  'Maintenance allowance',
  'Research fellowship',
  'Travel / hostel assistance',
  'Other public education benefit',
]);

export const CLAUSE_CATALOGUE = Object.freeze([
  {
    id: 'sample-central-state-review',
    title: 'Illustrative central + State scholarship comparison',
    schemeA: 'Central scholarship programme (enter exact scheme)',
    schemeB: 'State scholarship programme (enter exact scheme)',
    type: 'unclear',
    scope: 'same-academic-year',
    clauseText: 'No operative clause is pre-filled. Add the exact paragraph from the current official scheme guideline after human verification.',
    interpretation: 'No conclusion is available. The fact that two schemes are both public benefits does not establish that they can or cannot be combined.',
    sourceTitle: 'Official scheme guideline — exact title required',
    sourceUrl: '',
    jurisdiction: 'To be selected',
    effectiveFrom: '',
    effectiveTo: '',
    pageOrClause: '',
    verifiedBy: '',
    verifiedAt: '',
    confidence: 'draft',
    notes: 'Illustrative workflow record only. It is deliberately not an eligibility rule.',
    tags: ['illustrative', 'needs-source'],
  },
  {
    id: 'sample-fee-maintenance-review',
    title: 'Illustrative tuition support + maintenance allowance comparison',
    schemeA: 'Tuition fee support (enter exact scheme)',
    schemeB: 'Maintenance allowance (enter exact scheme)',
    type: 'conditional',
    scope: 'same-student-same-period',
    clauseText: 'No operative clause is pre-filled. Record whether the guideline addresses tuition, maintenance, hostel or other cost heads separately.',
    interpretation: 'A clause about tuition reimbursement must not automatically be extended to maintenance support, or vice versa.',
    sourceTitle: 'Official scheme guideline — exact title required',
    sourceUrl: '',
    jurisdiction: 'To be selected',
    effectiveFrom: '',
    effectiveTo: '',
    pageOrClause: '',
    verifiedBy: '',
    verifiedAt: '',
    confidence: 'draft',
    notes: 'Illustrative workflow record only. Human review is required before any comparison.',
    tags: ['illustrative', 'needs-source'],
  },
]);

export const OFFICIAL_DISCOVERY_SOURCES = Object.freeze([
  {
    id: 'national-scholarship-portal',
    title: 'National Scholarship Portal',
    authority: 'Government of India',
    jurisdiction: 'Central schemes and participating State / UT schemes',
    url: 'https://scholarships.gov.in/',
    purpose: 'Discover the exact scheme, current application notice and linked official guidelines. The portal listing alone is not proof of a stacking restriction.',
    sourceKind: 'official-government',
  },
  {
    id: 'education-ministry',
    title: 'Ministry of Education',
    authority: 'Government of India',
    jurisdiction: 'Central education programmes',
    url: 'https://www.education.gov.in/',
    purpose: 'Locate programme pages, circulars and official guidelines published by the Ministry.',
    sourceKind: 'official-government',
  },
  {
    id: 'ugc',
    title: 'University Grants Commission',
    authority: 'University Grants Commission',
    jurisdiction: 'Higher education and UGC-administered support',
    url: 'https://www.ugc.gov.in/',
    purpose: 'Locate current fellowship, scholarship and higher-education notices where relevant.',
    sourceKind: 'statutory-regulator',
  },
  {
    id: 'aicte',
    title: 'All India Council for Technical Education',
    authority: 'AICTE',
    jurisdiction: 'Technical education schemes',
    url: 'https://www.aicte-india.org/',
    purpose: 'Locate current technical-education scheme notices and official guideline documents.',
    sourceKind: 'statutory-regulator',
  },
  {
    id: 'india-code',
    title: 'India Code',
    authority: 'Legislative Department, Government of India',
    jurisdiction: 'Central legislation',
    url: 'https://www.indiacode.nic.in/',
    purpose: 'Find the text of legislation where a scheme rule relies on a statutory provision.',
    sourceKind: 'official-government',
  },
  {
    id: 'mygov',
    title: 'MyGov',
    authority: 'Government of India',
    jurisdiction: 'Government programme discovery',
    url: 'https://www.mygov.in/',
    purpose: 'Discovery only. Verify operative terms against the responsible scheme authority.',
    sourceKind: 'official-government',
  },
]);

export const COMPARISON_DIMENSIONS = Object.freeze([
  { id: 'same-student', label: 'Same student / beneficiary', description: 'Both programmes relate to the same beneficiary.' },
  { id: 'same-academic-year', label: 'Same academic year', description: 'The benefit periods overlap within one academic year.' },
  { id: 'same-expense-head', label: 'Same expense head', description: 'Both programmes pay toward the same cost, such as tuition or hostel fees.' },
  { id: 'different-expense-head', label: 'Different expense heads', description: 'The programmes cover distinct cost heads.' },
  { id: 'same-institution', label: 'Same institution', description: 'Both programmes are connected to the same educational institution.' },
  { id: 'different-funding-source', label: 'Different funding sources', description: 'The programmes are funded by different authorities.' },
  { id: 'renewal-period', label: 'Renewal / subsequent year', description: 'The question concerns continuation or renewal rather than first-time award.' },
]);

export const DECISION_LABELS = Object.freeze({
  conflict: 'Potential explicit conflict',
  compatible: 'Potential compatibility',
  conditional: 'Conditional — authority clarification needed',
  unclear: 'Unclear — human review required',
  'not-addressed': 'No rule found in selected catalogue',
});

export function normalizeSchemeName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-IN');
}

export function normalizeClauseText(value) {
  return String(value || '').replace(/\r\n/g, '\n').replace(/[\t ]+/g, ' ').trim();
}

export function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isCurrentRule(rule, asOf = new Date().toISOString().slice(0, 10)) {
  if (!rule || rule.confidence !== 'authority-confirmed' && rule.confidence !== 'reviewed') return false;
  if (rule.confidence === 'superseded') return false;
  if (rule.effectiveFrom && rule.effectiveFrom > asOf) return false;
  if (rule.effectiveTo && rule.effectiveTo < asOf) return false;
  return true;
}

export function validateRuleDraft(input) {
  const errors = [];
  const required = [
    ['title', 'Enter a short rule title.'],
    ['schemeA', 'Enter the exact first scheme name.'],
    ['schemeB', 'Enter the exact second scheme name.'],
    ['type', 'Choose the clause classification.'],
    ['clauseText', 'Paste the exact official clause or state why the source is unclear.'],
    ['sourceTitle', 'Enter the official source title.'],
    ['jurisdiction', 'Enter the applicable jurisdiction.'],
    ['pageOrClause', 'Enter a page, paragraph, section or clause reference.'],
  ];
  for (const [key, message] of required) {
    if (!String(input?.[key] || '').trim()) errors.push(message);
  }
  if (normalizeSchemeName(input?.schemeA) === normalizeSchemeName(input?.schemeB)) {
    errors.push('Choose two different scheme names to compare.');
  }
  if (!RULE_TYPES.some((item) => item.value === input?.type)) errors.push('Choose a supported clause classification.');
  if (!RULE_CONFIDENCE.some((item) => item.value === input?.confidence)) errors.push('Choose a review state.');
  if (input?.confidence !== 'draft' && input?.confidence !== 'superseded') {
    if (!isHttpUrl(input?.sourceUrl)) errors.push('A reviewed rule must link to an official source URL.');
    if (!String(input?.verifiedBy || '').trim()) errors.push('A reviewed rule must identify the human reviewer role or team.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input?.verifiedAt || '')) errors.push('A reviewed rule must have a verification date.');
  }
  if (input?.effectiveFrom && !/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveFrom)) errors.push('Use YYYY-MM-DD for the effective-from date.');
  if (input?.effectiveTo && !/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveTo)) errors.push('Use YYYY-MM-DD for the effective-to date.');
  if (input?.effectiveFrom && input?.effectiveTo && input.effectiveTo < input.effectiveFrom) errors.push('The end date cannot be earlier than the start date.');
  if (String(input?.clauseText || '').length > 4000) errors.push('Keep the quoted clause under 4,000 characters.');
  if (String(input?.interpretation || '').length > 2000) errors.push('Keep the interpretation under 2,000 characters.');
  if (String(input?.notes || '').length > 1000) errors.push('Keep reviewer notes under 1,000 characters.');
  return { ok: errors.length === 0, errors };
}

export function createRuleRecord(input, idFactory = () => 'rule-' + Date.now().toString(36)) {
  const validation = validateRuleDraft(input);
  if (!validation.ok) return validation;
  const record = {
    id: idFactory(),
    title: input.title.trim(),
    schemeA: input.schemeA.trim(),
    schemeB: input.schemeB.trim(),
    type: input.type,
    scope: input.scope || 'not-specified',
    clauseText: normalizeClauseText(input.clauseText),
    interpretation: String(input.interpretation || '').trim(),
    sourceTitle: input.sourceTitle.trim(),
    sourceUrl: String(input.sourceUrl || '').trim(),
    jurisdiction: input.jurisdiction.trim(),
    effectiveFrom: input.effectiveFrom || '',
    effectiveTo: input.effectiveTo || '',
    pageOrClause: input.pageOrClause.trim(),
    verifiedBy: String(input.verifiedBy || '').trim(),
    verifiedAt: String(input.verifiedAt || '').trim(),
    confidence: input.confidence,
    notes: String(input.notes || '').trim(),
    createdAt: new Date().toISOString(),
    catalogueVersion: CATALOG_VERSION,
    lineage: [{ event: 'created', at: new Date().toISOString(), actor: input.verifiedBy || 'local user' }],
  };
  return { ok: true, record };
}

export function validateComparison(input) {
  const errors = [];
  if (!String(input?.schemeA || '').trim()) errors.push('Enter or select the first scheme.');
  if (!String(input?.schemeB || '').trim()) errors.push('Enter or select the second scheme.');
  if (normalizeSchemeName(input?.schemeA) === normalizeSchemeName(input?.schemeB)) errors.push('The two scheme names must be different.');
  if (!Array.isArray(input?.dimensions) || input.dimensions.length === 0) errors.push('Select at least one comparison dimension.');
  if (Array.isArray(input?.dimensions) && input.dimensions.some((id) => !COMPARISON_DIMENSIONS.some((dimension) => dimension.id === id))) errors.push('Remove unsupported comparison dimensions.');
  return { ok: errors.length === 0, errors };
}

function ruleMatchesPair(rule, schemeA, schemeB) {
  const first = normalizeSchemeName(rule.schemeA);
  const second = normalizeSchemeName(rule.schemeB);
  const a = normalizeSchemeName(schemeA);
  const b = normalizeSchemeName(schemeB);
  return (first === a && second === b) || (first === b && second === a);
}

function orientRule(rule, schemeA) {
  return normalizeSchemeName(rule.schemeA) === normalizeSchemeName(schemeA)
    ? { ...rule, orientedType: rule.type }
    : { ...rule, orientedType: rule.type };
}

export function classifyComparison(rules, input, asOf = new Date().toISOString().slice(0, 10)) {
  const validation = validateComparison(input);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  const matching = (rules || []).filter((rule) => ruleMatchesPair(rule, input.schemeA, input.schemeB));
  const current = matching.filter((rule) => isCurrentRule(rule, asOf));
  const pending = matching.filter((rule) => !isCurrentRule(rule, asOf) && rule.confidence !== 'superseded');
  const decisions = current.map((rule) => orientRule(rule, input.schemeA));
  const explicitProhibition = decisions.some((rule) => rule.orientedType === 'combination-prohibited' || rule.orientedType === 'non-stacking');
  const explicitPermission = decisions.some((rule) => rule.orientedType === 'combination-permitted');
  const conditional = decisions.some((rule) => rule.orientedType === 'conditional');
  const unclear = decisions.some((rule) => rule.orientedType === 'unclear');
  let status = 'not-addressed';
  if (explicitProhibition) status = 'conflict';
  else if (conditional) status = 'conditional';
  else if (unclear || pending.length > 0) status = 'unclear';
  else if (explicitPermission) status = 'compatible';
  return {
    ok: true,
    status,
    label: DECISION_LABELS[status],
    schemeA: input.schemeA.trim(),
    schemeB: input.schemeB.trim(),
    rules: matching,
    currentRules: current,
    pendingRules: pending,
    dimensions: input.dimensions,
    explanation: buildExplanation(status, current, pending),
    limitations: [
      'This is a clause comparison aid, not an eligibility decision or legal opinion.',
      'A result applies only to the exact schemes, jurisdictions, benefit periods and cost heads stated in the source clause.',
      'No prohibition or permission is inferred from silence, missing data or an absent catalogue entry.',
      'A human reviewer must confirm that the source is current, operative and applicable to the beneficiary situation.',
      'A potential conflict is not a finding of fraud, misrepresentation, recovery liability or automatic ineligibility.',
    ],
    checkedAt: new Date().toISOString(),
  };
}

function buildExplanation(status, current, pending) {
  if (status === 'not-addressed') return 'No applicable clause was found in this catalogue. This does not mean the combination is permitted. Search the current official guidelines and ask the scheme authority.';
  if (status === 'conflict') return 'At least one current, human-reviewed clause is classified as an express prohibition or non-stacking condition. Check its exact wording, scope, effective period and authority before taking any action.';
  if (status === 'compatible') return 'A current, human-reviewed clause expressly permits the combination. Confirm that all conditions, cost heads, dates and beneficiary details fall within the cited clause.';
  if (status === 'conditional') return 'A current clause makes the combination conditional. The condition must be checked against the official source and confirmed with the responsible authority.';
  if (pending.length) return 'A matching draft, stale or otherwise unverified clause exists. It is displayed for review only and does not affect the comparison outcome.';
  return 'The available official wording is unclear. Do not infer a prohibition or permission. Request a written clarification from the scheme authority.';
}

export function buildAuthorityQuestions(comparison) {
  if (!comparison?.ok) return [];
  return [
    'Please confirm whether ' + comparison.schemeA + ' and ' + comparison.schemeB + ' may be received together for the same student and academic period.',
    'Does the applicable rule distinguish tuition, examination, hostel, maintenance, travel or other expense heads?',
    'Please identify the exact current guideline, paragraph / clause, effective date and issuing authority for the answer.',
    'Does the rule apply to fresh applications, renewals, arrears and benefits already sanctioned, or are these treated differently?',
    'If the guideline is unclear or silent, is there a circular, clarification or written order that addresses this combination?',
    'If a correction or disclosure is needed, what is the official process and what review / appeal route is available?',
  ];
}

export function createCorrectionEvent(rule, input, idFactory = () => 'event-' + Date.now().toString(36)) {
  if (!rule?.id) return { ok: false, errors: ['Choose a catalogue rule to amend.'] };
  if (!String(input?.reason || '').trim()) return { ok: false, errors: ['Enter the reason for the correction.'] };
  if (!String(input?.actor || '').trim()) return { ok: false, errors: ['Identify the reviewer role or team.'] };
  if (String(input.reason).length > 1000) return { ok: false, errors: ['Keep the correction reason under 1,000 characters.'] };
  return {
    ok: true,
    event: {
      id: idFactory(),
      ruleId: rule.id,
      event: input.event || 'correction-requested',
      reason: input.reason.trim(),
      actor: input.actor.trim(),
      at: new Date().toISOString(),
      previousVersion: rule.catalogueVersion || CATALOG_VERSION,
    },
  };
}

export function applyCorrectionEvent(rule, event) {
  if (!rule || !event || event.ruleId !== rule.id) return { ok: false, errors: ['The correction event does not match this rule.'] };
  const next = {
    ...rule,
    confidence: event.event === 'mark-superseded' ? 'superseded' : 'draft',
    lineage: [...(rule.lineage || []), event],
    catalogueVersion: CATALOG_VERSION,
  };
  return { ok: true, record: next };
}

export function summarizeCatalogue(rules, asOf) {
  const list = Array.isArray(rules) ? rules : [];
  return {
    total: list.length,
    currentReviewed: list.filter((rule) => isCurrentRule(rule, asOf)).length,
    draftOrUnverified: list.filter((rule) => !isCurrentRule(rule, asOf) && rule.confidence !== 'superseded').length,
    superseded: list.filter((rule) => rule.confidence === 'superseded').length,
    requiresHumanValidation: list.some((rule) => !isCurrentRule(rule, asOf)),
    version: CATALOG_VERSION,
  };
}

export function exportCatalogue(rules) {
  return JSON.stringify({
    schema: 'civic-help-setu.education-benefit-rule-catalogue',
    schemaVersion: 1,
    catalogueVersion: CATALOG_VERSION,
    exportedAt: new Date().toISOString(),
    records: rules,
    notice: 'Exported records require source verification and human review. Do not treat draft records as policy decisions.',
  }, null, 2);
}

export function importCatalogue(payload) {
  let parsed;
  try {
    parsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
  } catch {
    return { ok: false, errors: ['The selected file is not valid JSON.'] };
  }
  if (!parsed || parsed.schema !== 'civic-help-setu.education-benefit-rule-catalogue' || !Array.isArray(parsed.records)) {
    return { ok: false, errors: ['This file is not a supported education-benefit catalogue export.'] };
  }
  const ids = new Set();
  for (const record of parsed.records) {
    if (!record || typeof record.id !== 'string' || ids.has(record.id)) return { ok: false, errors: ['Every imported rule must have a unique text ID.'] };
    ids.add(record.id);
    const validation = validateRuleDraft(record);
    if (!validation.ok) return { ok: false, errors: ['Rule ' + record.id + ': ' + validation.errors.join(' ')] };
  }
  return { ok: true, records: parsed.records };
}

export const STORAGE_KEY = 'chs.education-benefit-conflict-detector.v1';

export function readWorkspace(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return { rules: [], comparisons: [], corrections: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.rules) || !Array.isArray(parsed.comparisons) || !Array.isArray(parsed.corrections)) {
      return { rules: [], comparisons: [], corrections: [], warning: 'Saved workspace data was invalid and has not been loaded.' };
    }
    return parsed;
  } catch {
    return { rules: [], comparisons: [], corrections: [], warning: 'Browser storage is unavailable. Your current session can still be used.' };
  }
}

export function writeWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable or full. Export your catalogue before closing this page.' };
  }
}

export function makeComparisonRecord(input, result, idFactory = () => 'comparison-' + Date.now().toString(36)) {
  return {
    id: idFactory(),
    schemeA: input.schemeA.trim(),
    schemeB: input.schemeB.trim(),
    dimensions: [...input.dimensions],
    status: result.status,
    checkedAt: result.checkedAt,
    matchedRuleIds: result.rules.map((rule) => rule.id),
    note: 'Snapshot only; re-check against current official rules before relying on it.',
  };
}

export function getSourceFreshness(rule, asOf = new Date().toISOString().slice(0, 10)) {
  if (!rule?.verifiedAt) return { state: 'unverified', label: 'Not verified' };
  const age = Math.floor((Date.parse(asOf) - Date.parse(rule.verifiedAt)) / 86400000);
  if (!Number.isFinite(age) || age < 0) return { state: 'unknown', label: 'Verification date unclear' };
  if (age > 365) return { state: 'stale', label: 'Review overdue' };
  if (age > 180) return { state: 'review-soon', label: 'Review recommended' };
  return { state: 'recent', label: 'Recently checked' };
}

export function getRulePairLabel(rule) {
  return rule.schemeA + ' ↔ ' + rule.schemeB;
}

export function getTypeLabel(type) {
  return RULE_TYPES.find((item) => item.value === type)?.label || 'Unknown clause type';
}

export function getConfidenceLabel(confidence) {
  return RULE_CONFIDENCE.find((item) => item.value === confidence)?.label || 'Unknown review state';
}

export function validatePrivacySafeNote(value) {
  const text = String(value || '');
  const patterns = [
    /\b\d{12}\b/,
    /\b\d{10}\b/,
    /\b[A-Z]{5}\d{4}[A-Z]\b/i,
    /\b\d{10,17}\b/,
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  ];
  return patterns.some((pattern) => pattern.test(text))
    ? { ok: false, message: 'Remove identity numbers, phone numbers, tax IDs and email addresses. Use a non-identifying case label instead.' }
    : { ok: true };
}

export function getNoFraudNotice() {
  return 'This tool never labels a student or family as fraudulent, automatically ineligible or liable for recovery. A potential clause conflict is only a prompt to verify the exact rule with the issuing authority.';
}

export function getSilenceNotice() {
  return 'Silence is not a rule. If no clause is found, the result is “not addressed in this catalogue”, never permission or prohibition.';
}

export function getReviewNotice() {
  return 'Only rules marked human reviewed or authority confirmed and within their effective dates contribute to a comparison. Draft, stale, superseded and unclear entries remain visible as review context.';
}
