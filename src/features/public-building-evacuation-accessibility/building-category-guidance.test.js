import { describe, expect, it } from 'vitest';
import {
  BUILDING_CATEGORIES,
  categoryDisclosureChecklist,
  categoryRequestTopics,
  findBuildingCategory,
  getBuildingCategory,
} from './building-category-guidance.js';

describe('public building category guidance', () => {
  it('covers a broad set of public facility categories', () => {
    expect(BUILDING_CATEGORIES.length).toBeGreaterThanOrEqual(18);
  });

  it('provides public information and a responsible route for every category', () => {
    for (const category of BUILDING_CATEGORIES) {
      expect(category.publicInfo.length).toBeGreaterThanOrEqual(2);
      expect(category.route.length).toBeGreaterThan(10);
      expect(category.caution.length).toBeGreaterThan(10);
    }
  });

  it('does not suggest publishing sensitive operational details', () => {
    for (const category of BUILDING_CATEGORIES) {
      expect(category.caution.toLowerCase()).toMatch(/do not|different tenants/);
    }
  });

  it('finds categories by facility name and identifier', () => {
    expect(findBuildingCategory('hospital').some((item) => item.id === 'hospital')).toBe(true);
    expect(findBuildingCategory('railway-station').some((item) => item.id === 'railway-station')).toBe(true);
    expect(findBuildingCategory('museum').some((item) => item.id === 'museum')).toBe(true);
  });

  it('returns all categories for an empty query', () => {
    expect(findBuildingCategory('')).toHaveLength(BUILDING_CATEGORIES.length);
  });

  it('returns no unrelated result for an unknown facility', () => {
    expect(findBuildingCategory('underwater moon base')).toEqual([]);
  });

  it('returns null for an unknown category identifier', () => {
    expect(getBuildingCategory('not-a-real-building')).toBeNull();
  });

  it('builds a disclosure checklist with a separate caution item', () => {
    const category = getBuildingCategory('hospital');
    const checklist = categoryDisclosureChecklist(category);
    expect(checklist.some((item) => item.safe === false)).toBe(true);
    expect(checklist.some((item) => item.id === 'authority')).toBe(true);
  });

  it('does not create a checklist for an unknown category', () => {
    expect(categoryDisclosureChecklist(null)).toEqual([]);
  });

  it('turns public information topics into neutral questions', () => {
    const topics = categoryRequestTopics(getBuildingCategory('school'));
    expect(topics.length).toBeGreaterThanOrEqual(2);
    expect(topics.every((item) => item.question.startsWith('Please provide'))).toBe(true);
  });

  it('does not create request topics for a missing category', () => {
    expect(categoryRequestTopics(null)).toEqual([]);
  });

  it('includes public visitor instructions for transit facilities', () => {
    const station = getBuildingCategory('railway-station');
    expect(station.publicInfo.join(' ').toLowerCase()).toContain('passenger');
    expect(station.caution.toLowerCase()).toContain('track');
  });

  it('includes accessibility information for health facilities', () => {
    const hospital = getBuildingCategory('hospital');
    expect(hospital.publicInfo.join(' ').toLowerCase()).toContain('accessible');
  });

  it('separates multi-tenant building responsibilities', () => {
    const building = getBuildingCategory('multi-use');
    expect(building.caution.toLowerCase()).toContain('different tenants');
  });
});
