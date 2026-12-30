import { describe, expect, it } from 'vitest';
import journey, {
  AUTHORITIES_6925,
  CHECKLIST_GROUPS_6925,
  FRESHNESS_STATUSES_6925,
  buildPreparationSummary_6925,
  validateWorkflowValues_6925,
} from './issue-6925-street-lighting-failure-sla-monitor.js';

const now = Date.parse('2026-12-29T12:00:00+05:30');

describe('Issue #6925 street-lighting-failure-sla-monitor', () => {
  it('exports unique issue metadata, geography, versions, and official https links', () => {
    expect(journey.issue).toBe(6925);
    expect(journey.id).toBe('street-lighting-failure-sla-monitor-6925');
    expect(journey.tasks.length).toBeGreaterThanOrEqual(5);
    expect(journey.resources.length).toBeGreaterThanOrEqual(4);
    journey.resources.forEach((resource) => {
      expect(resource.url).toMatch(/^https:\/\//);
      expect(resource.version).toBeTruthy();
      expect(resource.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
    expect(typeof journey.tool).toBe('function');
  });

  it('covers central, state, district, and local-body authorities and freshness statuses', () => {
    const levels = new Set(AUTHORITIES_6925.map((a) => a.level));
    expect(levels.has('Central guidance')).toBe(true);
    expect(levels.has('State / regulated utility')).toBe(true);
    expect(levels.has('District / local')).toBe(true);
    expect(levels.has('Local body')).toBe(true);
    expect(CHECKLIST_GROUPS_6925.length).toBeGreaterThanOrEqual(3);
    expect(FRESHNESS_STATUSES_6925).toEqual(['Checked', 'Outdated', 'Incomplete', 'Conflicting', 'Unavailable']);
  });

  it('validates required workflow fields accurately', () => {
    expect(validateWorkflowValues_6925({})).toEqual(['Authority area']);
    expect(validateWorkflowValues_6925({ area: '__proto__' })).toEqual(['Authority area']);
    expect(validateWorkflowValues_6925({ area: 'mumbai' })).toEqual([]);
  });

  it('generates a structured, privacy-safe preparation summary with source citations and disclaimer', () => {
    const firstGroup = CHECKLIST_GROUPS_6925[0];
    const summary = buildPreparationSummary_6925(
      { area: 'mumbai', ownership: 'unsure', secretEmail: 'person@example.org' },
      { [firstGroup.heading + ':0']: true },
      now,
    );

    expect(summary).toContain('Issue: #6925');
    expect(summary).toContain('AUTHORITY & ESCALATION PATHWAY');
    expect(summary).toContain('Local body · Brihanmumbai Municipal Corporation');
    expect(summary).toContain('Ownership status: Unconfirmed');
    expect(summary).toContain('[x] ' + firstGroup.items[0]);
    expect(summary).toContain('https://www.mcgm.gov.in/');
    expect(summary).toContain('DOCUMENT CHECKLIST');
    expect(summary).toContain('DISCLAIMER');
    expect(summary).toContain('not a government service');
    expect(summary).not.toContain('person@example.org');
  });

  it('withholds outdated source URLs in preparation summaries', () => {
    const staleNow = Date.parse('2027-06-01T00:00:00Z');
    const summary = buildPreparationSummary_6925({ area: 'delhi' }, {}, staleNow);
    expect(summary).toContain('Outdated (link and target withheld)');
    expect(summary).not.toContain('https://power.delhi.gov.in/');
  });
});
