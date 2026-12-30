import { describe, expect, it } from 'vitest';
import { DOMAIN_WORKFLOW, assessDomainInput, buildDomainSummary, routeForIssue } from './domain-workflow.js';

describe('RailwayStationFacilityDefectNavigator domain workflow', () => {
  it('defines a feature-specific route for every concern category', () => {
    expect(DOMAIN_WORKFLOW.issueTypes.length).toBeGreaterThanOrEqual(5);
    DOMAIN_WORKFLOW.issueTypes.forEach((item) => {
      expect(routeForIssue(item.value).office).toBeTruthy();
      expect(routeForIssue(item.value).nextStep).toBeTruthy();
    });
  });
  it('flags missing locality and concern before a note is considered ready', () => {
    const result = assessDomainInput({});
    expect(result.ready).toBe(false);
    expect(result.missing.length).toBe(2);
    expect(result.status).toBe('More information needed');
  });
  it('selects the matching authority route for a concern', () => {
    const selected = DOMAIN_WORKFLOW.issueTypes[DOMAIN_WORKFLOW.issueTypes.length - 1];
    const result = assessDomainInput({ locality: 'District centre', issueType: selected.value, notes: 'Public observation' });
    expect(result.ready).toBe(true);
    expect(result.route.office).toBe(selected.office);
  });
  it('keeps safety guidance visible even when the form is complete', () => {
    const result = assessDomainInput({ locality: 'Local area', issueType: DOMAIN_WORKFLOW.issueTypes[0].value, notes: 'Observation' });
    expect(result.warnings.length).toBeGreaterThanOrEqual(2);
  });
  it('builds a neutral note and removes angle-bracket markup', () => {
    const note = buildDomainSummary({ locality: '<script>Place', issueType: DOMAIN_WORKFLOW.issueTypes[0].value, notes: 'Please confirm the current process.' });
    expect(note).not.toContain('<script>');
    expect(note).toContain('not an official complaint');
  });
});
