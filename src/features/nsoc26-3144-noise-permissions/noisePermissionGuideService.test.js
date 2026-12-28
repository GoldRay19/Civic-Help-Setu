import { describe, expect, it } from 'vitest';
import {
  checkPermissionWindow,
  createNoiseObservation,
  createPermissionRecord,
  findPermissionSourceConflicts,
  getAudioPrivacyNotice,
  isTimeWithinWindow,
  parseTimeToMinutes,
  validatePermissionRecord,
} from './noisePermissionGuideService';

const source = {
  authority: 'District Administration',
  url: 'https://example.gov.in/noise/notice',
  effectiveFrom: '2026-01-01',
  checkedAt: '2026-12-20',
};

const permission = {
  jurisdiction: 'Example District',
  sourceCategory: 'loudspeaker-pa',
  permissionType: 'general-rule',
  startTime: '22:00',
  endTime: '06:00',
  conditions: 'Use only as permitted by the authority.',
  source,
};

describe('noise permission time-window rules', () => {
  it('parses valid 24-hour times and rejects invalid values', () => {
    expect(parseTimeToMinutes('00:00')).toBe(0);
    expect(parseTimeToMinutes('23:59')).toBe(1439);
    expect(parseTimeToMinutes('24:00')).toBeNull();
    expect(parseTimeToMinutes('9:30')).toBeNull();
  });

  it('handles overnight windows and midnight boundaries', () => {
    expect(isTimeWithinWindow('23:30', '22:00', '06:00')).toBe(true);
    expect(isTimeWithinWindow('00:00', '22:00', '06:00')).toBe(true);
    expect(isTimeWithinWindow('05:59', '22:00', '06:00')).toBe(true);
    expect(isTimeWithinWindow('06:00', '22:00', '06:00')).toBe(false);
    expect(isTimeWithinWindow('21:59', '22:00', '06:00')).toBe(false);
    expect(isTimeWithinWindow('08:00', '08:00', '08:00')).toBeNull();
  });

  it('keeps permission data unknown when the source or time window is missing', () => {
    expect(validatePermissionRecord({ ...permission, source: null }).length).toBeGreaterThan(0);
    const record = createPermissionRecord({ ...permission, startTime: '', endTime: '' }, 'record-unknown').record;
    expect(checkPermissionWindow(record, '23:00').status).toBe('unknown-window');
  });

  it('evaluates an entered overnight window using source freshness', () => {
    const record = createPermissionRecord(permission, 'record-1').record;
    expect(checkPermissionWindow(record, '00:15').withinWindow).toBe(true);
    expect(checkPermissionWindow(record, '07:15').withinWindow).toBe(false);
  });

  it('detects conflicting overlapping source records for the same jurisdiction and category', () => {
    const first = createPermissionRecord(permission, 'first').record;
    const second = createPermissionRecord({ ...permission, startTime: '23:00', endTime: '05:00' }, 'second').record;
    expect(findPermissionSourceConflicts([first, second])).toHaveLength(1);
  });

  it('rejects personal details and audio capture from community observations', () => {
    const valid = createNoiseObservation({
      date: '2026-12-28',
      time: '22:30',
      jurisdiction: 'Ward 4 public locality',
      sourceCategory: 'loudspeaker-pa',
      details: 'Loudspeaker observed from public road.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.observation.audioCaptured).toBe(false);
    expect(createNoiseObservation({
      date: '2026-12-28',
      time: '22:30',
      jurisdiction: 'Ward 4',
      sourceCategory: 'loudspeaker-pa',
      details: 'Recording audio file includes bystander conversation.',
    }).ok).toBe(false);
    expect(getAudioPrivacyNotice()).toContain('not a calibrated sound-level meter');
  });
});
