export const fields = {
  area: 'Service area',
  membership: 'Membership',
  fees: 'Fees and deposits',
  loans: 'Borrowing',
  open: 'Open digital access',
  restricted: 'Restricted digital access',
  formats: 'Accessible formats',
  technology: 'Assistive technology',
  languages: 'Collections by language',
  physical: 'Physical access',
};

// Each fact references a source within its own record. Omission means unknown.
export const records = [
  {
    id: 'ndmc-central', name: 'NDMC Central Library',
    sources: [
      { title: 'New Delhi Municipal Council • Library Unit', url: 'https://www.ndmc.gov.in/departments/pr_department_library.aspx', checked: '2026-12-24' },
    ],
    facts: {
      area: ['Municipal • Palika Kendra, New Delhi', 0],
      membership: ['Delhi residents can register at the central branch.', 0],
      fees: ['Adults pay ₹300 security and ₹100 annually. Children through age 14 pay ₹100 security and ₹50 annually. Other branches have separate terms.', 0],
      physical: ['Public entry during posted hours. Step-free access unconfirmed.', 0],
    },
    corrections: [],
  },
  {
    id: 'goa-state', name: 'Krishnadas Shama Goa State Central Library',
    sources: [
      { title: 'Goa State Central Library • Circulation', url: 'https://centrallibrary.goa.gov.in/circulation-section', checked: '2026-12-24' },
      { title: 'Government of Goa • Membership rules (PDF)', url: 'https://www.goa.gov.in/wp-content/uploads/2026/02/Membership-Rules.pdf', checked: '2026-12-24' },
    ],
    facts: {
      area: ['State • Goa', 0],
      membership: ['Take the attested printout of your online application to the membership counter.', 1],
      fees: ['Check before paying. Circulation describes deposits starting at ₹200. The rules list ₹450 for Plan 2 and ₹750 for Plan 3 as membership fees. Refund terms unconfirmed.', 0, 1],
      loans: ['Plan 2 lists two books and Plan 3 lists three, each for 30 days.', 1],
      languages: ['Konkani, Marathi, Hindi and English', 0],
      physical: ['Circulation is on the third floor. Confirm lift access before travel.', 0],
    },
    corrections: [],
  },
  {
    id: 'du-braille', name: 'University of Delhi Braille Library',
    sources: [
      { title: 'Delhi University Library System • Library rules', url: 'https://duls.du.ac.in/brll/node/116', checked: '2026-12-24' },
      { title: 'Delhi University Library System • Services', url: 'https://duls.du.ac.in/brll/node/119', checked: '2026-12-24' },
    ],
    facts: {
      area: ['University and specialist • Delhi', 0],
      membership: ['For visually impaired University of Delhi teaching staff and students in the listed undergraduate, postgraduate and research programmes.', 0],
      physical: ['Members only. Step-free access unconfirmed.', 0],
      formats: ['Braille study materials', 1],
      technology: ['Screen readers for digital content', 1],
    },
    corrections: [],
  },
  {
    id: 'ndli-discovery', name: 'National Digital Library of India',
    sources: [
      { title: 'NDLI • Search and discovery FAQ', url: 'https://ndl.iitkgp.ac.in/faq', checked: '2026-12-24' },
    ],
    facts: {
      area: ['National • Online', 0],
      membership: ['Many items can be accessed without an account.', 0],
      fees: ['NDLI services are free. Check provider licensing for each item.', 0],
      open: ['Search and open materials available without signing in.', 0],
      restricted: ['Some licensed items require an NDLI login. Providers may restrict access further.', 0],
      physical: ['Online service', 0],
    },
    corrections: [],
  },
];

export function stale(source, now = Date.now()) {
  const checked = Date.parse(source.checked + 'T00:00:00Z');
  return !Number.isFinite(checked) || checked > now || now - checked >= 90 * 86400000;
}

export function confirmed(record) {
  return record.corrections.filter(change => change.status === 'institution-confirmed' &&
    Object.hasOwn(fields, change.field) && record.sources[change.source]?.url &&
    change.summary && /^\d{4}-\d{2}-\d{2}$/.test(change.date) &&
    change.date <= record.sources[change.source].checked);
}

export function matches(record, query, field) {
  return (!field || Boolean(record.facts[field])) &&
    [record.name, ...Object.values(record.facts).map(([value]) => value)]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

export function citations(list) {
  return list.map(record => [record.name, ...record.sources.map(source =>
    [source.title, source.url, 'Checked ' + source.checked, stale(source) ? 'Review due' : ''].filter(Boolean).join(' — ')),
  ].join('\n')).join('\n\n');
}
