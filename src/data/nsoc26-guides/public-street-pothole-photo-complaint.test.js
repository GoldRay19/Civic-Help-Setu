import { describe, expect, it } from 'vitest';
import guide from './public-street-pothole-photo-complaint.js';

describe('Public Street Pothole Complaint with Photo Evidence Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('public-street-pothole-photo-complaint');
    expect(guide.title).toBe('Public Street Pothole Complaint with Photo Evidence Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
