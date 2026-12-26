import { Permit, RestorationDefect } from './models/permitModel.js';

export const areas = { TN: 'Chennai · Tamil Nadu', MH: 'Mumbai · Maharashtra' };
const hosts = {
  TN: ['erp.chennaicorporation.gov.in', 'chennaicorporation.gov.in'],
  MH: ['portal.mcgm.gov.in', 'www.mcgm.gov.in'],
};
export const authorities = { TN: 'Greater Chennai Corporation', MH: 'Brihanmumbai Municipal Corporation' };
export const topics = ['Permit', 'Defect', 'Verification'];
export const records = [];
export const defectRecords = [];

export function addPermit(permitData) {
  try {
    const permit = new Permit(permitData);
    // Check for duplicate permit ID
    const existingIndex = records.findIndex(r => r.permitId === permit.permitId);
    if (existingIndex >= 0) {
      records[existingIndex] = { ...records[existingIndex], ...permit.toJSON(), version: records[existingIndex].version + 1 };
    } else {
      records.push(permit.toJSON());
    }
    // Sort by permitId
    records.sort((a, b) => a.permitId.localeCompare(b.permitId));
    return permit;
  } catch (e) {
    console.error('Failed to add permit:', e.message);
    throw e;
  }
}

export function addDefect(defectData) {
  try {
    const defect = new RestorationDefect(defectData);
    // Check for duplicate defect ID
    const existingIndex = defectRecords.findIndex(r => r.defectId === defect.defectId);
    if (existingIndex >= 0) {
      defectRecords[existingIndex] = { ...defectRecords[existingIndex], ...defect.toJSON() };
    } else {
      defectRecords.push(defect.toJSON());
    }
    // Sort by defectId
    defectRecords.sort((a, b) => a.defectId.localeCompare(b.defectId));
    return defect;
  } catch (e) {
    console.error('Failed to add defect:', e.message);
    throw e;
  }
}

export function getPermit(permitId) {
  return records.find(r => r.permitId === permitId) || null;
}

export function getDefect(defectId) {
  return defectRecords.find(r => r.defectId === defectId) || null;
}

export function searchPermits(area, topic, phrase) {
  const words = phrase.toLowerCase().trim().split(/\s+/);
  return records.filter(
    (r) =>
      (!area || r.area === area) &&
      (!topic || r.topic === topic) &&
      words.every((w) =>
        [
          r.permitId,
          r.roadSegment,
          r.utilityPurpose,
          r.issuingAuthority,
          r.fact,
          r.tip,
          r.url,
          aliases[topic],
          areas[r.area],
          r.area,

          'roadwork digging road cut excavation municipal utility restoration',
        ]
          .join(' ')
          .toLowerCase()
          .includes(w),
      ),
  );
}

export function searchDefects(area, topic, phrase) {
  const words = phrase.toLowerCase().trim().split(/\s+/);
  return defectRecords.filter(
    (r) =>
      (!area || r.area === area) &&
      (!topic || r.topic === topic) &&
      words.every((w) =>
        [
          r.defectId,
          r.roadSegment,
          r.defectDescription,
          r.fact,
          r.tip,
          r.url,
          aliases[topic],
          areas[r.area],
          r.area,

          'roadwork digging road cut excavation municipal utility restoration',
        ]
          .join(' ')
          .toLowerCase()
          .includes(w),
      ),
  );
}

export function indexRecords(rows) {
  const map = new Map();
  for (const row of rows) {
    if (
      !row ||
      row.version !== 1 ||
      row.authority !== authorities[row.area] ||
      ![row.id, row.topic, row.title, row.fact, row.tip, row.url].every(
        (x) => typeof x === 'string' && x.trim(),
      ) ||
      !/^([a-z]{2})-[a-z-]+$/.test(row.id) ||
      typeof row.area !== 'string' ||
      !Object.hasOwn(areas, row.area) ||
      !row.id.startsWith(row.area.toLowerCase() + '-') ||
      !topics.includes(row.topic) ||
      !Number.isInteger(row.days) ||
      row.days < 1 ||
      !validDate(row.checked) ||
      (row.published !== null && (!validDate(row.published) || row.published > row.checked))
    )
      throw Error('Incomplete source');
    const url = new URL(row.url);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !hosts[row.area].includes(url.host)
    )
      throw Error('Invalid destination');
    const prior = map.get(row.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(row)) throw Error('Conflicting source');
    map.set(row.id, row);
  }
  for (const row of map.values()) {
    if (
      row.next !== undefined &&
      (row.next === row.id ||
        map.get(row.next)?.area !== row.area ||
        map.get(row.next)?.topic !== (row.topic === 'Report' ? 'Follow-up' : 'Report'))
    )
      throw Error('Invalid hand-off');
  }
  return [...map.values()].sort((a, b) => a.id.localeCompare(b.id, 'en'));
}

export function status(row, decision, day = new Date().toISOString().slice(0, 10)) {
  if (decision === 'retired') return 'Retired';
  if (!validDate(row.checked) || !validDate(day) || row.checked > day) return 'Unverified date';
  if (new Date(day).getTime() - new Date(row.checked).getTime() >= row.days * 86400000)
    return ['pending', 'revise'].includes(decision)
      ? 'Stale · disputed · confirm with authority'
      : 'Stale · confirm with authority';
  return (
    {
      approved: 'Source checked',
      pending: 'Disputed · review pending',
      revise: 'Correction required',
      retired: 'Retired',
      rejected: 'Dispute rejected · check original',
    }[decision] || 'Review unavailable · unverified'
  );
}

export function citation(r, state) {
  return [
    r.id,
    r.title,
    r.authority,
    areas[r.area],

    r.url,
    'Published ' + (r.published || 'date unavailable'),
    'Checked ' + r.checked,
    state,
  ].join(' · ');
}

export const reasons = [
  'Broken link',
  'Conflicting information',
  'Wrong jurisdiction',
  'Outdated guidance',
];

export const actions = {
  approve: 'approved',
  reject: 'rejected',
  revise: 'revise',
  retire: 'retired',
};

// Alias map for search indexing
const aliases = {
  Permit: 'permission authorised dates timeline reinstatement certificate agency contractor',
  Defect: 'broken surface open trench defect restoration inspection repair',
  Verification: 'inspection verified passed failed pending',
};

export const today = () => new Date().toISOString().slice(0, 10);
export const validDate = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;