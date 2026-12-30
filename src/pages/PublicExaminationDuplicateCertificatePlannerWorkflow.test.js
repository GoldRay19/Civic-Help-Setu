import { describe, expect, it } from 'vitest';
import { buildFollowUpEntry, canEscalate, createComplaintTimeline, filterChecklist, getCompletionPercent, redactSensitiveText, summarizeChecklist, validateMedicineEntry } from './serviceWorkflow';
const items = [{ id: '1', title: 'Medicine name', detail: 'Read prescription' }, { id: '2', title: 'Visit date', detail: 'Record facility visit' }];
describe('medicine complaint workflow', () => {
 it('filters by title and detail', () => { expect(filterChecklist(items, 'medicine')).toHaveLength(1); expect(filterChecklist(items, 'facility')[0].id).toBe('2'); });
 it('keeps all rows for an empty query', () => expect(filterChecklist(items, '')).toHaveLength(2));
 it('bounds completion percentages', () => { expect(getCompletionPercent(1, 4)).toBe(25); expect(getCompletionPercent(8, 4)).toBe(100); expect(getCompletionPercent(1, 0)).toBe(0); });
 it('creates an ordered follow-up timeline', () => { const timeline = createComplaintTimeline(); expect(timeline[0].stage).toBe('Preparation'); expect(timeline.length).toBeGreaterThan(4); });
 it('validates medicine name, strength and visit date', () => { expect(validateMedicineEntry({ medicine: 'Drug', strength: '10mg', visitDate: '2026-12-30' }).valid).toBe(true); expect(validateMedicineEntry({}).errors).toHaveLength(3); });
 it('redacts long numeric identifiers in free text', () => expect(redactSensitiveText('Call 9876543210')).toContain('[redacted]'));
 it('builds a trimmed follow-up record', () => { const entry = buildFollowUpEntry({ stage: 'Under review', reference: ' REF-2 ', notes: 'please call 9876543210', date: '2026-12-30' }); expect(entry.reference).toBe('REF-2'); expect(entry.notes).not.toContain('9876543210'); });
 it('requires an acknowledgement before escalation', () => { expect(canEscalate('Under review', 'ACK-1')).toBe(true); expect(canEscalate('Preparation', '')).toBe(false); });
 it('summarizes completed and remaining checklist items', () => expect(summarizeChecklist(items, ['1'])).toEqual({ total: 2, completed: 1, remaining: 1 }));
});
