import { it, expect } from 'vitest';
import { estimate, outline, routing, law, offices } from './rtiFirstAppealIndex';
const base = {
  jurisdiction: 'Central',
  office: 'dea',
  kind: 'pending',
  application: '2024-01-29',
  received: '2024-01-30',
  ruleVerified: true,
  eventVerified: true,
  held: [],
};
it('waits until the leap-day response period ends and counts 30 calendar days', () => {
  expect(estimate(base, '2024-02-29').start).toBeUndefined();
  expect(estimate(base, '2024-03-01')).toMatchObject({
    anchor: '2024-02-29',
    start: '2024-03-01',
    end: '2024-03-30',
  });
  expect(estimate(base, '2024-03-30').late).toBe(false);
  expect(estimate(base, '2024-03-31').late).toBe(true);
});
it.each([
  { ruleVerified: false },
  { eventVerified: false },
  { special: true },
  { received: '2023-02-29' },
  { received: '2024-01-28' },
  { received: '2027-01-01' },
  { conflict: true },
  { jurisdiction: 'Delhi' },
  { transferred: true, sender: 'A', transfer: '2024-02-01' },
])('withholds estimates for uncertain inputs %o', (patch) => {
  expect(estimate({ ...base, ...patch }, '2024-05-01').end).toBeUndefined();
});
it('uses confirmed transferee receipt instead of dispatch', () => {
  const d = {
    ...base,
    transferred: true,
    sender: 'Original office',
    transfer: '2024-02-01',
    accepted: '2024-02-04',
  };
  expect(estimate(d, '2024-04-01').anchor).toBe('2024-03-05');
  expect(estimate({ ...d, accepted: '2024-01-31' }, '2024-04-01').reason).toMatch(/order/);
  expect(outline(d, '2024-04-01').missing).toContain('Receiving office acknowledgement');
});
it.each(['partial', 'refused', 'consultation'])('uses receipt for %s', (kind) => {
  const result = outline({ ...base, kind, decision: true, reply: '2024-02-29' }, '2024-03-01');
  expect(result.timing).toContain('2024-03-30');
  expect(result.text).toContain(law.lastVerifiedAt);
  expect(result.text).toContain(offices.dea.url);
  expect(result.missing).toContain('Decision and receipt proof');
});
it('distinguishes the third party order from consultation and handles year rollover', () => {
  expect(estimate({ ...base, kind: 'third', order: '2024-12-20' }, '2024-12-21').end).toBe(
    '2025-01-19',
  );
  expect(estimate({ ...base, kind: 'consultation' }, '2024-04-01').end).toBeUndefined();
});
it('withholds mismatched directories and labels unknown offices', () => {
  expect(routing({ ...base, office: 'household' }).url).toBeUndefined();
  expect(routing({ ...base, office: 'household', jurisdiction: 'Maharashtra' }).url).toBe(
    offices.household.url,
  );
  expect(routing({ ...base, office: 'other', authority: 'Unknown' }).instruction).toContain(
    'unavailable',
  );
  const household = routing({ ...base, office: 'household', jurisdiction: 'Maharashtra' });
  expect(household.sourceLastUpdated).toBe('2025-12-05');
  expect(household.sourceNote).toContain('Reconfirm');
});
it('exports official law version, jurisdiction and verification metadata with the document index', () => {
  const prepared = outline(base, '2024-02-01');
  expect(prepared.text).toContain(law.version);
  expect(prepared.text).toContain(law.jurisdiction);
  expect(prepared.text).toContain(law.lastVerifiedAt);
  expect(prepared.text).toContain(law.effectiveDate);
  expect(prepared.text).toContain(offices.dea.sourceAuthority);
  expect(prepared.text).toContain(offices.dea.url);
});
