import { describe, expect, it } from 'vitest';
import guide from './government-hostel-admission-renewal.js';

describe('Government Hostel Admission and Renewal Checklist', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('government-hostel-admission-renewal');
    expect(guide.title).toBe('Government Hostel Admission and Renewal Checklist');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
