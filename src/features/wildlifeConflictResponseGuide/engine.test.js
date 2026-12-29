import { describe, expect, it } from 'vitest';
import {
  INCIDENT_TYPES,
  JURISDICTIONS,
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
  ZONE_CONTEXTS,
} from './catalog.js';
import {
  buildEscalationPlan,
  buildEvidenceChecklist,
  computeSourceHealthSummary,
  daysBetweenIso,
  evaluateSourceFreshness,
  formatRedactedExportText,
  resolveJurisdictionRouting,
  resolveResponseTriage,
} from './engine.js';
import { validateOfficialSource } from './schema.js';

describe('catalog official sources', () => {
  it('every bundled official source passes strict official-domain & ISO date validation', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThanOrEqual(20);
    for (const source of OFFICIAL_SOURCES) {
      const check = validateOfficialSource(source);
      expect(check.valid, `${source.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('every jurisdiction references existing official source IDs', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const j of JURISDICTIONS) {
      expect(ids.has(j.primarySourceId), `${j.id} primarySourceId`).toBe(true);
      expect(ids.has(j.rtiSourceId), `${j.id} rtiSourceId`).toBe(true);
      expect(ids.has(j.legalAidSourceId), `${j.id} legalAidSourceId`).toBe(true);
      expect(ids.has(j.grievanceSourceId), `${j.id} grievanceSourceId`).toBe(true);
    }
  });
});

describe('evaluateSourceFreshness', () => {
  it('marks verified sources older than 90 days as stale', () => {
    const aged = {
      id: 'src-old',
      title: 'Old',
      authority: 'Dept',
      jurisdiction: 'All India',
      url: 'https://moef.gov.in/',
      lastVerifiedAt: '2026-08-01',
      status: 'verified',
    };
    expect(daysBetweenIso('2026-08-01', '2026-12-29')).toBeGreaterThan(90);
    const result = evaluateSourceFreshness(aged, '2026-12-29');
    expect(result.effectiveStatus).toBe('stale');
    expect(result.isExpired).toBe(true);
  });

  it('handles missing or null sources gracefully without crashing', () => {
    const res = evaluateSourceFreshness(null, REFERENCE_DATE);
    expect(res.effectiveStatus).toBe('missing');
    expect(res.safeUrl).toBe('');
  });

  it('downgrades unsafe URLs on verified records to unavailable', () => {
    const unsafe = {
      id: 'src-bad',
      url: 'javascript:alert(1)',
      lastVerifiedAt: REFERENCE_DATE,
      status: 'verified',
    };
    const res = evaluateSourceFreshness(unsafe, REFERENCE_DATE);
    expect(res.effectiveStatus).toBe('unavailable');
    expect(res.safeUrl).toBe('');
  });

  it('computes balanced source health totals across all quality states', () => {
    const summary = computeSourceHealthSummary(OFFICIAL_SOURCES, REFERENCE_DATE);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(
      summary.verified +
        summary.stale +
        summary.incomplete +
        summary.conflicting +
        summary.unavailable +
        summary.missing
    ).toBe(summary.total);
    expect(summary.stale).toBeGreaterThan(0);
    expect(summary.unavailable).toBeGreaterThan(0);
    expect(summary.conflicting).toBeGreaterThan(0);
    expect(summary.incomplete).toBeGreaterThan(0);
  });
});

describe('resolveResponseTriage branching', () => {
  it('prioritizes emergency responders for human injury even if post-incident urgency was passed', () => {
    const triage = resolveResponseTriage({
      urgencyId: 'post_incident_damage',
      incidentType: 'human_injury',
    });
    expect(triage.isEmergency).toBe(true);
    expect(triage.showPaperworkLaterBanner).toBe(true);
    expect(triage.primaryResponders).toContain('ERSS 112');
  });

  it('surfaces conflict warning for crop damage (PMFBY overlap) and human fatality', () => {
    const crop = resolveResponseTriage({ incidentType: 'crop_damage', urgencyId: 'post_incident_damage' });
    const fatal = resolveResponseTriage({ incidentType: 'human_fatality', urgencyId: 'immediate_danger' });
    expect(crop.hasConflictWarning).toBe(true);
    expect(crop.conflictDetail).toMatch(/PMFBY/i);
    expect(fatal.hasConflictWarning).toBe(true);
  });

  it('supports every incident type without returning empty guidance', () => {
    for (const incident of INCIDENT_TYPES) {
      const triage = resolveResponseTriage({
        incidentType: incident.id,
        urgencyId: incident.defaultUrgency,
      });
      expect(triage.urgency.guidance.length).toBeGreaterThan(0);
      expect(triage.primaryResponders.length).toBeGreaterThan(5);
    }
  });
});

describe('resolveJurisdictionRouting variations', () => {
  it('returns stale status for Telangana and unavailable for Odisha', () => {
    const tg = resolveJurisdictionRouting({ jurisdictionId: 'telangana', incidentType: 'property_damage', referenceDate: REFERENCE_DATE });
    const od = resolveJurisdictionRouting({ jurisdictionId: 'odisha', incidentType: 'property_damage', referenceDate: REFERENCE_DATE });
    expect(tg.overallStatus).toBe('stale');
    expect(od.overallStatus).toBe('unavailable');
    expect(od.cautions.some((c) => /unavailable/i.test(c))).toBe(true);
  });

  it('returns conflicting status for Rajasthan and missing for unlisted state fallback', () => {
    const rj = resolveJurisdictionRouting({ jurisdictionId: 'rajasthan', incidentType: 'property_damage', referenceDate: REFERENCE_DATE });
    const other = resolveJurisdictionRouting({ jurisdictionId: 'other_unlisted', incidentType: 'property_damage', referenceDate: REFERENCE_DATE });
    expect(rj.overallStatus).toBe('conflicting');
    expect(other.overallStatus).toBe('missing');
    expect(other.cautions.some((c) => /do not borrow/i.test(c))).toBe(true);
    expect(other.feeDetails.status).toBe('missing');
    expect(other.deadlineDetails.status).toBe('missing');
  });

  it('falls back safely to unlisted profile for unknown jurisdiction IDs', () => {
    const unknown = resolveJurisdictionRouting({ jurisdictionId: 'nonexistent-state', incidentType: 'property_damage' });
    expect(unknown.jurisdiction.id).toBe('other_unlisted');
    expect(unknown.overallStatus).toBe('missing');
  });

  it('adds high-risk boundary caution for buffer_esz, inside_pa, and uncertain_boundary', () => {
    for (const zoneId of ['buffer_esz', 'inside_pa', 'uncertain_boundary']) {
      const res = resolveJurisdictionRouting({
        jurisdictionId: 'maharashtra',
        zoneContext: zoneId,
        incidentType: 'livestock_loss',
      });
      expect(res.cautions.some((c) => /owning forest division/i.test(c))).toBe(true);
    }
  });
});

describe('buildEvidenceChecklist, buildEscalationPlan & export', () => {
  it('tailors checklist by incident and zone context', () => {
    const livestock = buildEvidenceChecklist({ incidentType: 'livestock_loss', zoneContext: 'revenue_private' });
    const cropBuffer = buildEvidenceChecklist({ incidentType: 'crop_damage', zoneContext: 'buffer_esz' });
    expect(livestock.some((i) => i.id === 'ev-vet-cert')).toBe(true);
    expect(livestock.some((i) => i.id === 'ev-boundary-confirm')).toBe(false);
    expect(cropBuffer.some((i) => i.id === 'ev-land-crop-proof')).toBe(true);
    expect(cropBuffer.some((i) => i.id === 'ev-boundary-confirm')).toBe(true);
    expect(ZONE_CONTEXTS.length).toBe(5);
  });

  it('uses state-specific RTI and legal aid channels in escalation plan', () => {
    const mh = buildEscalationPlan({ jurisdictionId: 'maharashtra' });
    const rj = buildEscalationPlan({ jurisdictionId: 'rajasthan' });
    expect(mh.find((s) => s.channelType === 'rti')?.source?.id).toBe('src-mh-rti');
    expect(mh.find((s) => s.channelType === 'legal_aid')?.source?.id).toBe('src-mh-nalsa');
    expect(rj.find((s) => s.channelType === 'grievance')?.source?.id).toBe('src-rajasthan-sampark');
  });

  it('redacts sensitive data in plain-text export preview', () => {
    const routing = resolveJurisdictionRouting({ jurisdictionId: 'maharashtra', incidentType: 'crop_damage' });
    const text = formatRedactedExportText({
      note: {
        incidentDate: '2026-12-20',
        summary: 'Call 9876543210 Aadhaar 1234 5678 9012 GPS 19.0760, 72.8777',
        nextStep: 'IFSC SBIN0001234 UPI user@upi',
      },
      routing,
      checkedLabels: ['Dated written intimation'],
    });
    expect(text).toContain('local_draft_unverified');
    expect(text).not.toContain('9876543210');
    expect(text).not.toContain('1234 5678 9012');
    expect(text).not.toContain('19.0760, 72.8777');
    expect(text).not.toContain('SBIN0001234');
    expect(text).not.toContain('user@upi');
  });
});
