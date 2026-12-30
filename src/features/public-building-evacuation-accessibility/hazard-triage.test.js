import { describe, expect, it } from 'vitest';
import {
  PUBLIC_AREA_HAZARDS,
  buildHazardReportChecklist,
  getPublicAreaHazard,
  searchPublicAreaHazards,
} from './hazard-triage.js';

describe('public area hazard triage', () => {
  it('covers common visitor-facing safety and accessibility barriers', () => {
    expect(PUBLIC_AREA_HAZARDS.length).toBeGreaterThanOrEqual(10);
  });

  it('provides a safe action, reporting route and boundary for every hazard', () => {
    for (const hazard of PUBLIC_AREA_HAZARDS) {
      expect(hazard.safeAction.length).toBeGreaterThan(15);
      expect(hazard.reportTo.length).toBeGreaterThan(10);
      expect(hazard.never.length).toBeGreaterThan(10);
    }
  });

  it('finds hazards by title and description', () => {
    expect(searchPublicAreaHazards('lift').some((item) => item.id === 'lift-outage')).toBe(true);
    expect(searchPublicAreaHazards('corridor').some((item) => item.id === 'corridor-obstruction')).toBe(true);
  });

  it('returns all hazard types for an empty search', () => {
    expect(searchPublicAreaHazards('')).toHaveLength(PUBLIC_AREA_HAZARDS.length);
  });

  it('returns null for an unknown hazard id', () => {
    expect(getPublicAreaHazard('unknown')).toBeNull();
  });

  it('builds a safe checklist with an explicit do-not action', () => {
    const checklist = buildHazardReportChecklist(getPublicAreaHazard('blocked-exit'));
    expect(checklist.length).toBeGreaterThanOrEqual(7);
    expect(checklist.at(-1)).toContain('Do not');
  });

  it('does not create checklist items for an unknown hazard', () => {
    expect(buildHazardReportChecklist(null)).toEqual([]);
  });
});
