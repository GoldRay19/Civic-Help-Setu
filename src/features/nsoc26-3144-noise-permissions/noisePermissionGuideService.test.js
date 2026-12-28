import { describe, expect, it } from 'vitest';
import {
  checkPermissionWindow,
  createNoiseObservation,
  createPermissionRecord,
  findPermissionSourceConflicts,
  getAmbientNoiseStandard,
  getAudioPrivacyNotice,
  getNoiseAuthorityGuidance,
  getNoiseAuthorityRoleNotice,
  getNoisePermissionBoundaryNotice,
  getNoisePeriod,
  evaluateNightLoudspeakerUse,
  createStateNightExemptionRecord,
  validateStateNightExemption,
  NOISE_AMBIENT_STANDARDS,
  NOISE_RULES_SOURCES,
  NOISE_RULES_SUMMARY,
  NOISE_STATES_AND_UTS,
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

  it('uses the statutory day and night boundaries and ambient standards', () => {
    expect(getNoisePeriod('06:00').period).toBe('day');
    expect(getNoisePeriod('21:59').period).toBe('day');
    expect(getNoisePeriod('22:00').period).toBe('night');
    expect(getNoisePeriod('05:59').period).toBe('night');
    expect(getNoisePeriod('24:00').period).toBe('unknown');
    expect(getAmbientNoiseStandard('residential', 'day').limitDbA).toBe(55);
    expect(getAmbientNoiseStandard('residential', 'night').limitDbA).toBe(45);
    expect(getAmbientNoiseStandard('silence', 'night').limitDbA).toBe(40);
    expect(NOISE_AMBIENT_STANDARDS).toHaveLength(4);
  });

  it('links the consolidated Noise Rules and 2017 amendment from official sources', () => {
    expect(NOISE_RULES_SOURCES.some((item) => item.url.includes('indiacode.nic.in') && item.id === 'noise-rules-2000')).toBe(true);
    expect(NOISE_RULES_SOURCES.some((item) => item.id === 'noise-amendment-2017')).toBe(true);
    expect(NOISE_RULES_SUMMARY.festivalException).toContain('no more than 15 days');
    expect(NOISE_RULES_SUMMARY.silenceZone).toContain('unless the State Government notifies it');
  });

  it('distinguishes written loudspeaker permission from the limited night-time exception', () => {
    expect(evaluateNightLoudspeakerUse({ time: '18:00', date: '2026-12-28' }).status).toBe('daytime');
    expect(evaluateNightLoudspeakerUse({ time: '23:00', date: '2026-12-28' }).status).toBe('restricted-night-time');
    expect(evaluateNightLoudspeakerUse({ time: '23:00', date: '2026-12-28', exceptionType: 'closed-premises' }).status).toBe('exception-context');
    expect(evaluateNightLoudspeakerUse({ time: '23:00', date: '2026-12-28', exceptionType: 'public-emergency' }).status).toBe('exception-context');
  });

  it('validates official State festival exemptions with no more than 15 dates and a 22:00–24:00 window', () => {
    const exemption = {
      state: 'Uttar Pradesh',
      authority: 'State Government notification',
      eventDates: ['2026-12-30', '2026-12-31'],
      startTime: '22:00',
      endTime: '24:00',
      conditions: 'Written permission and sound limits apply.',
      source: {
        authority: 'State Government',
        url: 'https://up.gov.in/noise-exemption-order',
        effectiveFrom: '2026-12-01',
        effectiveTo: '2026-12-31',
        checkedAt: '2026-12-28',
      },
    };
    expect(validateStateNightExemption(exemption)).toEqual([]);
    expect(createStateNightExemptionRecord(exemption, 'exemption-1').ok).toBe(true);
    expect(validateStateNightExemption({ ...exemption, eventDates: Array.from({ length: 16 }, (_, index) => '2026-12-' + String(index + 1).padStart(2, '0')) }).join(' ')).toContain('between 1 and 15');
    expect(validateStateNightExemption({ ...exemption, endTime: '00:30' }).join(' ')).toContain('between 22:00 and midnight');
    expect(validateStateNightExemption({ ...exemption, eventDates: ['2026-02-31'] }).join(' ')).toContain('valid event dates');
  });

  it('applies an entered State exemption only on a specified date within the official window', () => {
    const exemption = createStateNightExemptionRecord({
      state: 'Uttar Pradesh',
      authority: 'State Government notification',
      eventDates: ['2026-12-31'],
      startTime: '22:00',
      endTime: '24:00',
      source: {
        authority: 'State Government',
        url: 'https://up.gov.in/noise-exemption-order',
        effectiveFrom: '2026-12-01',
        effectiveTo: '2026-12-31',
        checkedAt: '2026-12-28',
      },
    }, 'exemption-2').record;
    expect(evaluateNightLoudspeakerUse({ date: '2026-12-31', time: '23:30', stateExemption: exemption }).status).toBe('state-exemption-recorded');
    expect(evaluateNightLoudspeakerUse({ date: '2026-12-30', time: '23:30', stateExemption: exemption }).status).toBe('restricted-night-time');
    expect(evaluateNightLoudspeakerUse({ date: '2026-12-31', time: '00:30', stateExemption: exemption }).status).toBe('restricted-night-time');
  });

  it('routes enforcement authority and SPCB / PCC monitoring as separate roles', () => {
    expect(NOISE_STATES_AND_UTS).toHaveLength(36);
    expect(getNoiseAuthorityGuidance('Uttar Pradesh')).toContain('District Magistrate, Police Commissioner');
    expect(getNoiseAuthorityRoleNotice()).toContain('SPCB / PCC monitoring');
    expect(getNoisePermissionBoundaryNotice()).toContain('not automatic permission');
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
