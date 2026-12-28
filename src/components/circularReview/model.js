import { safeHttpUrl } from '../../utils/safeContent';
import { requirePermission } from '../../services/accessControl';

export const languages = { hi: 'Hindi', mr: 'Marathi' };
export const JURISDICTION_LEVELS = ['central', 'state', 'district', 'local'];
export const STATUS_VALUES = [
  'verified',
  'incomplete',
  'unverified',
  'unavailable',
  'conflicting',
  'superseded',
];
export const JURISDICTION_GUIDANCE = {
  central: {
    label: 'Central government',
    authorityGuide:
      'Confirm the responsible central ministry, statutory board, or regulatory department named on the circular.',
    sourceGuide:
      'Verify against the official ministry portal, statutory board circular archive, or the Gazette of India.',
    legalLanguageNote:
      'Central laws and circulars are typically published in English and Hindi. If translated text differs, rely on the authorised Gazette or issuing-authority text.',
    escalation:
      'Write to the issuing central department or its listed Public Grievance / Nodal Officer using the public circular ID. Civic Help Setu cannot file or escalate on your behalf.',
  },
  state: {
    label: 'State or union territory',
    authorityGuide:
      'Confirm the state or UT department, directorate, or board that covers your state. Rules and formats differ across states.',
    sourceGuide:
      'Verify against the state government department portal or official State Gazette notification for the same year and rule number.',
    legalLanguageNote:
      'State notices often follow state official-language rules alongside English. Check whether the state designates a local language text or English text as authoritative.',
    escalation:
      'Contact the relevant state department desk or state public grievance portal named on the official notice. Do not rely on notices from another state.',
  },
  district: {
    label: 'District or subdivision',
    authorityGuide:
      'Confirm the District Collectorate, District Magistrate, SDM, or district-level department covering your revenue district and subdivision.',
    sourceGuide:
      'Verify against the official district NIC portal (.nic.in), collectorate order board, or office notice register.',
    legalLanguageNote:
      'District orders may adapt state rules to local dates, areas, or enforcement windows and are often issued in the regional language first. Confirm any English summary against the signed order.',
    escalation:
      'Request clarification from the issuing district office or subdivision desk using the order number and date. Avoid relying on forwarded screenshots.',
  },
  local: {
    label: 'Local body (municipal or panchayat)',
    authorityGuide:
      'Confirm whether a municipal corporation, municipality, town panchayat, cantonment board, or gram panchayat covers your ward or village.',
    sourceGuide:
      'Verify against the local body portal, ward office notice board, or signed council/gram sabha resolution copy.',
    legalLanguageNote:
      'Local-body circulars frequently use local-language administrative terms for taxes, licences, and ward boundaries. Verify translated terms with the ward or panchayat office.',
    escalation:
      'Contact the municipal commissioner/ward officer or panchayat secretary for written confirmation. For emergencies, contact local emergency services directly — this tool is not an emergency service.',
  },
  unsure: {
    label: 'Unsure which authority issued it',
    authorityGuide:
      'Look for the letterhead, seal, portal domain (.gov.in / .nic.in), file number, and signatory title at the top or bottom of the notice.',
    sourceGuide:
      'Do not trust forwarded messages or unofficial summaries until you locate the same notice number on an official government portal.',
    legalLanguageNote:
      'Jurisdiction determines which language text controls and which office can clarify deadlines or legal meaning. Confirm the issuing level before acting.',
    escalation:
      'Ask the public helpdesk of the office named on the notice to confirm whether a central, state, district, or local authority issued it before sharing documents.',
  },
};
export const PROCESS_STAGES = {
  prepare: {
    label: 'Preparing to read or compare a notice',
    guidance:
      'Obtain the complete official notice copy with its issue date, file or rule number, and issuing authority. Keep any personal copy private and offline.',
  },
  compare: {
    label: 'Comparing translated wording with the original',
    guidance:
      'Check dates, numbers, negations (not/except/unless), deadlines, eligibility terms, and fees line by line. Treat glossary matches as hints, not proof of legal equivalence.',
  },
  verify: {
    label: 'Checking version freshness and amendments',
    guidance:
      'Confirm whether a later corrigendum, amendment, or superseding circular replaces this version. A source snapshot marked verified only reflects the check date listed.',
  },
  escalate: {
    label: 'Seeking official clarification or reporting an error',
    guidance:
      'Contact the issuing authority for legal meaning, deadlines, or exemptions. To report a wording or link error in this catalogue, share only public identifiers — never personal data.',
  },
};
export const DOCUMENT_PREP_ITEMS = [
  {
    id: 'original',
    label: 'Complete official notice copy (PDF or gazette reference), kept offline if it shows personal details',
  },
  {
    id: 'metadata',
    label: 'Issuing authority name, geography, notice/rule identifier, and publication date',
  },
  {
    id: 'amendments',
    label: 'Check for later corrigenda, amendments, or superseding notices from the same office',
  },
  {
    id: 'discrepancies',
    label: 'Public clause references noting any differing terms, figures, dates, or negations',
  },
];
export const STATUS_EXPLANATIONS = {
  verified:
    'Source text aligned on the last-verified date. Always check the issuing authority for later amendments.',
  unverified:
    'Not yet checked against the official publication. Treat wording as unconfirmed and verify directly.',
  incomplete:
    'One or more clauses or language drafts are missing. Missing text does not mean a requirement is absent.',
  unavailable:
    'Official source link could not be accessed or was withdrawn. Check the authority portal directly.',
  conflicting:
    'Official text and draft or multiple sources disagree. Do not act on the draft until the authority confirms wording.',
  superseded:
    'Replaced by a newer version in this registry. Review the latest version and verify effective dates.',
  stale:
    'Last verified more than 90 days ago. Recheck the official source before relying on this snapshot.',
};
const glossary = {
  affiliated: { hi: 'संबद्ध', mr: 'संलग्न' },
  Yoga: { hi: 'योग', mr: 'योग' },
  Workshops: { hi: 'कार्यशालाएँ', mr: 'कार्यशाळा' },
};
export const notes = [
  'Pending',
  'Meaning matches',
  'Check terminology',
  'Check missing context',
  'Withhold translation',
];
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const valid = (v) =>
  text(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().replace('.000Z', 'Z') === v;

export function officialSourceUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return '';
  try {
    const url = new URL(safe);
    const officialHost = /\.(gov|nic)\.in$/i.test(url.hostname);
    return url.protocol === 'https:' &&
      officialHost &&
      !url.username &&
      !url.password &&
      !url.port
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export function freshnessStatus(checked, now = Date.now()) {
  if (!valid(checked)) return { level: 'Unknown', days: null, stale: true };
  const time = Date.parse(checked);
  if (time > now) return { level: 'Unknown', days: null, stale: true };
  const days = Math.floor((now - time) / 86400000);
  if (days <= 30) return { level: 'Recent', days, stale: false };
  if (days <= 90) return { level: 'Review due', days, stale: false };
  return { level: 'Outdated', days, stale: true };
}

export function catalogue(records, now = Date.now()) {
  if (!Array.isArray(records)) throw Error('Invalid catalogue');
  const groups = new Map();
  for (const r of records) {
    if (!r || typeof r !== 'object') throw Error('Invalid circular');
    const {
      id,
      authority,
      jurisdiction,
      jurisdictionLevel,
      geography,
      ruleVersion,
      url,
      published,
      checked,
      version,
      status,
      title,
      clauses,
      reason,
    } = r;
    const cbseMatch = /^Acad-(\d+)\/(\d{4})$/.exec(id || '');
    const isCbse =
      cbseMatch !== null ||
      authority === 'Central Board of Secondary Education';
    const level =
      jurisdictionLevel !== undefined
        ? jurisdictionLevel
        : isCbse
          ? 'central'
          : '';
    const resolvedGeography =
      geography !== undefined ? geography : isCbse ? jurisdiction : '';
    const validCbse =
      cbseMatch !== null &&
      authority === 'Central Board of Secondary Education' &&
      jurisdiction === 'India · CBSE-affiliated schools only' &&
      level === 'central' &&
      safeHttpUrl(url) ===
        'https://cbseacademic.nic.in/web_material/Circulars/' +
          cbseMatch[2] +
          '/' +
          cbseMatch[1] +
          '_Circular_' +
          cbseMatch[2] +
          '.pdf' &&
      published?.startsWith(cbseMatch[2]);
    const validGeneral =
      !isCbse &&
      text(id) &&
      text(authority) &&
      text(jurisdiction) &&
      JURISDICTION_LEVELS.includes(level) &&
      Boolean(officialSourceUrl(url));
    if (
      (!validCbse && !validGeneral) ||
      !text(resolvedGeography) ||
      (ruleVersion != null && !text(ruleVersion)) ||
      !valid(published + 'T00:00:00Z') ||
      !valid(checked) ||
      Date.parse(checked) > now ||
      Date.parse(checked) < Date.parse(published) ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      !text(title) ||
      !text(reason) ||
      !STATUS_VALUES.includes(status) ||
      !Array.isArray(clauses) ||
      !clauses.length ||
      new Set(clauses.map((c) => c.id)).size !== clauses.length ||
      clauses.some(
        (c) =>
          !text(c.id) ||
          !text(c.source) ||
          !Object.hasOwn(glossary, c.term) ||
          !c.source.includes(c.term) ||
          Object.keys(languages).some(
            (lang) => c[lang] != null && !text(c[lang]),
          ),
      )
    )
      throw Error('Invalid circular');
    const versions = groups.get(id) || [];
    if (versions.some((old) => old.version === version))
      throw Error('Duplicate circular revision');
    const freshness = freshnessStatus(checked, now);
    const flags = status === 'verified' ? [] : [status];
    if (freshness.stale) flags.push('stale');
    versions.push({
      ...r,
      jurisdictionLevel: level,
      geography: resolvedGeography,
      ruleVersion: ruleVersion || null,
      freshness,
      flags,
    });
    groups.set(id, versions);
  }
  return [...groups.values()].flatMap((group) =>
    group
      .sort((a, b) => b.version - a.version)
      .map((r, i) => {
        if (i && r.checked > group[i - 1].checked)
          throw Error('Invalid history');
        return i ? { ...r, flags: [...r.flags, 'superseded'] } : r;
      }),
  );
}

export function compareVersions(records, id) {
  if (!Array.isArray(records) || !text(id)) return [];
  const history = records
    .filter((r) => r.id === id)
    .sort((a, b) => a.version - b.version);
  const diffs = [];
  for (let i = 1; i < history.length; i++) {
    const before = history[i - 1];
    const after = history[i];
    const changes = [];
    if (before.status !== after.status) changes.push('status');
    if (before.checked !== after.checked) changes.push('last-verified date');
    if (before.ruleVersion !== after.ruleVersion) changes.push('rule version');
    if (before.url !== after.url) changes.push('source URL');
    if (JSON.stringify(before.clauses) !== JSON.stringify(after.clauses))
      changes.push('clause text or draft');
    if (changes.length) {
      diffs.push({
        from: before.version,
        to: after.version,
        changes,
      });
    }
  }
  return diffs;
}

export function align(row, lang) {
  if (!Object.hasOwn(languages, lang)) throw Error('Unsupported language');
  const expected = glossary[row.term][lang];
  const draft = row[lang];
  const flags = [];
  if (!draft) flags.push('Incomplete translation');
  else {
    if (
      !draft
        .normalize()
        .split(/[\s।,]+/u)
        .includes(expected.normalize())
    )
      flags.push('Check glossary wording');
    const numbers = (s) => (s.match(/\d+/g) || []).join(',');
    if (numbers(row.source) !== numbers(draft)) flags.push('Check numbers');
  }
  return { expected, draft, flags };
}

export function reviewPacket(record, lang, choices) {
  requirePermission('civictranslationmemory.review');
  if (
    !Array.isArray(choices) ||
    choices.length !== record.clauses.length ||
    record.clauses.some(
      (row, i) =>
        !notes.slice(1).includes(choices[i]) ||
        (choices[i] === notes[1] &&
          (record.flags.length || align(row, lang).flags.length)),
    )
  )
    throw Error('Resolve review flags');
  return {
    id: record.id,
    version: record.version,
    ruleVersion: record.ruleVersion || null,
    authority: record.authority,
    jurisdictionLevel: record.jurisdictionLevel,
    geography: record.geography,
    lang,
    choices: [...choices],
    source: record.url,
    lastVerified: record.checked,
    freshness: record.freshness?.level || 'Unknown',
    created: new Date().toISOString(),
    status: 'Editorial draft only',
  };
}
