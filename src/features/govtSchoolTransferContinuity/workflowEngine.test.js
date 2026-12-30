import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCE_RECORDS } from './catalog.js';
import { FRESHNESS_STATUSES } from './schemas.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  STORAGE_KEY,
} from './storage.js';
import { evaluateTransferWorkflow, filterSourceRegistry } from './workflowEngine.js';

describe('workflowEngine — jurisdiction variations & edge cases (#6898)', () => {
  it('separates Origin and Destination state authorities for inter-state moves and surfaces Maharashtra conflict', () => {
    const res = evaluateTransferWorkflow({
      transferScope: 'inter_state',
      originState: 'Maharashtra',
      destinationState: 'Tamil Nadu',
      schoolManagement: 'state_govt',
      gradeStage: 'elementary_1_8',
      tcStatus: 'withheld',
      boardTransition: 'inter_board_state_to_state',
      continuityFlags: ['cwsn_inclusive', 'benefits_continuity'],
    });

    expect(res.authorityChain).toHaveLength(4);
    expect(res.authorityChain[1].originProfile.state).toBe('Maharashtra');
    expect(res.authorityChain[1].destinationProfile.state).toBe('Tamil Nadu');
    expect(res.statusAdvisory.tone).toBe('danger');
    expect(res.statusAdvisory.body).toContain('Section 5(3)');
    expect(res.escalations.some((step) => step.source?.id === 'central-ncpcr')).toBe(true);
    expect(res.documents.some((doc) => doc.id === 'doc-cwsn-continuity')).toBe(true);
    expect(res.documents.some((doc) => doc.id === 'doc-benefits-reverify')).toBe(true);
    expect(
      res.dataQualityAlerts.some((alert) => alert.sourceId === 'state-mh-countersign-conflict'),
    ).toBe(true);
  });

  it('routes Central KVS schools to CPGRAMS instead of State-board grievance and excludes RTE Sec. 5(3) for Classes XI–XII', () => {
    const res = evaluateTransferWorkflow({
      transferScope: 'inter_state',
      originState: 'Delhi',
      destinationState: 'Karnataka',
      schoolManagement: 'kvs',
      gradeStage: 'senior_secondary_11_12',
      tcStatus: 'withheld',
      boardTransition: 'same_board',
    });

    expect(res.authorityChain[0].primarySource.id).toBe('central-kvs');
    expect(res.documents.some((doc) => doc.id === 'doc-kvs-transfer-packet')).toBe(true);
    expect(res.escalations.some((step) => step.source?.id === 'central-cpgrams')).toBe(true);
    expect(res.escalations.some((step) => step.source?.id === 'central-ncpcr')).toBe(false);
    expect(res.statusAdvisory.body).toContain('strictly to Classes I–VIII');
  });

  it('handles Local-Body Municipal and Zilla Parishad variations with unavailable-link transparency', () => {
    const municipal = evaluateTransferWorkflow({
      transferScope: 'intra_district',
      originState: 'Delhi',
      schoolManagement: 'local_body',
      localBodyType: 'municipal_corp',
      gradeStage: 'elementary_1_8',
      tcStatus: 'delayed',
      boardTransition: 'same_board',
    });
    expect(municipal.authorityChain[3].primarySource.id).toBe('local-municipal-edu');
    expect(municipal.authorityChain[3].freshness.id).toBe(FRESHNESS_STATUSES.UNAVAILABLE);
    expect(municipal.escalations[1].authorityName).toContain('Municipal');

    const ruralZp = evaluateTransferWorkflow({
      transferScope: 'inter_district',
      originState: 'Maharashtra',
      schoolManagement: 'local_body',
      localBodyType: 'zilla_parishad_panchayat',
      gradeStage: 'elementary_1_8',
      tcStatus: 'not_requested',
      boardTransition: 'same_board',
    });
    expect(ruralZp.authorityChain[3].primarySource.id).toBe('local-zp-panchayat');
    expect(ruralZp.input.destinationState).toBe('Maharashtra');
  });

  it('surfaces transparent incomplete gap alerts for unindexed States/UTs and NVS unavailable source', () => {
    const unmapped = evaluateTransferWorkflow({
      transferScope: 'inter_state',
      originState: 'Assam',
      destinationState: 'Ladakh',
      schoolManagement: 'nvs',
      gradeStage: 'secondary_9_10',
      tcStatus: 'lost_duplicate',
      boardTransition: 'state_to_central',
      continuityFlags: ['record_mismatch', 'migrant_household'],
    });

    expect(unmapped.originProfile.mapped).toBe(false);
    expect(unmapped.destinationProfile.mapped).toBe(false);
    expect(unmapped.documents.some((d) => d.id === 'doc-duplicate-tc-bundle')).toBe(true);
    expect(unmapped.documents.some((d) => d.id === 'doc-nvs-local-confirm')).toBe(true);
    expect(unmapped.documents.some((d) => d.id === 'doc-record-correction-bundle')).toBe(true);
    expect(unmapped.dataQualityAlerts.some((a) => a.id.startsWith('unmapped-origin-'))).toBe(true);
    expect(unmapped.dataQualityAlerts.some((a) => a.id.startsWith('unmapped-dest-'))).toBe(true);
  });

  it('filters source registry by query, tier, freshness, and state, returning empty on mismatch', () => {
    const conflicts = filterSourceRegistry(OFFICIAL_SOURCE_RECORDS, {
      freshnessStatus: FRESHNESS_STATUSES.CONFLICTING,
    });
    expect(conflicts.length).toBeGreaterThanOrEqual(2);
    expect(conflicts.every((item) => item.freshness.id === FRESHNESS_STATUSES.CONFLICTING)).toBe(true);

    const delhi = filterSourceRegistry(OFFICIAL_SOURCE_RECORDS, {
      authorityLevel: 'state',
      stateFilter: 'Delhi',
    });
    expect(delhi.some((item) => item.id === 'state-delhi-doe')).toBe(true);

    const none = filterSourceRegistry(OFFICIAL_SOURCE_RECORDS, {
      query: 'nonexistent-zzz-token-999',
    });
    expect(none).toEqual([]);
  });

  it('supports session-only default, opt-in local persistence, PII scrubbing on disk, and corrupt storage recovery', () => {
    clearWorkspaceState();
    expect(loadWorkspaceState().status).toBe('empty');

    const localOnly = saveWorkspaceState({
      persistOnDevice: false,
      generalNote: 'Session note',
    });
    expect(localOnly.mode).toBe('session_only');

    if (typeof window !== 'undefined' && window.localStorage) {
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
      saveWorkspaceState({
        persistOnDevice: true,
        generalNote: 'Call 9876543210 later',
      });
      const storedRaw = window.localStorage.getItem(STORAGE_KEY);
      expect(storedRaw).not.toContain('9876543210');
      expect(storedRaw).toContain('[REDACTED:PHONE]');

      window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
      const recovered = loadWorkspaceState();
      expect(recovered.status).toBe('recovered_corrupt');
      expect(recovered.warning).toBeTruthy();
      expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

      saveWorkspaceState({
        persistOnDevice: true,
        correctionDrafts: [
          {
            draftId: 'draft-tampered',
            visibility: 'local_draft_only',
            issueType: 'outdated_circular',
            sourceId: 'state-up-upmsp',
            sourceTitle: 'UPMSP',
            applicableGeography: 'Lucknow 9876543210',
            summary: 'Student name: Test Minor emailed parent@example.org',
            suggestedReferenceUrl: 'https://evil.example.com/notice',
            extraLeak: 'should-be-dropped',
          },
        ],
      });
      const sanitizedLoaded = loadWorkspaceState();
      expect(sanitizedLoaded.state.correctionDrafts).toHaveLength(1);
      const draft = sanitizedLoaded.state.correctionDrafts[0];
      expect(draft.applicableGeography).toContain('[REDACTED:PHONE]');
      expect(draft.summary).toContain('[REDACTED:LABELLED_STUDENT_NAME]');
      expect(draft.summary).toContain('[REDACTED:EMAIL]');
      expect(draft.suggestedReferenceUrl).toBeNull();
      expect(draft).not.toHaveProperty('extraLeak');
    }
    clearWorkspaceState();
  });

  it('propagates custom referenceDate cleanly even when source records are omitted', () => {
    const partial = evaluateTransferWorkflow(
      {
        transferScope: 'inter_state',
        originState: 'Assam',
        destinationState: 'Ladakh',
        schoolManagement: 'state_govt',
        gradeStage: 'elementary_1_8',
      },
      { sourceRecords: [], referenceDate: '2026-08-15' },
    );
    expect(partial.referenceDate).toBe('2026-08-15');
    expect(partial.authorityChain[0].freshness.id).toBe(FRESHNESS_STATUSES.UNAVAILABLE);
    expect(partial.authorityChain[1].freshness.id).toBe(FRESHNESS_STATUSES.UNAVAILABLE);
  });
});
