import { describe, expect, it } from 'vitest';
import {
  createMaintenanceEntry,
  findApplicableRule,
  maintenanceReminderState,
  RWH_COMPONENTS,
  safeGroundwaterStatement,
  summarizeMaintenance,
  validateRuleRecord,
} from './rainwaterComplianceService';

describe('rainwater harvesting compliance guide', () => {
  it('does not invent a jurisdiction requirement when no sourced rule exists', () => {
    expect(findApplicableRule([], 'Example City', 'commercial').status).toBe('unknown');
    expect(findApplicableRule([{ jurisdiction: 'Example City', buildingCategory: 'commercial', requirementStatus: 'required' }], 'Example City', 'commercial').status).toBe('incomplete');
  });

  it('requires a source, authority and version date before a rule can be presented as verified', () => {
    const record = { jurisdiction: 'Example City', buildingCategory: 'commercial', requirementStatus: 'required', threshold: '500 sq m', authority: 'Municipal building department', source: { url: 'https://example.gov.in/bylaw' }, versionDate: '2026-01-01' };
    expect(validateRuleRecord(record)).toEqual([]);
    expect(validateRuleRecord({ ...record, source: null })).toContain('Provide a secure official source URL.');
    expect(validateRuleRecord({ ...record, threshold: '' })).toContain('A required threshold must be quoted from the source.');
  });

  it('records maintenance outcomes without estimating groundwater recharge', () => {
    const result = createMaintenanceEntry({ buildingId: 'My building', componentId: RWH_COMPONENTS[0].id, checkedAt: '2026-12-28', outcome: 'repair-needed', reminderDate: '2027-01-10', notes: 'Gutter bracket loose' }, 'entry-1');
    expect(result.ok).toBe(true);
    expect(summarizeMaintenance([result.entry])).toMatchObject({ total: 1, repairNeeded: 1 });
    expect(safeGroundwaterStatement()).toContain('does not calculate');
  });

  it('validates component, outcome and date fields', () => {
    expect(createMaintenanceEntry({ buildingId: 'Home', componentId: 'unknown', checkedAt: 'bad', outcome: 'bad' }).ok).toBe(false);
  });

  it('labels reminder dates deterministically', () => {
    expect(maintenanceReminderState({ reminderDate: '2026-12-27' }, '2026-12-28')).toBe('overdue');
    expect(maintenanceReminderState({ reminderDate: '2026-12-28' }, '2026-12-28')).toBe('due-today');
    expect(maintenanceReminderState({ reminderDate: '2027-01-01' }, '2026-12-28')).toBe('upcoming');
  });
});
