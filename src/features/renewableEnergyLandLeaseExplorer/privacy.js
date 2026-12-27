import { sanitizePlainText } from '../../utils/safeContent.js';

export const FORBIDDEN_PRIVATE_KEYS = Object.freeze([
  'ownername',
  'landownername',
  'privateowner',
  'fathername',
  'spousename',
  'aadhaar',
  'aadhar',
  'pan',
  'pannumber',
  'mobile',
  'mobilenumber',
  'phone',
  'phonenumber',
  'personalemail',
  'email',
  'bankaccount',
  'accountnumber',
  'ifsc',
  'homeaddress',
  'residentialaddress',
  'mutationholdername',
  'pattaholdername',
  'khasraownername',
]);

const FORBIDDEN_KEY_SET = new Set(FORBIDDEN_PRIVATE_KEYS);

const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const LABELED_ACCOUNT_RE = /\b(?:account|acct|a\/c|bank\s*no)\s*[:#-]?\s*\d{9,18}\b/gi;
const LABELED_NAME_RE =
  /\b(?:landowner|private\s+owner|owner\s+name|patta\s+holder|mutation\s+holder|applicant|farmer\s+name)\s*:\s*[A-Za-z][A-Za-z\s.'-]{1,48}/gi;

export const PRIVACY_GUIDELINES = Object.freeze([
  'Private landowner names, contact numbers, Aadhaar/PAN IDs, bank account numbers, and residential addresses are excluded from public summaries.',
  'Only aggregated land-tenure categories (government-owned, private, community, mixed, or not stated) and public notice parcel references appear in this explorer.',
  'Consultation notes and review triage entries remain in your browser localStorage and are never uploaded to a server.',
  'Any sensitive identifiers pasted into local note boxes are automatically redacted before display or storage.',
  'Do not include private individual names or identity numbers when printing or sharing meeting briefings.',
]);

function normalizeKey(key) {
  return String(key || '').toLowerCase().replace(/[^a-z]/g, '');
}

export function containsPrivateLandownerData(value, path = 'root') {
  const violations = [];

  function walk(node, currentPath) {
    if (node === null || node === undefined) return;
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${currentPath}[${index}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, item] of Object.entries(node)) {
        if (FORBIDDEN_KEY_SET.has(normalizeKey(key))) {
          violations.push({
            path: `${currentPath}.${key}`,
            key,
            reason: `Forbidden private landowner field "${key}" must not appear in public records.`,
          });
        }
        walk(item, `${currentPath}.${key}`);
      }
      return;
    }
    if (typeof node === 'string') {
      if (AADHAAR_RE.test(node)) {
        violations.push({ path: currentPath, key: 'text', reason: 'Unredacted Aadhaar-like number detected.' });
      }
      AADHAAR_RE.lastIndex = 0;
      if (PAN_RE.test(node)) {
        violations.push({ path: currentPath, key: 'text', reason: 'Unredacted PAN-like identifier detected.' });
      }
      PAN_RE.lastIndex = 0;
      if (EMAIL_RE.test(node)) {
        violations.push({ path: currentPath, key: 'text', reason: 'Unredacted email address detected.' });
      }
      EMAIL_RE.lastIndex = 0;
      if (PHONE_RE.test(node)) {
        violations.push({ path: currentPath, key: 'text', reason: 'Unredacted phone number detected.' });
      }
      PHONE_RE.lastIndex = 0;
    }
  }

  walk(value, path);
  return violations;
}

export function assertNoPrivateLandownerData(value, path = 'root') {
  const violations = containsPrivateLandownerData(value, path);
  if (violations.length > 0) {
    throw new Error(
      `Private landowner data blocked (${violations.length} violation(s)): ${violations[0].path} — ${violations[0].reason}`
    );
  }
  return true;
}

export function redactSensitiveText(input, { max = 2000 } = {}) {
  const cleaned = sanitizePlainText(input, { max, multiline: true });
  if (!cleaned) return '';
  return cleaned
    .replace(LABELED_NAME_RE, (match) => `${match.split(':')[0]}: [REDACTED-IDENTITY]`)
    .replace(EMAIL_RE, '[REDACTED-EMAIL]')
    .replace(IFSC_RE, '[REDACTED-IFSC]')
    .replace(LABELED_ACCOUNT_RE, 'Account: [REDACTED-ACCOUNT]')
    .replace(AADHAAR_RE, '[REDACTED-AADHAAR]')
    .replace(PAN_RE, '[REDACTED-PAN]')
    .replace(PHONE_RE, '[REDACTED-PHONE]');
}

export function sanitizePublicSummary(project) {
  if (!project || typeof project !== 'object') return null;
  const lease = project.leaseDisclosure || {};
  const disclosed =
    lease.disclosureStatus === 'disclosed' || lease.disclosureStatus === 'partially_disclosed';

  return {
    id: project.id,
    name: redactSensitiveText(project.name, { max: 200 }),
    technology: project.technology,
    district: redactSensitiveText(project.district, { max: 120 }),
    state: redactSensitiveText(project.state || '', { max: 120 }),
    jurisdiction: project.sourceRecord?.jurisdiction || 'IN-NATIONAL',
    developer: redactSensitiveText(project.developer, { max: 160 }),
    approvingAuthority: redactSensitiveText(project.approvingAuthority, { max: 200 }),
    capacityValue: project.capacityValue,
    capacityUnit: project.capacityUnit,
    parcels: (Array.isArray(project.parcels) ? project.parcels : []).map((p) => ({
      id: p.id,
      phaseId: p.phaseId,
      publicNoticeRef: redactSensitiveText(p.publicNoticeRef || 'Not stated', { max: 120 }),
      ownershipType: p.ownershipType,
      originalArea: p.originalArea,
      originalUnit: p.originalUnit,
      areaHectares: p.areaHectares,
    })),
    leaseDisclosure: {
      disclosureStatus: lease.disclosureStatus || 'not_disclosed',
      termYears: disclosed ? lease.termYears ?? null : null,
      annualPaymentInr: disclosed ? lease.annualPaymentInr ?? null : null,
      paymentBasis: disclosed ? lease.paymentBasis || 'not_disclosed' : 'not_disclosed',
      leaseStartDate: disclosed ? lease.leaseStartDate || null : null,
      leaseEndDate: disclosed ? lease.leaseEndDate || null : null,
      redactionNote: redactSensitiveText(lease.redactionNote || '', { max: 400 }),
    },
    sourceRecord: { ...project.sourceRecord },
    editorialExplanation: redactSensitiveText(project.editorialExplanation || '', { max: 800 }),
  };
}

export function neutralizeFormulaCell(value) {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function formatCsvRow(cells) {
  return cells
    .map((cell) => {
      const safe = neutralizeFormulaCell(cell).replaceAll('"', '""');
      return `"${safe}"`;
    })
    .join(',');
}
