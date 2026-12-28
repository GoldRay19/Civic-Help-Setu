import { EWASTE_CATEGORIES, FACILITY_ROLES, HANDOVER_CONDITIONS, RECEIPT_UNITS } from './ewasteTakebackDomain';

export const FACILITY_CANDIDATE_SCHEMA = Object.freeze({
  required: ['name', 'role', 'region', 'locality', 'categories'],
  properties: {
    name: { type: 'string', maxLength: 120 },
    role: { enum: FACILITY_ROLES.map((item) => item.value) },
    region: { type: 'string', maxLength: 100 },
    locality: { type: 'string', maxLength: 100 },
    categories: { enum: EWASTE_CATEGORIES.map((item) => item.value), minItems: 1 },
    brands: { type: 'array', items: { type: 'string', maxLength: 80 } },
    notes: { type: 'string', maxLength: 500 },
  },
});

export const HANDOVER_RECEIPT_SCHEMA = Object.freeze({
  required: ['facilityId', 'handoverDate', 'category', 'condition', 'unit'],
  properties: {
    facilityId: { type: 'string' },
    handoverDate: { type: 'string', format: 'date' },
    category: { enum: EWASTE_CATEGORIES.map((item) => item.value) },
    condition: { enum: HANDOVER_CONDITIONS.map((item) => item.value) },
    quantity: { type: 'number', exclusiveMinimum: 0 },
    unit: { enum: RECEIPT_UNITS.map((item) => item.value) },
    receiptReference: { type: 'string', maxLength: 80 },
    notes: { type: 'string', maxLength: 500 },
  },
});

export const CORRECTION_SCHEMA = Object.freeze({
  required: ['facilityId', 'reason'],
  properties: {
    facilityId: { type: 'string' },
    reason: { enum: ['closed', 'wrong-role', 'authorization', 'duplicate', 'location', 'other'] },
    details: { type: 'string', maxLength: 500 },
  },
});

export const SOURCE_SCHEMA = Object.freeze({
  required: ['type', 'publisher', 'url', 'publishedAt', 'checkedAt'],
  properties: {
    type: { enum: ['cpcb', 'spcb', 'producer-disclosure', 'facility-document', 'other-official'] },
    publisher: { type: 'string', maxLength: 120 },
    url: { type: 'string', format: 'uri', pattern: '^https://' },
    publishedAt: { type: 'string', format: 'date' },
    checkedAt: { type: 'string', format: 'date' },
    title: { type: 'string', maxLength: 180 },
  },
});

export function validateSchemaShape(value, schema) {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['A record object is required.'];
  for (const key of schema.required || []) {
    if (value[key] === undefined || value[key] === null || value[key] === '') errors.push(key + ' is required.');
  }
  for (const [key, rule] of Object.entries(schema.properties || {})) {
    const field = value[key];
    if (field === undefined || field === null || field === '') continue;
    if (rule.type === 'string' && typeof field !== 'string') errors.push(key + ' must be text.');
    if (rule.type === 'number' && !Number.isFinite(Number(field))) errors.push(key + ' must be numeric.');
    if (rule.maxLength && String(field).length > rule.maxLength) errors.push(key + ' is too long.');
    if (rule.enum && Array.isArray(field)) {
      if (field.some((item) => !rule.enum.includes(item))) errors.push(key + ' contains an unsupported value.');
    } else if (rule.enum && !rule.enum.includes(field)) {
      errors.push(key + ' has an unsupported value.');
    }
    if (rule.exclusiveMinimum !== undefined && Number(field) <= rule.exclusiveMinimum) errors.push(key + ' must be greater than zero.');
    if (rule.pattern && !new RegExp(rule.pattern).test(String(field))) errors.push(key + ' has an invalid format.');
  }
  return errors;
}

export function describeSchema(schema) {
  return {
    requiredFields: [...(schema.required || [])],
    fields: Object.entries(schema.properties || {}).map(([name, definition]) => ({
      name,
      type: definition.type || (definition.enum ? 'choice' : 'text'),
      required: (schema.required || []).includes(name),
      maxLength: definition.maxLength || null,
      choices: definition.enum || null,
    })),
  };
}
