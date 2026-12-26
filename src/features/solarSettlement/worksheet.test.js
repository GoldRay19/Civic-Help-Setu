import { describe, expect, it } from 'vitest';
import { journey, sourceIssue, sources } from './rules';
import { energy, initial, reconcile } from './worksheet';

const today = '2026-12-26';
const bill = { ...initial, generation: '0.4', generationUnit: 'MWh', consumption: '250000', consumptionUnit: 'Wh', exported: '175' };

describe('jurisdiction and source checks', () => {
  it('distinguishes Delhi registration from Maharashtra commissioning evidence', () => {
    const delhi = journey('brpl', '', today);
    expect(delhi.version).toContain('2024');
    expect(delhi.steps.find(step => step.id === 'design').evidence).toContain('inverter');
    const mh = journey('msedcl', 'new', today);
    expect(mh.version).toContain('MERC 2026');
    expect(mh.steps.find(step => step.id === 'start').evidence).toContain('signed after');
    expect(mh.steps.every(step => step.owner && step.prerequisite && step.evidence)).toBe(true);
  });
  it('does not apply new terms to earlier or uncertain approvals', () => {
    expect(journey('msedcl', 'earlier', today).version).toMatch(/Earlier/);
    expect(journey('msedcl', '', today).guidance).toMatch(/Confirm your applicable version/);
    expect(journey('unknown', '', today).review).toBe(true);
  });
  it('flags stale links after the inclusive review window', () => {
    expect(sourceIssue(sources.scheme, '2027-03-26')).toBe('');
    expect(sourceIssue(sources.scheme, '2027-03-27')).toMatch(/Stale/);
    expect(sourceIssue({ ...sources.brpl, expires: '2026-12-25' }, today)).toMatch(/Expired/);
    expect(sourceIssue({ ...sources.brpl, url: 'javascript:alert(1)' }, today)).toMatch(/Unavailable/);
  });
  it.each([undefined, { ...sources.brpl, unavailable: true }, { ...sources.brpl, checked: '2025-01-01' }])(
    'falls back to generic steps for missing or unavailable local evidence', source => {
      const plan = journey('brpl', '', today, { ...sources, brpl: source });
      expect(plan.review).toBe(true);
      expect(plan.guidance).not.toContain('10 kW');
      expect(plan.steps.some(step => step.id === 'design')).toBe(false);
    },
  );
});

describe('energy and first credit checks', () => {
  it('converts mixed units without inventing savings or credit', () => {
    expect(energy('0.001', 'MWh')).toBe(energy('1000', 'Wh'));
    const result = reconcile({ ...bill, billImport: '25', billExport: '175', credit: '149' }, today);
    expect(result.issues).toEqual([]);
    expect(result.notes).toContain('Simple surplus before banking rules • 150 kWh');
    expect(result.notes).toContain('Statement import matches the worksheet.');
    expect(result.notes.join(' ')).toMatch(/1 kWh below/);
  });
  it('does not derive measured exports from monthly totals', () => {
    expect(reconcile({ ...bill, exported: '' }, today).notes.join(' ')).toContain('measured export');
    const result = reconcile({ ...initial, generation: '120', consumption: '300', exported: '0', credit: '0' }, today);
    expect(result.notes).toContain('Calculated grid import • 180 kWh');
    expect(result.notes).toContain('Statement credit quantity matches the worksheet.');
    expect(result.notes).toContain('Grid export • 0 kWh');
  });
  it('counts gross generation independently, and never substitutes a missing tariff', () => {
    const gross = { ...bill, mode: 'gross' };
    expect(reconcile(gross, today).notes).toContain('Calculated grid import • 250 kWh');
    expect(reconcile(gross, today).notes.join(' ')).not.toContain('₹');
    expect(reconcile({ ...gross, rate: '2.50' }, today).notes.join(' ')).toContain('₹1000.00');
    expect(reconcile({ ...gross, rate: '0' }, today).notes.join(' ')).toContain('₹0.00');
  });
  it.each(['-2', 'NaN', '1.2002', '1e3', '0x10'])('rejects invalid input %s', generation => {
    expect(reconcile({ ...bill, generation }, today).issues.length).toBeGreaterThan(0);
  });
  it('flags impossible flows and reversed or missing timeline events', () => {
    expect(reconcile({ ...bill, exported: '401' }, today).issues[0]).toContain('balance');
    expect(reconcile({ ...bill, exported: '0' }, today).issues[0]).toContain('balance');
    const result = reconcile({ ...bill, commissioned: today, statement: '2026-12-01', status: 'seen' }, today);
    expect(result.issues).toHaveLength(2);
  });
});
