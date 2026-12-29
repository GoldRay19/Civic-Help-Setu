import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildExportJson,
  buildExportText,
  buildTrackerSummary,
  evaluateSourceStatus,
  filterSources,
  resolveLegalAidRoute,
} from './engine.js';

describe('publicLegalAidTracker engine', () => {
  it('auto-flags verified sources older than 180 days as [OUTDATED]', () => {
    const delhiSource = OFFICIAL_SOURCES.find((s) => s.id === 'src_delhi_mirror');
    const evaluated = evaluateSourceStatus(delhiSource, '2026-12-28');
    expect(evaluated.effectiveState).toBe('outdated');
    expect(evaluated.badge).toBe('[OUTDATED]');
    expect(evaluated.staleAutoFlagged).toBe(true);
    expect(evaluated.ageDays).toBeGreaterThan(180);
  });

  it('preserves verified, conflicting, incomplete, unavailable, and illustrative_demo metadata', () => {
    const conflict = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_lsams_nic'),
      '2026-12-28'
    );
    const incomplete = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_tamil_nadu_slsa'),
      '2026-12-28'
    );
    const unavailable = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_uttar_pradesh_gap'),
      '2026-12-28'
    );
    const demo = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_demo_edge_case'),
      '2026-12-28'
    );

    expect(conflict.badge).toBe('[CONFLICT]');
    expect(incomplete.badge).toBe('[INCOMPLETE]');
    expect(unavailable.badge).toBe('[UNAVAILABLE]');
    expect(demo.dataKindLabel).toContain('Illustrative demo');
  });

  it('routes central, state, district, and local variations accurately', () => {
    const mh = resolveLegalAidRoute({
      jurisdictionId: 'maharashtra',
      tierId: 'district',
      eligibilityId: 'income_limit',
      matterId: 'criminal_bail_ladcs',
    });
    expect(mh.dataWarnings.some((w) => w.state === 'conflicting')).toBe(true);
    expect(mh.guidanceNotes.some((n) => n.includes('LADCS'))).toBe(true);

    const up = resolveLegalAidRoute({
      jurisdictionId: 'uttar_pradesh_other',
      tierId: 'local',
      eligibilityId: 'unsure',
      matterId: 'pre_litigation',
    });
    expect(up.dataWarnings.some((w) => w.state === 'unavailable')).toBe(true);

    const hc = resolveLegalAidRoute({
      jurisdictionId: 'karnataka',
      tierId: 'local',
      eligibilityId: 'woman_child',
      matterId: 'high_court_supreme_court',
    });
    expect(hc.primaryAuthority).toContain('High Court Legal Services Committee');

    const sc = resolveLegalAidRoute({
      jurisdictionId: 'national_central',
      tierId: 'central',
      eligibilityId: 'sc_st',
      matterId: 'high_court_supreme_court',
    });
    expect(sc.primaryAuthority).toContain('Supreme Court Legal Services Committee');
  });

  it('branches cleanly for urgent hearings and already-assigned counsel', () => {
    const urgent = resolveLegalAidRoute({
      jurisdictionId: 'national_central',
      tierId: 'district',
      eligibilityId: 'in_custody',
      matterId: 'prison_custody',
      urgentHearing: true,
    });
    expect(urgent.recommendedAction).toContain('not an emergency dispatch');
    expect(urgent.guidanceNotes.some((n) => n.includes('112'))).toBe(true);

    const assigned = resolveLegalAidRoute({
      jurisdictionId: 'kerala',
      tierId: 'district',
      eligibilityId: 'disability',
      matterId: 'civil_family',
      alreadyAssigned: true,
    });
    expect(assigned.recommendedAction).toContain('Assignment Tracker');
    expect(assigned.guidanceNotes.some((n) => n.includes('eCourts'))).toBe(true);
  });

  it('tailors document checklist by Section 12 category and matter type', () => {
    const incomeDocs = buildDocumentChecklist({
      eligibilityId: 'income_limit',
      matterId: 'civil_family',
    });
    expect(incomeDocs.some((d) => d.id === 'doc_income_proof')).toBe(true);
    expect(incomeDocs.some((d) => d.id === 'doc_sc_st_cert')).toBe(false);

    const scDocs = buildDocumentChecklist({
      eligibilityId: 'sc_st',
      matterId: 'high_court_supreme_court',
    });
    expect(scDocs.some((d) => d.id === 'doc_sc_st_cert')).toBe(true);
    expect(scDocs.some((d) => d.id === 'doc_lower_court_bundle')).toBe(true);
  });

  it('summarizes assignment tracker progress without fabricating SLAs', () => {
    const summary = buildTrackerSummary({
      checkedMilestoneIds: ['submitted', 'screening'],
      submissionDate: '2026-12-18',
      referenceDate: '2026-12-28',
    });
    expect(summary.completedCount).toBe(2);
    expect(summary.progressPercent).toBe(33);
    expect(summary.nextMilestone?.id).toBe('assigned');
    expect(summary.daysSinceSubmission).toBe(10);
    expect(summary.slaDisclaimer).toContain('does not assume or enforce a guaranteed SLA');
  });

  it('filters sources and returns empty array for unmatched combinations', () => {
    const central = filterSources({ tier: 'central', freshness: 'all' });
    expect(central.length).toBeGreaterThan(0);
    expect(central.every((s) => s.tier === 'central')).toBe(true);

    const none = filterSources({ tier: 'central', freshness: 'unavailable' });
    expect(none).toEqual([]);
  });

  it('redacts sensitive details in JSON and TXT exports and strips disallowed upload keys', () => {
    const jsonRaw = buildExportJson({
      jurisdictionId: 'maharashtra',
      tierId: 'district',
      eligibilityId: 'income_limit',
      matterId: 'civil_family',
      notes: 'Call 9876543210 about Aadhaar 1234 5678 9012 and LSAMS: 998877',
      followUpNote: 'advocate: John Doe',
      file: { name: 'secret.pdf' },
    });
    expect(jsonRaw).not.toContain('9876543210');
    expect(jsonRaw).not.toContain('1234 5678 9012');
    expect(jsonRaw).not.toContain('998877');
    expect(jsonRaw).not.toContain('John Doe');
    const parsed = JSON.parse(jsonRaw);
    expect(parsed.uploadedFilesAccepted).toBe(false);
    expect(parsed.transmittedToServer).toBe(false);
    expect(parsed.redactedFields.length).toBeGreaterThan(0);

    const txt = buildExportText({
      jurisdictionId: 'maharashtra',
      notes: 'Email test@example.com with OTP 123456',
    });
    expect(txt).not.toContain('test@example.com');
    expect(txt).not.toContain('123456');
    expect(txt).toContain('[REDACTED_EMAIL]');
    expect(txt).toContain('[REDACTED_OTP]');
  });

  it('validates local correction drafts and rejects sensitive values without echoing them', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      sourceUrl: 'http://evil.example.com',
      summary: 'Aadhaar 1234 5678 9012 needs update on portal link',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.join(' ')).toContain('HTTPS .gov.in or .nic.in');
    expect(bad.errors.join(' ')).toContain('aadhaar');
    expect(bad.errors.join(' ')).not.toContain('1234 5678 9012');

    const good = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra DLSA',
      sourceUrl: 'https://legalservices.maharashtra.gov.in/',
      summary: 'Please re-verify the district mirror contact page link for updates.',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.sentToServer).toBe(false);
  });
});
