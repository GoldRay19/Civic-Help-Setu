export const sources = {
  pib1664707: {
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1664707&lang=2&reg=48',
    published: '2020-10-15', retrieved: '2026-12-24',
    sha256: 'd67b8653392aa1c319cc834f763a8af23f2246174b331d8572852dce304e3876',
  },
  pib2042962: {
    url: 'https://www.pib.gov.in/Pressreleaseshare.aspx?PRID=2042962&lang=2&reg=48',
    published: '2024-08-08', retrieved: '2026-12-24',
    sha256: '499f30b0dc4274bdd2fbf17f4a1952d97f8e1bef6acba3682b930dc41e9c5d49',
  },
};

export const kinds = ['project', 'tender', 'award', 'work order', 'variation', 'inspection', 'completion'];
export const labels = {
  scope: 'Scope', amount: 'Amount (₹ crore)', deadline: 'Scheduled completion',
  contractorId: 'Contractor identifier', contractor: 'Contractor', impact: 'Community context',
};

export const records = [
  {
    id: 'zo-plan', kind: 'project', date: '2020-05-23', source: 'pib1664707',
    title: 'Expert group report approved', locator: 'Expert group and project dimensions',
    fields: { scope: 'Tunnel 14.15 km, approach road 18.63 km', impact: 'Planned all-weather connection between Srinagar valley and Leh.' },
  },
  {
    id: 'zo-bid', kind: 'tender', date: '2020-06-10', source: 'pib1664707',
    title: 'NHIDCL invited bids', locator: 'Bidding history', parent: 'zo-plan', link: 'verified', fields: {},
  },
  {
    id: 'zo-award', kind: 'award', date: '2020-08-25', source: 'pib1664707',
    title: 'Letter of acceptance issued', locator: 'Financial bids and acceptance',
    parent: 'zo-bid', link: 'verified', basis: 'Award quote',
    fields: { amount: '4509.50', contractor: 'Megha Engineering & Infrastructure Limited' },
  },
  {
    id: 'zo-update', kind: 'project', date: '2024-08-08', source: 'pib2042962',
    title: 'Parliamentary project update', locator: 'Project dimensions, cost, schedule and employment',
    parent: 'zo-plan', link: 'inferred', basis: 'Total project cost',
    fields: { scope: 'Tunnel 13.153 km, approach roads 17.030 km', amount: '6809.69', deadline: '2026-09-29',
      impact: 'The ministry reported 1,043 local workers across the consultant, contractor and subcontractor.' },
  },
];

export function timeline(rows) {
  const byId = new Map(rows.map(row => [row.id, row]));
  if (byId.size !== rows.length) throw Error('Duplicate record');
  return [...rows].sort((a,b) => a.date.localeCompare(b.date)).map(row => {
    const prior = byId.get(row.parent);
    if (!sources[row.source] || !kinds.includes(row.kind) ||
        (row.parent && (!prior || prior.date >= row.date || !['inferred','verified'].includes(row.link)))) {
      throw Error('Check source or relationship');
    }
    const changes = [];
    if (prior?.kind === row.kind) {
      for (const key of ['amount', 'deadline', 'scope', 'contractorId']) {
        if (key === 'amount' && (!row.basis || prior.basis !== row.basis)) continue;
        const before = prior.fields[key];
        const after = row.fields[key];
        if (before != null && after != null && before !== after) changes.push({ key, before, after });
      }
    }
    return { ...row, changes };
  });
}
