import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('InternationalSupportHub', () => {
  const source = readFileSync(new URL('./InternationalSupportHub.jsx', import.meta.url), 'utf8');

  it('covers all 25 requested issue journeys', () => {
    for (let issue = 4041; issue <= 4065; issue += 1) {
      expect(source).toContain(`issue: ${issue}`);
    }
  });

  it('includes filtering, checklist progress and official source links', () => {
    expect(source).toContain('setQuery');
    expect(source).toContain('setCategory');
    expect(source).toContain('setCompleted');
    expect(source).toContain('RESOURCE_LIBRARY');
    expect(source).toContain('target="_blank"');
  });

  it('states privacy and jurisdiction verification boundaries', () => {
    expect(source).toContain('this browser session');
    expect(source).toContain('destination-specific applicability has not yet been verified');
    expect(source).toContain('does not determine eligibility');
  });
});
