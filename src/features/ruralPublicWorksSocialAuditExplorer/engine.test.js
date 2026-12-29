import { describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_DOCUMENT_PACKETS } from './catalog.js';
import {
  auditCatalogIntegrity,
  buildCommunityReportRecord,
  buildSourceCorrectionDraft,
  buildWorkflowAndAuthorityPlan,
  detectPacketConflicts,
  evaluateSourceFreshness,
  exportCommunityReportsToCsv,
  exportExplorerSnapshotJson,
  queryDocumentPackets,
  resolveJurisdiction,
} from './engine.js';
import {
  clearAllExplorerData,
  loadExplorerState,
  saveChecklistState,
  saveCommunityReports,
  STORAGE_KEYS,
} from './storage.js';

const REF_DATE = '2026-12-29';

describe('rural public works social audit engine (#7494)', () => {
  it('passes catalog integrity with all sample packets valid and all 6 source states represented', () => {
    const report = auditCatalogIntegrity(REF_DATE);
    expect(report.allPacketsValid).toBe(true);
    expect(report.invalidPackets).toEqual([]);
    expect(report.statusCounts.verified).toBeGreaterThan(0);
    expect(report.statusCounts.aging).toBeGreaterThan(0);
    expect(report.statusCounts.stale).toBeGreaterThan(0);
    expect(report.statusCounts.incomplete).toBeGreaterThan(0);
    expect(report.statusCounts.conflicting).toBeGreaterThan(0);
    expect(report.statusCounts.unavailable).toBeGreaterThan(0);
  });

  it('classifies freshness accurately at aging (>90d) and stale (>180d) boundaries', () => {
    const base = {
      id: 's1',
      title: 'Test Source',
      authority: 'Test Auth',
      tier: 'central',
      geography: 'India',
      ruleVersion: '1.0',
      sourceUrl: 'https://nrega.nic.in/',
      declaredStatus: 'verified',
    };
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-12-01' }, REF_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-09-01' }, REF_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness({ ...base, lastVerifiedDate: '2026-05-01' }, REF_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: null, lastVerifiedDate: null, declaredStatus: 'unavailable' }, REF_DATE).status).toBe('unavailable');
    expect(evaluateSourceFreshness({ ...base, sourceUrl: 'http://insecure.gov.in/', lastVerifiedDate: '2026-12-01' }, REF_DATE).status).toBe('incomplete');
  });

  it('resolves unknown states to explicit unverified fallback with warning', () => {
    const unknown = resolveJurisdiction('ZZ', REF_DATE);
    expect(unknown.isFallback).toBe(true);
    expect(unknown.isConfirmedRuleSet).toBe(false);
    expect(unknown.freshnessStatus).toBe('unavailable');

    const plan = buildWorkflowAndAuthorityPlan({
      stateCode: 'OTHER',
      schemeId: 'sbm_g_drainage',
      referenceDate: REF_DATE,
    });
    expect(plan.stages).toHaveLength(5);
    expect(plan.authorities).toHaveLength(5);
    expect(plan.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('detects financial, date-window, readout, and missing-doc discrepancies without verdicts', () => {
    const roadConflict = ILLUSTRATIVE_DOCUMENT_PACKETS.find((p) => p.id === 'pkt-rj-road-02');
    const conflicts = detectPacketConflicts(roadConflict, REF_DATE);
    const titles = conflicts.map((c) => c.title);
    expect(titles).toContain('Billed total exceeds sanctioned cost ceiling');
    expect(titles).toContain('Billed total exceeds Measurement Book (MB) extract');
    expect(titles).toContain('Work marked completed without recorded Gram Sabha readout');

    const canalConflict = ILLUSTRATIVE_DOCUMENT_PACKETS.find((p) => p.id === 'pkt-jh-canal-04');
    const canalTitles = detectPacketConflicts(canalConflict, REF_DATE).map((c) => c.title);
    expect(canalTitles).toContain('Billed expenditure shown without published MB amount');
    expect(canalTitles.some((t) => t.includes('precedes sanctioned window'))).toBe(true);
    expect(canalTitles.some((t) => t.includes('extends past sanctioned window'))).toBe(true);
  });

  it('filters document packets accurately and excludes community reports from official counts', () => {
    const all = queryDocumentPackets({ referenceDate: REF_DATE });
    expect(all.items.length).toBe(ILLUSTRATIVE_DOCUMENT_PACKETS.length);
    expect(all.provenanceNote).toContain('exclude unverified community observations');

    const conflictsOnly = queryDocumentPackets({ conflictsOnly: true, referenceDate: REF_DATE });
    expect(conflictsOnly.items.every((p) => p.hasHighOrMediumConflict)).toBe(true);
    expect(conflictsOnly.items.length).toBeLessThan(all.items.length);

    const searchEmpty = queryDocumentPackets({ search: 'nonexistent-xyz-999', referenceDate: REF_DATE });
    expect(searchEmpty.items).toEqual([]);
  });

  it('pins unverified provenance on community reports and redacts PII on intake', () => {
    const built = buildCommunityReportRecord(
      {
        stateCode: 'TN',
        categoryId: 'missing_display_board',
        maskedWorkRef: 'TN-RD-2026-***14',
        observedDate: '2026-12-20',
        summary: 'Missing info board near culvert; call 9876543210; Contractor: Private Name',
        // Attempted spoofed promotion must be ignored
        provenance: 'official_directory',
        reviewState: 'catalog_reviewed',
        isOfficialFact: true,
      },
      () => 'cr-test-1',
    );
    expect(built.valid).toBe(true);
    expect(built.record.provenance).toBe('community_unverified');
    expect(built.record.reviewState).toBe('unverified_community_report');
    expect(built.record.isOfficialFact).toBe(false);
    expect(built.record.hadRedactions).toBe(true);
    expect(built.record.summary).not.toContain('9876543210');
    expect(built.record.summary).not.toContain('Private Name');
  });

  it('rejects non-official URLs in source correction drafts and exports safe CSV/JSON', () => {
    expect(
      buildSourceCorrectionDraft({
        sourceId: 'src-nregasoft-sa',
        issueType: 'broken_url',
        suggestedUrl: 'https://fake-site.example.com/audit',
        description: 'Official link redirected elsewhere.',
      }).valid,
    ).toBe(false);

    const okDraft = buildSourceCorrectionDraft({
      sourceId: 'src-nregasoft-sa',
      issueType: 'broken_url',
      suggestedUrl: 'https://nrega.nic.in/',
      description: 'Updated landing portal verified manually.',
    });
    expect(okDraft.valid).toBe(true);

    const csv = exportCommunityReportsToCsv([
      {
        id: 'cr-1',
        stateCode: 'TN',
        categoryId: 'missing_display_board',
        maskedWorkRef: 'TN-RD-2026-***14',
        observedDate: '2026-12-20',
        summary: '=HYPERLINK("http://evil")',
      },
    ]);
    expect(csv).toContain('unverified_community_report');
    expect(csv).toContain('"\'=HYPERLINK(""http://evil"")"');

    const json = JSON.parse(
      exportExplorerSnapshotJson({
        checkedDocTypes: ['technical_sanction'],
        communityReports: [
          { id: 'cr-1', summary: 'Note', isOfficialFact: true, provenance: 'official_directory' },
        ],
        correctionDrafts: [okDraft.draft],
        referenceDate: REF_DATE,
      }),
    );
    expect(json.unverifiedCommunityReports.isOfficialFact).toBe(false);
    expect(json.unverifiedCommunityReports.items[0].provenance).toBe('community_unverified');
  });

  it('persists separate buckets and recovers cleanly from corrupted local data', () => {
    clearAllExplorerData();
    saveChecklistState(['technical_sanction', 'measurement_book']);
    saveCommunityReports([
      {
        id: 'cr-1',
        stateCode: 'TN',
        categoryId: 'portal_broken_link',
        maskedWorkRef: 'TN-RD-2026-***14',
        summary: 'Portal returned 404.',
        // Attempted storage tampering must be re-pinned on read
        isOfficialFact: true,
        reviewState: 'catalog_reviewed',
      },
    ]);

    const loaded = loadExplorerState();
    expect(loaded.state.checkedDocTypes).toEqual(['technical_sanction', 'measurement_book']);
    expect(loaded.state.communityReports[0].isOfficialFact).toBe(false);
    expect(loaded.state.communityReports[0].reviewState).toBe('unverified_community_report');

    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEYS.CHECKLIST, '{not-valid-json');
      const recovered = loadExplorerState();
      expect(recovered.recoveredFromCorruption).toBe(true);
      expect(recovered.state.checkedDocTypes).toEqual([]);
    }
    clearAllExplorerData();
  });
});
