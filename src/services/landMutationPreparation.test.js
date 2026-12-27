import { describe, expect, it } from 'vitest';
import {
  addPreparationEvent, buildPreparation, dependencyRecords, CASE_TYPES, cleanPreparation,
  MUTATION_SOURCES, preparationText, sourceFreshness, validDay,
} from './landMutationPreparation';

describe('land mutation preparation', () => {
  it('routes verified state terminology separately and flags other jurisdictions', () => {
    expect(buildPreparation('Maharashtra', 'gift').region.terminology).toContain('Ferfar');
    expect(buildPreparation('Uttar Pradesh', 'sale').region.terminology).toContain('Khatauni');
    expect(buildPreparation('Uttar Pradesh', 'sale').review).toContain('section 35(2)');
    expect(buildPreparation('Maharashtra', 'sale').review).toBeUndefined();
    expect(buildPreparation('Uttar Pradesh', 'clerical').review).toBeUndefined();
    expect(buildPreparation('Karnataka', 'inheritance').status).toBe('unverified');
    expect(buildPreparation('', 'sale').status).toBe('incomplete');
    expect(buildPreparation('Maharashtra', '__proto__').status).toBe('incomplete');
  });

  it('keeps preparation lists distinct and refers title, map and copy requests separately', () => {
    const lists = ['inheritance', 'sale', 'gift', 'clerical'].map((type) => buildPreparation('Maharashtra', type).items);
    expect(new Set(lists.map(JSON.stringify)).size).toBe(4);
    for (const type of ['title', 'map', 'copy']) {
      const plan = buildPreparation('Maharashtra', type);
      expect(plan.status).toBe('referral');
      expect(plan.items).toEqual([]);
      expect(plan.route).toBeTruthy();
    }
  });

  it('validates calendar dates and sorts events without inventing dates', () => {
    expect(validDay('2024-02-29')).toBe(true);
    expect(validDay('2025-02-29')).toBe(false);
    expect(validDay('2026-04-31')).toBe(false);
    expect(addPreparationEvent([], 'receipt', '')).toHaveProperty('error');
    const first = addPreparationEvent([], 'hearing', '2026-07-20').events;
    expect(addPreparationEvent(first, 'hearing', '2026-07-20')).toHaveProperty('error');
    expect(addPreparationEvent(first, 'receipt', '2026-07-01').events[0].type).toBe('receipt');
  });

  it('sanitises stored data and exports citations and checklist state', () => {
    const clean = cleanPreparation({ state: 'Maharashtra', type: 'gift', checked: [0, 0, 90],
      name: 'private', events: [{ type: 'receipt', date: '2026-07-01', private: 'secret' }, { type: 'bad', date: 'x' }] });
    expect(clean.checked).toEqual([0]);
    expect(JSON.stringify(clean)).not.toMatch(/private|secret/);
    const text = preparationText(clean);
    expect(text).toContain('[x] Registered gift deed');
    expect(text).toContain('2026-07-01');
    expect(text).toContain(MUTATION_SOURCES.mhLaw.url);
    expect(text).toContain('not proof of title');
  });

  it('marks stale and future verification dates and has source metadata', () => {
    for (const source of Object.values(MUTATION_SOURCES)) {
      expect(source.authority).toBeTruthy();
      expect(source.url).toMatch(/^https:\/\//);
      expect(validDay(source.verified)).toBe(true);
    }
    expect(sourceFreshness({ verified: '2026-01-01' }, '2026-07-30')).toBe('stale');
    expect(sourceFreshness({ verified: '2026-08-01' }, '2026-07-30')).toBe('unknown');
    expect(sourceFreshness({ verified: '2026-07-01' }, '2026-07-30')).toBe('current');
    expect(Object.keys(CASE_TYPES)).toHaveLength(9);
  });
});

describe('dependency source review', () => {
  const record = { id: 'service', jurisdiction: 'Assam', version: 1, authority: 'Test authority',
    title: 'Test service', verified: '2024-01-01', effective: null, published: null, status: 'reviewed',
    overview: 'Example', cases: { inheritance: 'Succession documents' }, url: 'https://basundhara.assam.gov.in/services' };
  it('separates jurisdiction, case and freshness boundaries', () => {
    const select = (date, type = 'inheritance') => dependencyRecords([record], 'Assam', type, date)[0];
    expect(select('2024-03-31').guidance).toContain('Succession');
    expect(select('2024-04-01').guidance).toContain('review');
    expect(select('2024-03-31', 'gift').guidance).not.toContain('Succession');
    expect(dependencyRecords([record], 'Delhi', 'sale')).toEqual([]);
  });
  it('rejects duplicate versions, malformed dates and mismatched hosts', () => {
    expect(() => dependencyRecords([record, record])).toThrow();
    for (const patch of [{ published: '2024-02-30' }, { jurisdiction: 'Delhi' }, { version: 2 }]) {
      expect(() => dependencyRecords([{ ...record, ...patch }])).toThrow();
    }
  });
  it('holds back conflicting and unavailable guidance', () => {
    for (const status of ['conflicting', 'unavailable', 'superseded']) {
      const [result] = dependencyRecords([{ ...record, status }], 'Assam', 'inheritance', record.verified);
      expect(result.guidance).not.toContain('Succession');
    }
  });
});
