import { describe, expect, it } from 'vitest';
import { calculateChecklistProgress, canResolveServiceRequest, createServiceActionPlan, filterServiceChecklist, getPendingChecklistItems, getServiceStageGuidance, isValidFollowUpDate, makeFollowUpSnapshot, sanitizePublicNotes, summarizeServiceProgress } from './SchoolInfrastructureComplaintTrackerWorkflow';
const items = [{ id: '1', title: 'Roof condition', detail: 'Photograph damage' }, { id: '2', title: 'Water access', detail: 'Check supply' }];
describe('school infrastructure tracker workflow', () => {
  it('searches title and detail text', () => { expect(filterServiceChecklist(items, 'roof')).toHaveLength(1); expect(filterServiceChecklist(items, 'supply')[0].id).toBe('2'); });
  it('returns all checklist entries for a blank search', () => expect(filterServiceChecklist(items, ' ')).toHaveLength(2));
  it('bounds progress percentages', () => { expect(calculateChecklistProgress(1, 4)).toBe(25); expect(calculateChecklistProgress(8, 4)).toBe(100); expect(calculateChecklistProgress(0, 0)).toBe(0); });
  it('provides safe fallback stage guidance', () => expect(getServiceStageGuidance('unknown')).toContain('responsible authority'));
  it('removes long numeric values from notes', () => expect(sanitizePublicNotes('Call 9876543210')).toContain('[private number removed]'));
  it('creates a follow-up snapshot with trimmed values', () => { const item = makeFollowUpSnapshot({ stage: 'Under review', reference: ' R-1 ', notes: ' update ', date: '2026-12-30' }); expect(item.reference).toBe('R-1'); expect(item.notes).toBe('update'); });
  it('identifies pending checklist rows', () => expect(getPendingChecklistItems(items, ['1'])).toHaveLength(1));
  it('validates dates and resolution state', () => { expect(isValidFollowUpDate('2026-12-30')).toBe(true); expect(isValidFollowUpDate('')).toBe(false); expect(canResolveServiceRequest('Closed', 2, 2)).toBe(true); });
  it('creates an ordered action plan', () => expect(createServiceActionPlan(items)[1].order).toBe(2));
  it('summarizes checklist totals', () => expect(summarizeServiceProgress(items, ['1'])).toEqual({ total: 2, completed: 1, pending: 1 }));
});
