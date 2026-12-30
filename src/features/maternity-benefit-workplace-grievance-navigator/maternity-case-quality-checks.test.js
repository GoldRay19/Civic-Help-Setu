import { describe, expect, it } from 'vitest';
import { QUALITY_CHECKS, buildQualitySummary, sanitisePublicReference, scoreQualityChecks } from './maternity-case-quality-checks.js';
describe('maternity benefit quality checks', () => {
  it('includes source, jurisdiction, privacy and accessibility dimensions', () => {
    expect(QUALITY_CHECKS.length).toBe(12);
    expect(QUALITY_CHECKS.some((item) => item.id === 'privacy')).toBe(true);
  });
  it('scores only explicitly completed checks', () => {
    expect(scoreQualityChecks({ privacy: true, jurisdiction: true }).completed).toBe(2);
  });
  it('summarises outstanding checks', () => {
    expect(buildQualitySummary({}).toLowerCase()).toContain('outstanding');
  });
  it('sanitises public references', () => {
    expect(sanitisePublicReference('<script>Ref')).not.toContain('<script>');
  });
});
