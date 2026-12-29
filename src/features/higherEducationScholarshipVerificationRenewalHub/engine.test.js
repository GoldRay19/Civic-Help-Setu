import { describe, it, expect } from 'vitest';
import {
  applyAdminOverrides,
  buildAuditSummary,
  buildFollowUpDraft,
  buildNavigationPlan,
  createQueuedGapReport,
  evaluateSourceFreshness,
  exportAuditCsv,
  exportPlanJson,
} from './engine.js';
import {
  OFFICIAL_SOURCES,
  WORKFLOW_TRACKS,
  SCHEMES,
} from './catalog.js';

const REF_DATE = '2026-12-29';

describe('evaluateSourceFreshness', () => {
  it('marks a recent HTTPS official source as verified and trustworthy', () => {
    const nsp = OFFICIAL_SOURCES.find((s) => s.id === 'src-nsp');
    const result = evaluateSourceFreshness(nsp, REF_DATE);
    expect(result.effectiveStatus).toBe('verified');
    expect(result.isTrustworthy).toBe(true);
    expect(result.isHttps).toBe(true);
    expect(result.ageDays).toBe(9);
  });

  it('flags a verified source older than 180 days as stale', () => {
    const staleRes = evaluateSourceFreshness(
      {
        id: 'test-stale',
        url: 'https://scholarships.gov.in/',
        lastVerifiedDate: '2026-01-01',
        dataStatus: 'verified',
      },
      REF_DATE,
    );
    expect(staleRes.effectiveStatus).toBe('stale');
    expect(staleRes.isTrustworthy).toBe(false);
    expect(staleRes.warnings.some((w) => w.includes('exceeds 180-day'))).toBe(true);
  });

  it('flags expired notices when expiresOn is earlier than referenceDate', () => {
    const expRes = evaluateSourceFreshness(
      {
        id: 'test-exp',
        url: 'https://scholarships.gov.in/public/',
        lastVerifiedDate: '2026-12-01',
        expiresOn: '2026-12-15',
        dataStatus: 'verified',
      },
      REF_DATE,
    );
    expect(expRes.effectiveStatus).toBe('expired');
    expect(expRes.isTrustworthy).toBe(false);
  });

  it('preserves missing, conflicting, and unavailable statuses transparently', () => {
    const missing = evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-missing-state'), REF_DATE);
    const conflict = evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-conflict-name'), REF_DATE);
    const unavailable = evaluateSourceFreshness(OFFICIAL_SOURCES.find((s) => s.id === 'src-edge-live-unavailable'), REF_DATE);
    expect(missing.effectiveStatus).toBe('missing');
    expect(conflict.effectiveStatus).toBe('conflicting');
    expect(unavailable.effectiveStatus).toBe('unavailable');
    expect(unavailable.isTrustworthy).toBe(false);
  });

  it('downgrades non-HTTPS URLs marked verified to missing', () => {
    const insecure = evaluateSourceFreshness(
      {
        id: 'test-http',
        url: 'http://example.gov.in/',
        lastVerifiedDate: '2026-12-20',
        dataStatus: 'verified',
      },
      REF_DATE,
    );
    expect(insecure.effectiveStatus).toBe('missing');
    expect(insecure.isHttps).toBe(false);
  });
});

describe('buildNavigationPlan', () => {
  it('supports every workflow track and every scheme branch cleanly', () => {
    for (const track of WORKFLOW_TRACKS) {
      for (const scheme of SCHEMES) {
        const res = buildNavigationPlan(
          {
            track: track.id,
            schemeId: scheme.id,
            jurisdiction: 'NATIONAL',
            applicationType: 'renewal',
            courseMode: 'regular',
            instituteType: 'government',
            attendanceBand: 'meets_or_above',
            pendingDays: '',
            statusDate: '',
          },
          OFFICIAL_SOURCES,
          REF_DATE,
        );
        expect(res.valid).toBe(true);
        expect(res.plan.track.id).toBe(track.id);
        expect(res.plan.scheme.id).toBe(scheme.id);
        expect(res.plan.checklist.length).toBeGreaterThan(0);
        expect(res.plan.escalation.length).toBe(5);
      }
    }
  });

  it('surfaces state-specific stale warning for UP and missing URL warning for OTHER fallback', () => {
    const up = buildNavigationPlan({
      track: 'institute_verification',
      schemeId: 'state_portal_general',
      jurisdiction: 'UP',
      applicationType: 'fresh',
      courseMode: 'regular',
      instituteType: 'government',
      attendanceBand: 'meets_or_above',
    });
    expect(up.valid).toBe(true);
    expect(up.plan.transparencyAlerts.some((a) => a.status === 'stale')).toBe(true);

    const other = buildNavigationPlan({
      track: 'institute_verification',
      schemeId: 'unknown_scheme',
      jurisdiction: 'OTHER',
      applicationType: 'unsure',
      courseMode: 'unsure',
      instituteType: 'unsure',
      attendanceBand: 'unsure',
    });
    expect(other.valid).toBe(true);
    expect(other.plan.transparencyAlerts.some((a) => a.status === 'missing')).toBe(true);
  });

  it('adds conditional checklist items for lateral entry and medical/borderline attendance', () => {
    const res = buildNavigationPlan({
      track: 'attendance_conditions',
      schemeId: 'aicte_pragati_saksham_swanath',
      jurisdiction: 'MH',
      applicationType: 'renewal',
      courseMode: 'lateral_entry',
      instituteType: 'private_recognized',
      attendanceBand: 'medical_leave',
      pendingDays: 35,
    });
    expect(res.valid).toBe(true);
    expect(res.plan.checklist.some((i) => i.id === 'cond-extra-att')).toBe(true);
    expect(res.plan.checklist.some((i) => i.id === 'cond-extra-mode')).toBe(true);
    expect(res.plan.followUpSteps.some((s) => s.includes('35 days pending'))).toBe(true);
  });

  it('rejects invalid routing inputs with clear field errors', () => {
    const res = buildNavigationPlan({
      track: 'invalid_track',
      schemeId: 'bad_scheme',
      jurisdiction: 'ZZ',
      pendingDays: -5,
      statusDate: '2026-02-30',
    });
    expect(res.valid).toBe(false);
    expect(res.errors.track).toBeTruthy();
    expect(res.errors.schemeId).toBeTruthy();
    expect(res.errors.jurisdiction).toBeTruthy();
    expect(res.errors.pendingDays).toBeTruthy();
    expect(res.errors.statusDate).toBeTruthy();
  });
});

describe('drafting, overrides, queue, and exports', () => {
  it('redacts sensitive data in generated follow-up drafts', () => {
    const { plan } = buildNavigationPlan({
      track: 'bank_validation',
      schemeId: 'nsp_central_sector',
      jurisdiction: 'KA',
      applicationType: 'fresh',
      courseMode: 'regular',
      instituteType: 'government',
      attendanceBand: 'meets_or_above',
    });
    const draft = buildFollowUpDraft(
      plan,
      { 'bv-exact-error': true },
      'Account 123456789012 IFSC SBIN0001234 email test@example.org OTP 445566',
    );
    expect(draft).not.toContain('123456789012');
    expect(draft).not.toContain('SBIN0001234');
    expect(draft).not.toContain('test@example.org');
    expect(draft).not.toContain('445566');
    expect(draft).toContain('independent informational platform');
  });

  it('applies valid local admin overrides and ignores invalid ones', () => {
    const overridden = applyAdminOverrides(OFFICIAL_SOURCES, {
      'src-up-stale': {
        dataStatus: 'verified',
        url: 'https://scholarship.up.gov.in/',
        lastVerifiedDate: '2026-12-28',
        expiresOn: '',
        notes: 'Re-verified locally.',
      },
      'src-nsp': {
        dataStatus: 'verified',
        url: 'http://insecure.example.com/',
        lastVerifiedDate: '2026-12-28',
      },
    });
    const up = overridden.find((s) => s.id === 'src-up-stale');
    const nsp = overridden.find((s) => s.id === 'src-nsp');
    expect(up.hasLocalOverride).toBe(true);
    expect(up.dataStatus).toBe('verified');
    expect(nsp.hasLocalOverride).toBe(false);
    expect(nsp.url).toBe('https://scholarships.gov.in/');

    const summary = buildAuditSummary(overridden, REF_DATE);
    expect(summary.counts.withLocalOverride).toBe(1);
  });

  it('exports formula-safe CSV and structured JSON plan', () => {
    const csv = exportAuditCsv([
      {
        id: 'src-formula',
        title: '=CMD|calc!A0',
        authority: '+Admin',
        jurisdictionLevel: 'state',
        jurisdictionLabel: '@MH',
        safeUrl: 'https://mahadbt.maharashtra.gov.in/',
        effectiveStatus: 'verified',
        lastVerifiedDate: '2026-12-01',
        expiresOn: '',
        hasLocalOverride: false,
        dataKind: 'official_reference',
        notes: '-danger note',
      },
    ]);
    expect(csv).toContain(`"'=CMD|calc!A0"`);
    expect(csv).toContain(`"'+Admin"`);
    expect(csv).toContain(`"'@MH"`);
    expect(csv).toContain(`"'-danger note"`);

    const { plan } = buildNavigationPlan({
      track: 'institute_verification',
      schemeId: 'nsp_central_sector',
      jurisdiction: 'NATIONAL',
    });
    const json = JSON.parse(exportPlanJson(plan, {}));
    expect(json.issueNumber).toBe(7302);
    expect(json.track).toBe('institute_verification');
  });

  it('queues validated gap reports and rejects incomplete ones', () => {
    const bad = createQueuedGapReport({ category: 'outdated_link', summary: 'short' });
    expect(bad.valid).toBe(false);

    const good = createQueuedGapReport({
      category: 'missing_state_rule',
      sourceId: 'src-edge-missing-state',
      jurisdiction: 'TN',
      summary: 'Need current academic-year scholarship department circular URL.',
      suggestedUrl: 'https://scholarships.gov.in/',
    });
    expect(good.valid).toBe(true);
    expect(good.item.status).toBe('pending_review');
  });
});
