import { describe, expect, it } from 'vitest';
import { planListMessage, planMessage, planTranslationKeys } from './planMessages';

describe('domestic-worker plan translations', () => {
  it('keeps the four supported interface dictionaries in sync', () => {
    const keys = planTranslationKeys('en').sort();
    for (const language of ['hi', 'bn', 'ta']) {
      expect(planTranslationKeys(language).sort()).toEqual(keys);
      expect(planListMessage(language, 'checklistItems', 0, 'fallback')).not.toBe('fallback');
    }
  });

  it('falls back to English for an unavailable language or missing list item', () => {
    expect(planMessage('unknown', 'title')).toBe(planMessage('en', 'title'));
    expect(planListMessage('unknown', 'eventTypes', 0, 'fallback'))
      .toBe(planListMessage('en', 'eventTypes', 0, 'fallback'));
    expect(planListMessage('unknown', 'missing', 0, 'Readable fallback')).toBe('Readable fallback');
  });
});
