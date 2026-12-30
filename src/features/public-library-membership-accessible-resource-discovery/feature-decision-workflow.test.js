import { describe, expect, it } from 'vitest';
import { DECISION_WORKFLOW, assessWorkflowCase, buildWorkflowNote, selectWorkflowRoute } from './feature-decision-workflow.js';

describe('PublicLibraryAccessibleResourcePortal decision workflow', () => {
  it('provides feature-specific routing for the main concern categories', () => {
    expect(DECISION_WORKFLOW.issueTypes.length).toBeGreaterThanOrEqual(5);
    DECISION_WORKFLOW.issueTypes.forEach((item) => expect(selectWorkflowRoute(item.value).office).toBeTruthy());
  });
  it('flags missing context before a case is ready for review', () => {
    const result = assessWorkflowCase({});
    expect(result.ready).toBe(false);
    expect(result.missing.length).toBe(3);
  });
  it('maps a selected concern to the matching first contact', () => {
    const selected = DECISION_WORKFLOW.issueTypes[1];
    const result = assessWorkflowCase({ locality: 'District area', issueType: selected.value, notes: 'Factual observation' });
    expect(result.ready).toBe(true);
    expect(result.route.office).toBe(selected.office);
  });
  it('sanitises generated notes and preserves the non-official boundary', () => {
    const note = buildWorkflowNote({ locality: '<script>Place', issueType: DECISION_WORKFLOW.issueTypes[0].value, notes: 'Please clarify' });
    expect(note).not.toContain('<script>');
    expect(note).toContain('not an official complaint');
  });
});
