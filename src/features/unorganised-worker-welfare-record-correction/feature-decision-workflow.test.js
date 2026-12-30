import { describe, expect, it } from 'vitest';
import { DECISION_WORKFLOW, assessWorkflowCase, buildWorkflowNote, selectWorkflowRoute } from './feature-decision-workflow.js';

describe('UnorganisedWorkerRecordCorrectionGuide decision workflow', () => {
  it('defines multiple feature-specific concern routes', () => {
    expect(DECISION_WORKFLOW.issueTypes.length).toBeGreaterThanOrEqual(5);
    DECISION_WORKFLOW.issueTypes.forEach((item) => expect(selectWorkflowRoute(item.value).office).toBeTruthy());
  });
  it('identifies missing locality, concern and factual description', () => {
    const result = assessWorkflowCase({});
    expect(result.ready).toBe(false);
    expect(result.missing).toHaveLength(3);
  });
  it('returns the route associated with the selected concern', () => {
    const selected = DECISION_WORKFLOW.issueTypes[1];
    const result = assessWorkflowCase({ locality: 'District area', issueType: selected.value, notes: 'Observed issue' });
    expect(result.ready).toBe(true);
    expect(result.route.office).toBe(selected.office);
  });
  it('builds a neutral note without angle-bracket markup', () => {
    const note = buildWorkflowNote({ locality: '<script>Locality', issueType: DECISION_WORKFLOW.issueTypes[0].value, notes: 'Please clarify the current process.' });
    expect(note).not.toContain('<script>');
    expect(note).toContain('not an official complaint');
  });
});
