// Official publications, not a live inventory. Human approval is deliberately unset.
const checkedAt = '2026-12-29T13:54:26Z';
const budget2024 = 'https://ndmc.gov.in/departments/Departments/Finance/budget-2024-25/Final%20Vol.-II%202024-25.pdf#page=92';
const budget2025 = 'https://ndmc.gov.in/departments/Departments/Finance/budget-2025-26/Budget%202025-26%20Vol%202.pdf#page=109';
const workSites = {
  'ndmc-market-access': ['sbs', 'mohan-singh', 'palika-place'],
  'ndmc-bm2-access': ['charak', 'talkatora-stadium', 'aashirwaad', 'palika-bhawan', 'akbar', 'chanakya', 'yashwant'],
  'ndmc-bm3-access': ['psoi', 'maternity', 'talkatora-garden'],
};

const document = (id, workId, fields) => ({
  id, revision: 1, workId, authorityId: 'ndmc', jurisdictionId: 'in-dl-ndmc',
  facilityIds: workSites[workId],
  publicationDate: null, effectiveFrom: null, effectiveTo: null,
  retrievedAt: checkedAt, lastCheckedAt: checkedAt, refreshDays: 90,
  availability: 'available', budget: null, parent: null,
  review: { state: 'pending', at: null, reviewer: null, reason: 'Initial transcription requires independent source, scope, privacy and legal review.', flags: [] },
  ...fields,
});

export const catalog = {
  schemaVersion: 1,
  jurisdictions: [{ id: 'in-dl-ndmc', country: 'IN', state: 'Delhi', locality: 'New Delhi Municipal Council area' }],
  authorities: [{ id: 'ndmc', name: 'New Delhi Municipal Council', jurisdictionId: 'in-dl-ndmc', sourceHosts: ['ndmc.gov.in', 'www.ndmc.gov.in', 'govtprocurement.delhi.gov.in'] }],
  facilities: [
    ['sbs', 'SBS Place'], ['mohan-singh', 'Mohan Singh Place'], ['palika-place', 'Palika Place'],
    ['charak', 'Charak Palika Hospital'], ['talkatora-stadium', 'Talkatora Indoor Stadium'],
    ['aashirwaad', 'Aashirwaad Old Age Home'], ['palika-bhawan', 'Palika Bhawan'],
    ['akbar', 'Akbar Bhawan'], ['chanakya', 'Chanakya Bhawan'], ['yashwant', 'Yashwant Place residential and office complex'],
    ['psoi', 'PSOI Club'], ['maternity', 'Palika Maternity Hospital'], ['talkatora-garden', 'Talkatora Garden'],
  ].map(([id, name]) => ({ id, name, authorityId: 'ndmc', jurisdictionId: 'in-dl-ndmc' })),
  works: [
    { id: 'ndmc-market-access', title: 'Accessibility works at three municipal market buildings', authorityId: 'ndmc', jurisdictionId: 'in-dl-ndmc', facilityIds: ['sbs', 'mohan-singh', 'palika-place'], scope: 'Combined scheme 20/1, field code 101. Amounts cover all three buildings; no site allocation is inferred.' },
    { id: 'ndmc-bm2-access', title: 'Accessibility improvements at seven municipal buildings', authorityId: 'ndmc', jurisdictionId: 'in-dl-ndmc', facilityIds: ['charak', 'talkatora-stadium', 'aashirwaad', 'palika-bhawan', 'akbar', 'chanakya', 'yashwant'], scope: 'Combined scheme 20/2, field code 102. Building-level completion evidence is not indexed.' },
    { id: 'ndmc-bm3-access', title: 'Accessibility tender for PSOI Club, maternity hospital and Talkatora Garden', authorityId: 'ndmc', jurisdictionId: 'in-dl-ndmc', facilityIds: ['psoi', 'maternity', 'talkatora-garden'], scope: 'Tender 2026_NDMC_288182_1, reference 83/EE(BM-III)/2025-26. This bundle includes a garden; it is not linked to the other budget schemes without evidence.' },
  ],
  documents: [
    document('market-budget-2024', 'ndmc-market-access', {
      kind: 'budget_estimate', title: 'NDMC budget 2024–25, volume II', url: budget2024,
      locator: 'Printed page 580; scheme 20/1; 2024–25 budget estimate column; figures in thousands of rupees.',
      summary: 'The three-building accessibility scheme has a budget estimate of ₹5,000,000. This is neither a work order nor a completion record.',
      effectiveFrom: '2024-04-01', effectiveTo: '2025-03-31', budget: { amount: 5000000, currency: 'INR', basis: 'estimate' },
    }),
    document('market-revised-2024', 'ndmc-market-access', {
      kind: 'budget_estimate', title: 'NDMC budget 2025–26, revised estimate for 2024–25', url: budget2025,
      locator: 'Printed page 593; scheme 20/1; 2024–25 revised estimate column; 1,000 × ₹1,000.',
      summary: 'The revised estimate for the earlier period is ₹1,000,000. Revised estimates and original estimates are distinct financial measures.',
      effectiveFrom: '2024-04-01', effectiveTo: '2025-03-31', budget: { amount: 1000000, currency: 'INR', basis: 'revised_estimate' },
      parent: { id: 'market-budget-2024', revision: 1 },
    }),
    document('market-budget-2025', 'ndmc-market-access', {
      kind: 'budget_estimate', title: 'NDMC budget 2025–26, three-building scheme', url: budget2025,
      locator: 'Printed page 593; scheme 20/1; 2025–26 budget estimate column; 15,800 × ₹1,000.',
      summary: 'The combined scheme has a budget estimate of ₹15,800,000 for 2025–26. No expenditure or completion is inferred.',
      effectiveFrom: '2025-04-01', effectiveTo: '2026-03-31', budget: { amount: 15800000, currency: 'INR', basis: 'estimate' },
    }),
    document('bm2-budget-2025', 'ndmc-bm2-access', {
      kind: 'budget_estimate', title: 'NDMC budget 2025–26, seven-building scheme', url: budget2025,
      locator: 'Printed page 593; scheme 20/2; 2025–26 budget estimate column; 20,000 × ₹1,000.',
      summary: 'The seven-building accessibility scheme has a combined budget estimate of ₹20,000,000. The document does not establish site completion.',
      effectiveFrom: '2025-04-01', effectiveTo: '2026-03-31', budget: { amount: 20000000, currency: 'INR', basis: 'estimate' },
    }),
    document('bm3-tender-2026', 'ndmc-bm3-access', {
      kind: 'tender', title: 'NDMC accessibility tender 2026_NDMC_288182_1',
      url: 'https://govtprocurement.delhi.gov.in/nicgep/app?component=%24DirectLink&page=FrontEndViewTender&service=direct&sp=S%2FbkJl1yTpU7rMQwuhnM%2BhQ%3D%3D',
      locator: 'Tender details: work item and critical dates. Tender documents are no longer downloadable on the listing.',
      summary: 'The listing invites accessibility works for the three named sites. Tender value is ₹3,363,118; it does not establish an award, spending or completion.',
      publicationDate: '2026-03-06', budget: { amount: 3363118, currency: 'INR', basis: 'tender_value' },
    }),
  ],
};

export const loadCatalog = async () => catalog;
