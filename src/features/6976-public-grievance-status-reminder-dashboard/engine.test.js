import { describe, expect, it } from 'vitest';
import { EMPTY_CASE, validateCase, reminderState, buildDashboardExport } from './engine.js';

describe('grievance status dashboard helpers', () => {
  it('requires a label, authority and jurisdiction', () => {
    expect(validateCase(EMPTY_CASE).valid).toBe(false);
  });
  it('rejects a non-HTTPS portal', () => {
    expect(validateCase({ ...EMPTY_CASE, label: 'Road issue', authority: 'ULB', jurisdiction: 'District', portal: 'http://example.gov' }).valid).toBe(false);
  });
  it('marks due reminders and closed records correctly', () => {
    expect(reminderState({ status: 'Under review', nextReminder: '2024-01-01' }, '2024-01-01')).toBe('Follow-up today');
    expect(reminderState({ status: 'Closed', nextReminder: '2024-01-01' }, '2024-01-01')).toBe('No follow-up expected');
  });
  it('labels exports as manual records rather than live results', () => {
    expect(buildDashboardExport([])).toContain('not a live government status result');
  });
});
