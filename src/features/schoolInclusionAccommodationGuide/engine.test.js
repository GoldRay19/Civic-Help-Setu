import { describe, expect, it } from 'vitest';
import {
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildPrivacySafeDraft,
  buildRoutingPlan,
  daysSinceDate,
  evaluateSourceFreshness,
  exportFollowUpsCsv,
  exportSourceAuditCsv,
  formatCorrectionIssueDraft,
  mergeSourcesWithOverrides,
  summarizeFreshness,
} from './engine.js';
import { validateSourceRecord } from './schema.js';

describe('catalog integrity', () => {
  it('validates every official and illustrative source record in catalog.js', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      const result = validateSourceRecord(src);
      expect(result.errors, `source ${src.id}`).toEqual([]);
      expect(result.valid).toBe(true);
    });
  });

  it('includes transparent non-verified edge cases for stale, missing, conflicting, expired, and unavailable', () => {
    const statuses = new Set(
      OFFICIAL_SOURCES.map((s) => evaluateSourceFreshness(s, GUIDE_META.referenceDate).effectiveStatus),
    );
    expect(statuses.has('verified')).toBe(true);
    expect(statuses.has('stale')).toBe(true);
    expect(statuses.has('missing')).toBe(true);
    expect(statuses.has('conflicting')).toBe(true);
    expect(statuses.has('expired')).toBe(true);
    expect(statuses.has('unavailable')).toBe(true);
  });
});

describe('date math & freshness evaluation', () => {
  it('computes calendar day difference accurately and rejects invalid dates', () => {
    expect(daysSinceDate('2026-12-20', '2026-12-29')).toBe(9);
    expect(daysSinceDate('2026-02-30', '2026-12-29')).toBeNull();
  });

  it('flags verified official source older than 180 days as stale', () => {
    const oldSrc = {
      ...OFFICIAL_SOURCES[0],
      lastVerifiedDate: '2026-03-10',
      dataStatus: 'verified',
    };
    const res = evaluateSourceFreshness(oldSrc, '2026-12-29');
    expect(res.effectiveStatus).toBe('stale');
    expect(res.isActionable).toBe(false);
    expect(res.daysOld).toBeGreaterThan(180);
  });

  it('flags expired-by-date records even if status says verified', () => {
    const expiredSrc = {
      ...OFFICIAL_SOURCES[0],
      expiresOn: '2026-05-31',
      dataStatus: 'verified',
    };
    const res = evaluateSourceFreshness(expiredSrc, '2026-12-29');
    expect(res.effectiveStatus).toBe('expired');
    expect(res.isActionable).toBe(false);
  });

  it('flags official reference missing HTTPS link', () => {
    const noUrl = { ...OFFICIAL_SOURCES[0], url: '' };
    expect(evaluateSourceFreshness(noUrl, '2026-12-29').effectiveStatus).toBe('missing');
  });

  it('merges local admin overrides without mutating baseline catalog', () => {
    const merged = mergeSourcesWithOverrides(OFFICIAL_SOURCES, {
      'src-state-up-stale': {
        dataStatus: 'verified',
        lastVerifiedDate: '2026-12-29',
        verificationNote: 'Re-verified locally in test',
        updatedAt: '2026-12-29T10:00:00',
      },
    });
    const upMerged = merged.find((s) => s.id === 'src-state-up-stale');
    const upBase = OFFICIAL_SOURCES.find((s) => s.id === 'src-state-up-stale');
    expect(upMerged.dataStatus).toBe('verified');
    expect(upMerged.hasLocalAdminOverride).toBe(true);
    expect(upBase.dataStatus).toBe('stale');
  });
});

describe('jurisdiction-aware routing engine', () => {
  it('returns validation errors on invalid routing input', () => {
    const res = buildRoutingPlan({ stateCode: '', schoolSystem: 'bad' });
    expect(res.ok).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('separates statutory policy from local implementation for Maharashtra CBSE secondary exam request', () => {
    const res = buildRoutingPlan({
      stateCode: 'MH',
      schoolSystem: 'cbse',
      supportDomain: 'classroom_exam',
      studentStage: 'secondary',
      urgency: 'upcoming_assessment',
    });
    expect(res.ok).toBe(true);
    expect(res.state.name).toBe('Maharashtra');
    expect(res.statutoryPolicySummary).toContain('RPwD Act 2016');
    expect(res.localImplementationSummary).toContain('Zilla Parishad');
    expect(res.warnings.some((w) => w.includes('LOC'))).toBe(true);
    expect(res.relevantSources.some((s) => s.id === 'src-cbse-cwsn')).toBe(true);
  });

  it('warns transparently on CISCE missing circular, UP stale record, and OTHER fallback', () => {
    const cisce = buildRoutingPlan({
      stateCode: 'UP',
      schoolSystem: 'cisce',
      supportDomain: 'classroom_exam',
      studentStage: 'primary',
      urgency: 'routine_planning',
    });
    expect(cisce.warnings.some((w) => w.includes('STALE') || w.includes('>180 days'))).toBe(true);
    expect(cisce.warnings.some((w) => w.includes('CISCE'))).toBe(true);

    const other = buildRoutingPlan({
      stateCode: 'OTHER',
      schoolSystem: 'private_recognized',
      supportDomain: 'admission_access',
      studentStage: 'primary',
      urgency: 'admission_denial_or_exclusion',
    });
    expect(other.isUrgent).toBe(true);
    expect(other.warnings.some((w) => w.includes('not yet verified'))).toBe(true);
    expect(other.warnings.some((w) => w.includes('Section 16'))).toBe(true);
  });

  it('triggers safety notice for safety_or_harassment_risk', () => {
    const res = buildRoutingPlan({
      stateCode: 'KA',
      schoolSystem: 'state_govt_aided',
      supportDomain: 'escalation_grievance',
      studentStage: 'upper_primary',
      urgency: 'safety_or_harassment_risk',
    });
    expect(res.isSafetyRisk).toBe(true);
    expect(res.warnings.some((w) => w.includes('SAFETY NOTICE'))).toBe(true);
  });
});

describe('drafts, freshness summary, and formula-safe CSV exports', () => {
  it('redacts sensitive student info from generated request draft', () => {
    const draft = buildPrivacySafeDraft({
      stateCode: 'DL',
      schoolSystem: 'cbse',
      supportDomain: 'accessible_materials',
      studentStage: 'primary',
      urgency: 'material_delay',
      requestedAdjustments: 'Student Name: Aarav Sharma, UDID: DL1234567890123456, phone 9876543210, diagnosis: dyslexia',
      preferredFormat: 'DAISY audio',
    });
    expect(draft).not.toContain('Aarav Sharma');
    expect(draft).not.toContain('DL1234567890123456');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('dyslexia');
    expect(draft).toContain('NOT SENT BY CIVIC HELP SETU');
  });

  it('neutralizes CSV formula injection payloads and redacts PII', () => {
    const csv = exportFollowUpsCsv([
      {
        date: '2026-12-29',
        stage: 'preparing',
        officeContacted: '=HYPERLINK("http://evil")',
        summary: '+cmd|calc!A0 phone 9876543210',
      },
    ]);
    expect(csv).toContain(`"'=HYPERLINK`);
    expect(csv).toContain(`"'+cmd`);
    expect(csv).not.toContain('9876543210');
  });

  it('exports source audit CSV and computes accurate freshness metrics', () => {
    const metrics = summarizeFreshness(OFFICIAL_SOURCES, GUIDE_META.referenceDate);
    expect(metrics.total).toBe(OFFICIAL_SOURCES.length);
    expect(metrics.verified).toBeGreaterThan(0);
    expect(metrics.stale).toBeGreaterThanOrEqual(1);
    const csv = exportSourceAuditCsv(OFFICIAL_SOURCES, GUIDE_META.referenceDate);
    expect(csv).toContain('src-rpwd-act-2016');
    expect(csv).toContain('Effective Status');
  });

  it('sanitizes correction GitHub issue draft and blocks unsafe URLs', () => {
    const text = formatCorrectionIssueDraft({
      issueType: 'broken_or_moved_link',
      sourceId: 'src-cisce',
      jurisdiction: 'CISCE',
      officialUrl: 'javascript:alert(1)',
      description: 'Portal moved; contact test@example.com',
      reportedDate: '2026-12-29',
    });
    expect(text).toContain('none provided');
    expect(text).not.toContain('javascript:');
    expect(text).not.toContain('test@example.com');
  });
});
