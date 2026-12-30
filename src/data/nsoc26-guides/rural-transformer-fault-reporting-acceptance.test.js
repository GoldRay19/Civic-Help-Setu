import { describe, expect, it } from 'vitest';
import guide from './issue-7886-rural-transformer-fault-reporting.js';

const searchable = [guide.summary, guide.focus, guide.jurisdictionNote, ...guide.steps.map(x => x.detail), ...guide.checklist.map(x => x.detail), ...guide.scenarios.map(x => x.response)].join(' ').toLowerCase();

describe('Rural transformer fault reporting acceptance matrix', () => {
  const checks = [
    ['jurisdiction', /state|district|department|authority|division|utility|market|block/],
    ['official source', /official|government|department|portal|directory|source/],
    ['acknowledgement', /acknowledgement|acknowledgment|reference|receipt/],
    ['uncertainty', /confirm|verify|unknown|unconfirmed|not assume/],
    ['privacy', /private|personal|identifier|account|sensitive/],
    ['safety or evidence', /safe|evidence|record|observe|report/],
    ['escalation', /escalat|grievance|follow-up|follow up|emergency/],
  ];
  it.each(checks)('covers %s', (_label, pattern) => expect(searchable).toMatch(pattern));
  it('does not claim that the workspace submits a request', () => {
    expect(searchable).toMatch(/does not submit|not submit|preparation aid|preparation note|does not.*submit/);
  });
  it('does not promise eligibility, approval, repair, or resolution', () => {
    expect(searchable).toMatch(/not.*eligibility|not.*approval|not.*proof|cannot guarantee|do not.*promise|does not.*determine/);
  });
  it('does not invent a direct contact number', () => expect(JSON.stringify(guide)).not.toMatch(/\b\d{10}\b/));
  it('has a non-empty next action for every workflow step', () => {
    expect(guide.workflow.nextSteps.every((step) => typeof step === 'string' && step.trim().length > 20)).toBe(true);
  });
  it('has unique workflow field names', () => {
    const names = guide.workflow.fields.map((field) => field.name);
    expect(names.length).toBe(new Set(names).size);
  });
  it('has unique step titles and scenario titles', () => {
    expect(new Set(guide.steps.map((step) => step.title)).size).toBe(guide.steps.length);
    expect(new Set(guide.scenarios.map((scenario) => scenario.title)).size).toBe(guide.scenarios.length);
  });
  it('has no empty strings in source hints', () => expect(guide.sourceHints.every((source) => source.trim().length > 15)).toBe(true));
  it('keeps optional fields explicitly optional', () => {
    guide.workflow.fields.filter((field) => field.required === false).forEach((field) => expect(field.label).toBeTruthy());
  });
  it('provides at least four distinct follow-up actions', () => expect(new Set(guide.workflow.nextSteps).size).toBeGreaterThanOrEqual(4));
  it('includes a safe response for each scenario', () => {
    guide.scenarios.forEach((scenario) => expect(scenario.response.length).toBeGreaterThan(30));
  });
  it('avoids credentials and authentication secrets in its copy', () => {
    expect(searchable).not.toMatch(/ask.*(password|otp|pin|one-time password)/);
    expect(searchable).not.toMatch(/share.*(password|otp|pin)/);
  });
  it('provides enough context to be useful without an external data feed', () => {
    expect(searchable.split(/\s+/).length).toBeGreaterThan(180);
  });
});
