import { describe, expect, it } from 'vitest';
import guide from './community-hall-booking-rules-fees.js';

describe('Community Hall Booking Rules and Fee Information', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('community-hall-booking-rules-fees');
    expect(guide.title).toBe('Community Hall Booking Rules and Fee Information');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
