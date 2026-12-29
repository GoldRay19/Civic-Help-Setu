import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  buildComplaintSummaryDraft,
  buildEvidenceChecklist,
  buildLinkedRulesFeesDeadlines,
  createSanitizedReportEntry,
  evaluateSourceFreshness,
  exportEntriesAsCsv,
  exportEntriesAsJson,
  exportEntriesAsText,
  filterOfficialSources,
  filterReportEntries,
  isFollowUpOverdue,
  resolveAuthorityWorkflow,
  summarizeSourceHealth,
} from './engine.js';

const REF_DATE = '2026-12-29';

describe('source freshness and health evaluation', () => {
  it('classifies verified, aging, stale, expired, conflicting, missing, unavailable, and future dates', () => {
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://moef.gov.in/', lastVerifiedDate: '2026-12-01', catalogStatus: 'verified' },
        REF_DATE,
      ).status,
    ).toBe('verified');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://vedas.sac.gov.in/', lastVerifiedDate: '2026-08-12', catalogStatus: 'aging' },
        REF_DATE,
      ).status,
    ).toBe('aging');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://indiawris.gov.in/', lastVerifiedDate: '2026-05-10', catalogStatus: 'stale' },
        REF_DATE,
      ).status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://epco.mp.gov.in/', lastVerifiedDate: '2025-11-12', catalogStatus: 'expired' },
        REF_DATE,
      ).status,
    ).toBe('expired');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://wildlife.odisha.gov.in/', lastVerifiedDate: '2026-08-02', catalogStatus: 'conflicting' },
        REF_DATE,
      ).status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: '', lastVerifiedDate: '', catalogStatus: 'missing' },
        REF_DATE,
      ).status,
    ).toBe('missing');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: '', lastVerifiedDate: '2026-12-29', catalogStatus: 'unavailable' },
        REF_DATE,
      ).status,
    ).toBe('unavailable');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://moef.gov.in/', lastVerifiedDate: '2027-02-01', catalogStatus: 'verified' },
        REF_DATE,
      ).status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://evil.example/wetland', lastVerifiedDate: '2026-12-01', catalogStatus: 'verified' },
        REF_DATE,
      ).status,
    ).toBe('missing');
  });

  it('summarizes health across catalog including caution count', () => {
    const summary = summarizeSourceHealth(OFFICIAL_SOURCES, REF_DATE);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.verified).toBeGreaterThan(0);
    expect(summary.stale).toBeGreaterThan(0);
    expect(summary.expired).toBeGreaterThan(0);
    expect(summary.conflicting).toBeGreaterThan(0);
    expect(summary.missing).toBeGreaterThan(0);
    expect(summary.unavailable).toBeGreaterThan(0);
    expect(summary.cautionCount).toBe(summary.total - summary.verified);
  });
});

describe('jurisdiction-aware routing and uncertainty preservation', () => {
  it('routes coastal wetlands with mangrove clearing to SCZMA/Forest and preserves overlaps', () => {
    const plan = resolveAuthorityWorkflow({
      stateCode: 'KL',
      waterbodyTypeId: 'coastal_estuarine',
      encroachmentTypeId: 'vegetation_mangrove_clearing',
      notificationStatus: 'brief_doc_draft',
      mapCertainty: 'partial_or_buffer_uncertain',
      referenceDate: REF_DATE,
    });
    expect(plan.primaryAuthority).toContain('SCZMA');
    expect(plan.overlappingAuthorities).toContain('Forest / Mangrove Division');
    expect(plan.uncertaintyFlags.some((f) => f.code === 'draft_notification')).toBe(true);
    expect(plan.uncertaintyFlags.some((f) => f.code === 'map_uncertainty')).toBe(true);
    expect(plan.liveStatusAvailable).toBe(false);
  });

  it('adds SPCB overlap for sewage/effluent discharge and emergency callout when active', () => {
    const plan = resolveAuthorityWorkflow({
      stateCode: 'TN',
      waterbodyTypeId: 'urban_lake_tank',
      encroachmentTypeId: 'sewage_effluent_discharge',
      notificationStatus: 'mapped_only_unnotified',
      mapCertainty: 'clear_overlap',
      urgencyLevel: 'active_emergency',
      referenceDate: REF_DATE,
    });
    expect(plan.overlappingAuthorities).toContain('State Pollution Control Board (SPCB) / CPCB');
    expect(plan.emergencyCallout).not.toBeNull();
    expect(plan.uncertaintyFlags.some((f) => f.code === 'mapped_not_notified')).toBe(true);
  });

  it('switches to verify_records_first for unknown state and conflicting records', () => {
    const plan = resolveAuthorityWorkflow({
      stateCode: 'ZZ',
      waterbodyTypeId: 'rural_pond_johad',
      encroachmentTypeId: 'unverified_boundary_dispute',
      notificationStatus: 'conflicting_records',
      mapCertainty: 'no_public_map_found',
      referenceDate: REF_DATE,
    });
    expect(plan.isStateFallback).toBe(true);
    expect(plan.routeMode).toBe('verify_records_first');
    expect(plan.uncertaintyFlags.some((f) => f.code === 'state_portal_unverified')).toBe(true);
    expect(plan.uncertaintyFlags.some((f) => f.code === 'conflicting_records')).toBe(true);
    expect(plan.checklist.some((i) => i.id === 'rti_record_request' && i.isPriority)).toBe(true);
  });

  it('links every rule/fee/deadline row to source metadata and preserves missing/unavailable states', () => {
    const rows = buildLinkedRulesFeesDeadlines(REF_DATE);
    expect(rows.length).toBeGreaterThanOrEqual(5);
    rows.forEach((row) => {
      expect(row.sourceId).toBeTruthy();
      expect(row.jurisdiction).toBeTruthy();
    });
    expect(rows.some((r) => r.effectiveStatus === 'missing')).toBe(true);
    expect(rows.some((r) => r.effectiveStatus === 'unavailable')).toBe(true);
  });

  it('prioritizes evidence checklist based on waterbody and uncertainty', () => {
    const list = buildEvidenceChecklist({
      waterbodyTypeId: 'notified_wetland',
      encroachmentTypeId: 'land_filling_debris',
      notificationStatus: 'unknown_uncertain',
      mapCertainty: 'map_outdated_or_scale_mismatch',
    });
    const priorityIds = list.filter((i) => i.isPriority).map((i) => i.id);
    expect(priorityIds).toContain('notification_brief_doc');
    expect(priorityIds).toContain('rti_record_request');
  });
});

describe('filtering, sanitized entry creation, drafts, and exports', () => {
  it('filters official sources by status, kind, and text query', () => {
    const stale = filterOfficialSources(OFFICIAL_SOURCES, {
      status: 'stale',
      referenceDate: REF_DATE,
    });
    expect(stale.length).toBeGreaterThan(0);
    expect(stale.every((s) => s.freshness.status === 'stale')).toBe(true);

    const maps = filterOfficialSources(OFFICIAL_SOURCES, {
      kind: 'map_portal',
      query: 'vedas',
      referenceDate: REF_DATE,
    });
    expect(maps.length).toBe(1);
    expect(maps[0].id).toBe('src-vedas-sac');
  });

  it('rejects invalid inputs and redacts PII when creating local entries', () => {
    const invalid = createSanitizedReportEntry({
      maskedRef: '9876543210',
      stateCode: 'KL',
      waterbodyLabel: 'x',
      observedDate: 'bad-date',
      approxCoords: '12.9716, 77.5946',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.maskedRef).toBeTruthy();
    expect(invalid.errors.observedDate).toBeTruthy();
    expect(invalid.errors.approxCoords).toBeTruthy();

    const valid = createSanitizedReportEntry({
      maskedRef: 'WB-KL-2026-09',
      stateCode: 'KL',
      districtLabel: 'Kollam',
      waterbodyLabel: 'East Bank Wetland Edge',
      waterbodyTypeId: 'notified_wetland',
      encroachmentTypeId: 'land_filling_debris',
      notificationStatus: 'unknown_uncertain',
      mapCertainty: 'partial_or_buffer_uncertain',
      stageId: 'map_check',
      observedDate: '2026-12-20',
      followUpDueDate: '2026-12-25',
      approxCoords: '8.89, 76.59',
      observationNotes: 'Contact 9876543210, owner name: Private Person, =HYPERLINK("bad")',
    });
    expect(valid.ok).toBe(true);
    expect(valid.entry.officiallyConfirmed).toBe(false);
    expect(valid.redactedFindings.length).toBeGreaterThanOrEqual(2);
    expect(valid.entry.observationNotes).not.toContain('9876543210');
    expect(isFollowUpOverdue(valid.entry, REF_DATE)).toBe(true);

    const draft = buildComplaintSummaryDraft(valid.entry, REF_DATE);
    expect(draft).toContain('NOT SUBMITTED');
    expect(draft).toContain('NOT OFFICIALLY CONFIRMED');
    expect(draft).toContain('uncertainty');

    const json = JSON.parse(exportEntriesAsJson([valid.entry]));
    expect(json.officiallyConfirmed).toBe(false);
    expect(json.recordCount).toBe(1);

    const csv = exportEntriesAsCsv([valid.entry]);
    expect(csv).toContain('maskedRef');
    expect(csv).toContain('WB-KL-2026-09');

    const text = exportEntriesAsText([valid.entry], REF_DATE);
    expect(text).toContain('WB-KL-2026-09');
    expect(exportEntriesAsText([], REF_DATE)).toContain('No local follow-up records');

    expect(filterReportEntries([valid.entry], { stateCode: 'TN' })).toHaveLength(0);
    expect(filterReportEntries([valid.entry], { query: 'east bank' })).toHaveLength(1);
  });
});
