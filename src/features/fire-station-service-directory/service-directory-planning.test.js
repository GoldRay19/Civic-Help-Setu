import { describe, expect, it } from 'vitest';
import {
  SERVICE_DIRECTORY_QUALITY_CHECKS,
  buildDirectoryCorrectionRequest,
  buildDirectoryReviewSummary,
  createDirectoryRecord,
  directoryRecordWarnings,
  scoreDirectoryQuality,
} from './service-directory-planning.js';

describe('fire service directory quality planning', () => {
  it('defines practical checks for source quality and privacy', () => {
    expect(SERVICE_DIRECTORY_QUALITY_CHECKS.length).toBeGreaterThanOrEqual(10);
    expect(SERVICE_DIRECTORY_QUALITY_CHECKS.some((item) => item.id === 'privacy')).toBe(true);
  });

  it('scores only explicitly completed checks', () => {
    const score = scoreDirectoryQuality({ 'authority-name': true, 'source-link': true });
    expect(score.completed).toBe(2);
    expect(score.total).toBe(SERVICE_DIRECTORY_QUALITY_CHECKS.length);
  });

  it('summarises outstanding quality checks', () => {
    const summary = buildDirectoryReviewSummary({});
    expect(summary).toContain('Outstanding checks');
    expect(summary).toContain('does not verify the station');
  });

  it('creates a record with unknown operational fields set to null', () => {
    const record = createDirectoryRecord({ stationName:'Station A', authority:'District fire service', publicAddress:'Main Road' });
    expect(record.responseTime).toBeNull();
    expect(record.liveAvailability).toBeNull();
    expect(record.staffing).toBeNull();
    expect(record.verifiedByAuthority).toBe(false);
  });

  it('flags missing source and authority confirmation', () => {
    const warnings = directoryRecordWarnings(createDirectoryRecord({ stationName:'Station A' }));
    expect(warnings.some((item) => item.includes('HTTPS source'))).toBe(true);
    expect(warnings.some((item) => item.includes('Authority confirmation'))).toBe(true);
  });

  it('creates a neutral correction request without unsupported claims', () => {
    const request = buildDirectoryCorrectionRequest({ stationName:'<script>Station', authority:'Fire service' }, 'Address appears outdated');
    expect(request).not.toContain('<script>');
    expect(request).toContain('not requesting staff rosters');
  });
});
