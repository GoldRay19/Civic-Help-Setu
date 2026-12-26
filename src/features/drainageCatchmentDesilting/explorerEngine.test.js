import { describe, expect, it } from 'vitest';
import { SAMPLE_OFFICIAL_RECORDS, WORKFLOW_STAGES } from './catalog.js';
import {
  annotateOfficialRecords,
  buildChecklistExportMarkdown,
  createPrivateNote,
  createResidentObservation,
  createResponseLogEntry,
  detectConflictGroups,
  evaluateWorkflowReadiness,
  filterOfficialRecords,
  resolveJurisdictionGuidance,
  transitionWorkflowStage,
  validateSourceProvenance,
} from './explorerEngine.js';

describe('drainageCatchmentDesilting explorerEngine (#5450)', () => {
  it('flags stale, missing, conflicting, invalid URL, and unavailable sources accurately', () => {
    const conflicts = detectConflictGroups(SAMPLE_OFFICIAL_RECORDS);
    expect(conflicts.has('bmc-ward-b-phase1')).toBe(true);

    const stale = validateSourceProvenance(
      {
        sourceTitle: 'Old Plan',
        sourceUrl: 'https://bbmp.gov.in',
        jurisdiction: 'Bengaluru',
        effectiveDate: '2025-01-01',
        lastVerifiedDate: '2025-04-01',
      },
      { referenceDate: '2026-12-25' },
    );
    expect(stale.status).toBe('stale');
    expect(stale.flags).toContain('stale');

    const missing = validateSourceProvenance({
      sourceTitle: '',
      sourceUrl: '',
      jurisdiction: 'Chennai',
      effectiveDate: '',
      lastVerifiedDate: '',
    });
    expect(missing.status).toBe('missing');
    expect(missing.missingFields).toEqual(
      expect.arrayContaining(['sourceTitle', 'sourceUrl', 'effectiveDate', 'lastVerifiedDate']),
    );

    const unsafe = validateSourceProvenance({
      sourceTitle: 'Bad Link',
      sourceUrl: 'javascript:void(0)',
      jurisdiction: 'Test',
      effectiveDate: '2026-06-01',
      lastVerifiedDate: '2026-12-20',
    });
    expect(unsafe.status).toBe('missing');
    expect(unsafe.flags).toContain('invalid_url');

    const unavailable = validateSourceProvenance({
      sourceTitle: 'Archived Sheet',
      sourceUrl: 'https://dda.gov.in',
      jurisdiction: 'Delhi',
      effectiveDate: '2026-05-10',
      lastVerifiedDate: '2026-12-01',
      sourceAvailable: false,
    });
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.flags).toContain('unavailable');
  });

  it('resolves jurisdiction configurations and detects superseded guidance versions', () => {
    const current = resolveJurisdictionGuidance('mumbai-bmc', '');
    expect(current.jurisdiction.id).toBe('mumbai-bmc');
    expect(current.isSupersededVersion).toBe(false);
    expect(current.selectedVersion.version).toBe('v2.1');

    const old = resolveJurisdictionGuidance('mumbai-bmc', 'v1.0');
    expect(old.isSupersededVersion).toBe(true);
    expect(old.selectedVersion.version).toBe('v1.0');
  });

  it('handles workflow stage transitions and follow-up dependency readiness', () => {
    expect(transitionWorkflowStage(WORKFLOW_STAGES[0].id, 'prev')).toBe(WORKFLOW_STAGES[0].id);
    expect(transitionWorkflowStage(WORKFLOW_STAGES[0].id, 'next')).toBe(WORKFLOW_STAGES[1].id);
    expect(transitionWorkflowStage(WORKFLOW_STAGES.at(-1).id, 'next')).toBe(
      WORKFLOW_STAGES.at(-1).id,
    );

    const initial = evaluateWorkflowReadiness([], false, 'catchment_inventory');
    expect(initial.readyForEnquiry).toBe(false);
    expect(initial.dependencies.every((d) => !d.met)).toBe(true);

    const ready = evaluateWorkflowReadiness(
      [
        'chk-jurisdiction',
        'chk-version',
        'chk-dates',
        'chk-separation',
        'chk-neutral-tone',
        'chk-privacy-redaction',
        'chk-conflict',
      ],
      true,
      'enquiry_and_followup',
    );
    expect(ready.readyForEnquiry).toBe(true);
    expect(ready.dependencies.every((d) => d.met)).toBe(true);
  });

  it('filters annotated records cleanly by query, jurisdiction, and provenance flags', () => {
    const annotated = annotateOfficialRecords(SAMPLE_OFFICIAL_RECORDS, {
      referenceDate: '2026-12-25',
    });
    expect(filterOfficialRecords(annotated, { provenanceStatus: 'conflicting' })).toHaveLength(2);
    expect(filterOfficialRecords(annotated, { provenanceStatus: 'unavailable' })).toHaveLength(1);
    expect(filterOfficialRecords(annotated, { provenanceStatus: 'stale' }).length).toBeGreaterThanOrEqual(2);
    expect(filterOfficialRecords(annotated, { query: 'rajakaluve' })).toHaveLength(1);
    expect(filterOfficialRecords(annotated, { query: 'nonexistent-ward-zzz' })).toHaveLength(0);
  });

  it('separates and sanitizes resident observations, private notes, and response entries', () => {
    const obs = createResidentObservation({
      wardLabel: 'Ward 9',
      summary: 'Visible debris after rain. Call 9876543210; looks like corruption.',
      observedDate: '2026-12-01',
    });
    expect(obs.ok).toBe(true);
    expect(obs.observation.layer).toBe('observation');
    expect(obs.observation.summary).not.toContain('9876543210');
    expect(obs.warnings.length).toBe(2);

    const note = createPrivateNote({
      title: 'Check portal',
      body: 'password=supersecret verify notice date',
    });
    expect(note.ok).toBe(true);
    expect(note.note.layer).toBe('private_note');
    expect(note.note.body).not.toContain('supersecret');

    const resp = createResponseLogEntry({
      direction: 'official_response',
      channel: 'Municipal portal',
      referenceCode: 'ACK-2026-7788',
      summary: 'Department shared updated schedule reference.',
    });
    expect(resp.ok).toBe(true);
    expect(resp.entry.referenceCodeMasked).toBe('********7788');
  });

  it('builds Markdown export redacted by default and excludes private notes unless opted in', () => {
    const resolved = resolveJurisdictionGuidance('mumbai-bmc');
    const md = buildChecklistExportMarkdown({
      jurisdiction: resolved.jurisdiction,
      selectedVersion: resolved.selectedVersion,
      completedChecklistIds: ['chk-jurisdiction'],
      officialRecords: annotateOfficialRecords(SAMPLE_OFFICIAL_RECORDS.slice(0, 1)),
      observations: [
        {
          observedDate: '2026-12-10',
          wardLabel: 'Ward A',
          publicLandmark: 'Bus stop',
          summary: 'Standing silt; contact 9876543210',
        },
      ],
      privateNotes: [{ title: 'Secret Note', body: 'Keep local only', updatedAt: '2026-12-10' }],
      enquiryQuestion: 'Requesting schedule confirmation. Aadhaar 1234 5678 9012',
    });

    expect(md).toContain('[x] (Scope)');
    expect(md).not.toContain('9876543210');
    expect(md).not.toContain('1234 5678 9012');
    expect(md).not.toContain('Secret Note');
    expect(md).toContain('Unverified Citizen Notes');
  });
});
