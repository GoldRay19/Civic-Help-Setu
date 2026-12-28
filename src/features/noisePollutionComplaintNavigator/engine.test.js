import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildRedactedExportJson,
  buildRedactedSummaryText,
  classifyTimeWindow,
  evaluateSourceStatus,
  filterSources,
  getAdaptiveChecklist,
  getFollowUpMilestones,
  resolveNoisePathway,
  summarizeSourceHealth,
} from './engine.js';

describe('source freshness and catalog validation', () => {
  it('evaluates all catalog sources and flags >180 day records as outdated', () => {
    const dpcc = OFFICIAL_SOURCES.find((s) => s.id === 'src-dpcc-outdated');
    const evaluated = evaluateSourceStatus(dpcc, '2026-12-29');
    expect(evaluated.effectiveState).toBe('outdated');
    expect(evaluated.badgeLabel).toBe('OUTDATED');
    expect(evaluated.isFresh).toBe(false);
  });

  it('flags future-dated verification timestamps as conflicting', () => {
    const sample = {
      id: 'test-future',
      title: 'Future source',
      authority: 'Test Authority',
      sourceUrl: 'https://cpcb.nic.in/',
      lastVerifiedAt: '2027-02-01',
      geography: 'India',
      ruleVersion: 'v1',
      tier: 'central',
      freshnessState: 'verified',
      dataKind: 'official_reference',
    };
    expect(evaluateSourceStatus(sample, '2026-12-29').effectiveState).toBe('conflicting');
  });

  it('flags non-official URLs as unavailable', () => {
    const sample = {
      id: 'test-unofficial',
      title: 'Unofficial blog',
      authority: 'Blog',
      sourceUrl: 'https://example.com/noise',
      lastVerifiedAt: '2026-12-28',
      geography: 'India',
      ruleVersion: 'v1',
      tier: 'central',
      freshnessState: 'verified',
      dataKind: 'official_reference',
    };
    expect(evaluateSourceStatus(sample, '2026-12-29').effectiveState).toBe('unavailable');
  });

  it('summarizes source health and filters by status, tier, and query', () => {
    const summary = summarizeSourceHealth('2026-12-29');
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.outdated).toBeGreaterThanOrEqual(1);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.incomplete).toBeGreaterThanOrEqual(1);
    expect(filterSources({ statusFilter: 'conflicting', referenceDate: '2026-12-29' }).length).toBeGreaterThanOrEqual(1);
    expect(filterSources({ query: 'Goa', tierFilter: 'state', referenceDate: '2026-12-29' }).length).toBeGreaterThanOrEqual(1);
    expect(filterSources({ query: 'nonexistent-xyz-term', referenceDate: '2026-12-29' })).toHaveLength(0);
  });
});

describe('classifyTimeWindow boundary and rule branching', () => {
  it('handles day/night boundaries accurately (06:00, 21:59, 22:00, 23:59, 00:00)', () => {
    expect(classifyTimeWindow({ startTime: '06:00' }).classification).toBe('day');
    expect(classifyTimeWindow({ startTime: '21:59' }).classification).toBe('day');
    expect(classifyTimeWindow({ startTime: '22:00' }).classification).toBe('night');
    expect(classifyTimeWindow({ startTime: '23:59' }).classification).toBe('night');
    expect(classifyTimeWindow({ startTime: '00:00' }).classification).toBe('night');
  });

  it('detects mixed day-night windows, midnight rollover, and Rule 5(3) band without assuming exemption', () => {
    const mixed = classifyTimeWindow({ startTime: '21:30', endTime: '23:00' });
    expect(mixed.ok).toBe(true);
    expect(mixed.classification).toBe('mixed_day_night');
    expect(mixed.touchesNight).toBe(true);
    expect(mixed.touchesFestivalBand).toBe(true);
    expect(mixed.notes.join(' ')).toContain('never assume a date is exempt');

    const overnight = classifyTimeWindow({ startTime: '22:30', endTime: '01:00' });
    expect(overnight.ok).toBe(true);
    expect(overnight.spansMidnight).toBe(true);
    expect(overnight.classification).toBe('night');
  });

  it('handles 24:00 end time cleanly and rejects invalid inputs', () => {
    expect(classifyTimeWindow({ startTime: '22:00', endTime: '24:00' }).ok).toBe(true);
    expect(classifyTimeWindow({ startTime: '25:00' }).ok).toBe(false);
    expect(classifyTimeWindow({ startTime: '22:00', endTime: '22:00' }).ok).toBe(false);
    expect(classifyTimeWindow({ eventDate: '2026-02-30', startTime: '22:00' }).ok).toBe(false);
    expect(classifyTimeWindow({ startTime: '' }).ok).toBe(false);
  });

  it('adds night construction warnings for residential and silence zones', () => {
    const res = classifyTimeWindow({
      startTime: '23:00',
      pathwayId: 'construction_work',
      zoneId: 'residential',
    });
    expect(res.notes.join(' ')).toContain('construction equipment at night in residential');

    const unconfirmedSilence = classifyTimeWindow({
      startTime: '23:00',
      pathwayId: 'construction_work',
      zoneId: 'silence_zone',
      silenceNotified: 'unknown',
    });
    expect(unconfirmedSilence.notes.join(' ')).toContain('2017 Amendment');
  });
});

describe('resolveNoisePathway jurisdiction variations and branching', () => {
  it('routes loudspeaker permission checks, recurring noise, and immediate disturbances differently', () => {
    const perm = resolveNoisePathway({ stateId: 'GA', pathwayId: 'permission_check' });
    expect(perm.recommendedChannel).toContain('SDM');

    const recurring = resolveNoisePathway({ stateId: 'TN', pathwayId: 'recurring_commercial_industrial' });
    expect(recurring.recommendedChannel).toContain('TNPCB');

    const immediate = resolveNoisePathway({ stateId: 'KA', pathwayId: 'loudspeaker_pa' });
    expect(immediate.recommendedChannel).toContain('112');
  });

  it('caps public-place loudspeaker limit at 75 dB(A) even in industrial day zone', () => {
    const plan = resolveNoisePathway({ stateId: 'IN', zoneId: 'industrial', startTime: '12:00' });
    expect(plan.limits.dayDbA).toBe(75);
    expect(plan.limits.publicPlaceLimitDbA).toBe(75);
    expect(plan.limits.privatePlaceLimitDbA).toBe(80);
  });

  it('surfaces outdated, conflicting, incomplete, and silence-zone cautions honestly', () => {
    expect(resolveNoisePathway({ stateId: 'DL' }).jurisdictionHealth).toBe('outdated');
    expect(resolveNoisePathway({ stateId: 'UP' }).jurisdictionHealth).toBe('conflicting');
    expect(resolveNoisePathway({ stateId: 'OTHER' }).jurisdictionHealth).toBe('incomplete');

    const unknownState = resolveNoisePathway({ stateId: 'ZZ_UNKNOWN' });
    expect(unknownState.jurisdiction.id).toBe('OTHER');

    const unnotifiedSilence = resolveNoisePathway({ zoneId: 'silence_zone', silenceNotified: 'no' });
    expect(unnotifiedSilence.cautions.join(' ')).toContain('NOT formally State-notified');
  });

  it('adapts checklists and generates non-binding follow-up milestones', () => {
    const constr = getAdaptiveChecklist({ pathwayId: 'construction_work', zoneId: 'residential', isNight: true });
    expect(constr.some((i) => i.id === 'chk-construction-consent' && i.priority === 'high')).toBe(true);

    const badDate = getFollowUpMilestones('2026-13-01');
    expect(badDate.ok).toBe(false);

    const good = getFollowUpMilestones('2026-12-29');
    expect(good.ok).toBe(true);
    expect(good.binding).toBe(false);
    expect(good.milestones).toHaveLength(4);
    expect(good.milestones[1].targetDate).toBe('2027-01-01');
  });

  it('exports redacted summary and JSON without personal identifiers', () => {
    const plan = resolveNoisePathway({ stateId: 'MH' });
    const note = 'Call 9876543210 or email test@example.org about FIR-12345';
    const txt = buildRedactedSummaryText(plan, ['chk-date-time'], note);
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('test@example.org');
    expect(txt).not.toContain('FIR-12345');

    const jsonStr = buildRedactedExportJson(
      { stateId: 'MH', tierId: 'state', pathwayId: 'loudspeaker_pa', zoneId: 'residential', silenceNotified: 'unknown', personalNote: note, audioBlob: 'secret-binary' },
      plan,
    );
    const parsed = JSON.parse(jsonStr);
    expect(parsed.liveStatusIntegrated).toBe(false);
    expect(parsed.personalNote).not.toContain('9876543210');
    expect(parsed.audioBlob).toBeUndefined();
  });
});

describe('buildCorrectionReportDraft', () => {
  it('blocks invalid inputs and sensitive data without echoing sensitive text', () => {
    const invalid = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'X',
      officialUrl: 'https://example.com/bad',
      summary: 'too short',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.fieldErrors.geography).toBeTruthy();
    expect(invalid.fieldErrors.officialUrl).toBeTruthy();
    expect(invalid.fieldErrors.summary).toBeTruthy();

    const sensitive = buildCorrectionReportDraft({
      issueType: 'authority_change',
      geography: 'Maharashtra',
      officialUrl: 'https://www.mpcb.gov.in/',
      summary: 'Contact officer john@example.com or 9876543210 regarding updated portal page.',
    });
    expect(sensitive.ok).toBe(false);
    expect(sensitive.blockedSensitive).toBe(true);
    expect(sensitive.errors.join(' ')).not.toContain('9876543210');
  });

  it('creates an unsent local draft for clean official corrections', () => {
    const ok = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Goa',
      officialUrl: 'https://dip.goa.gov.in/',
      summary: 'A newer State notification for special-day loudspeaker dates was published on the portal.',
    });
    expect(ok.ok).toBe(true);
    expect(ok.draft.submitted).toBe(false);
    expect(ok.draft.officialUrl).toBe('https://dip.goa.gov.in/');
  });
});
