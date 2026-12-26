const bengaluru = {
  state: 'Karnataka', district: 'Bengaluru Urban', authority: 'Tree Officer · Bengaluru',
  index: 'https://site.bbmp.gov.in/departmentwebsites/Forest%20Department/downloads.html',
  inspection: 'BBMP lists a field inspection report on plantations and translocated trees. A match to this project is unconfirmed.'
};

const historical = { revision: 1, checked: '2026-12-23', start: null, end: null };

export const records = [
  {
    ...historical, ...bengaluru, id: 'ka-kothnur', name: 'Kothnur depot entry line · Reach 6',
    source: 'BMRCL compensatory plantation plan · page 4',
    url: 'https://site.bbmp.gov.in/departmentwebsites/Forest%20Department/forest/Compensatory%20Plantation%20Plan%20for%20Kothnur%20Depot%20entry%20line.pdf#page=4',
    period: '2021', trees: 33, plants: 330,
    permission: 'The plan cites removal approval under A9/Tree Cutting/BMRCL/CR-34/2020-21 and a requirement to submit a planting plan.',
    planting: 'BMRCL proposal associated with the approved removals.',
    conflict: 'The plan cites 8 April 2021. The BBMP index lists a 9 April 2021 memorandum. Confirm whether these refer to the same order.'
  },
  {
    ...historical, ...bengaluru, id: 'ka-kadugodi', name: 'Kadugodi plantation · Metro',
    source: 'BBMP Forest Wing · memorandum index', url: bengaluru.index,
    period: '2021-03-26', trees: null, plants: null,
    permission: 'Index entry for translocation and felling. Check the underlying memorandum for tree IDs and conditions.',
    planting: 'No matching compensatory planting target verified in this snapshot.'
  },
  {
    ...historical, id: 'dl-dwarka-25', name: 'Dwarka Sector 25 · Exhibition and Convention Centre',
    state: 'Delhi', district: 'South West Delhi', authority: 'Tree Officer · Delhi Forest Department',
    index: 'https://forest.delhi.gov.in/', source: 'IICC environmental compliance report · Form E, page 63',
    url: 'https://iiccl.dpiit.gov.in/annual-reports/report-rep/download/ECC_Dwarka_EC_Compliance_Report_Apr-Sep_2018.pdf#page=63',
    period: 'April–September 2018 report', trees: 1739, plants: 17390,
    permission: 'This Form E covers only the enclosed list. It specifies 90 days for felling or transplantation. The clock start is unconfirmed.',
    planting: 'The order assigns compensatory planting to the forest department at Ghumanpur near Garhi Mundu. Do not combine figures from other orders.',
    inspection: 'No project-specific inspection or survival outcome verified here. Ask for the inspection register.'
  }
];

export const topics = ['permission', 'plantation', 'inspection'];
export const reasons = ['location', 'correction', 'conflict'];

export function lookup(state, district, id, data = records) {
  const candidates = data.filter(r => r.state === state && r.district === district && (!id || id === r.id));
  if (!candidates.length) return { error: 'missing' };
  if (candidates.length !== 1 || !id) return { error: 'ambiguous' };
  const record = candidates[0];
  const allowed = { Karnataka: ['site.bbmp.gov.in'], Delhi: ['forest.delhi.gov.in', 'iiccl.dpiit.gov.in'] };
  try {
    for (const address of [record.url, record.index]) {
      const url = new URL(address);
      if (url.protocol !== 'https:' || url.username || url.password || !allowed[state]?.includes(url.host)) return { error: 'missing' };
    }
  } catch { return { error: 'missing' }; }
  return { record };
}

export function reviewId(body) {
  if (body?.consent !== true || Object.keys(body).length !== 5 || !topics.includes(body.topic) ||
    !reasons.includes(body.reason)) return null;
  const record = records.find(r => r.id === body.project && r.revision === body.revision);
  return record ? [record.id, record.revision, body.topic, body.reason].join('_') : null;
}

// Editorial guidance has its own version, independent of the moderated source revision.
export const guidance = {
  Karnataka: {
    version: 'KA-1',
    steps: [
      'Ask the Bengaluru Tree Officer for the signed memorandum, amendments and site tree list. Compare the notice date with the BBMP index.',
      'Match the planting plan to the memorandum. Request the site, dated completion record and responsible agency.',
      'Ask for the field report for that batch and any replacement record. Check translocated trees separately.'
    ]
  },
  Delhi: {
    version: 'DL-1',
    steps: [
      'Ask the Delhi Forest Department Tree Officer for Form E, its enclosed tree list and any later order. Confirm the start date directly.',
      'Match the compensatory site in Form E with the Forest Department planting register and dated batch count.',
      'Request the corresponding inspection register and later replacement entries. Compare only the same site and batch.'
    ]
  }
};

export function searchRecords(query, state, district, filter) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return records.filter(r => {
    if ((state && state !== r.state) || (district && district !== r.district)) return false;
    if (filter === 'conflict' && !r.conflict) return false;
    if (filter === 'unknown' && r.plants != null) return false;
    const text = [r.id, r.name, r.state, r.district, r.authority, r.source, r.period,
      r.permission, r.planting, r.inspection, r.conflict].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
}
