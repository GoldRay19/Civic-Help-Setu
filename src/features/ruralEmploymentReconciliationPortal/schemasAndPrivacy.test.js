import { describe, expect, it } from 'vitest';
import {
  NOTICE_DOCUMENTS,
  PARTICIPATING_DEPARTMENTS,
  RECONCILIATION_RECORDS,
} from './catalog.js';
import {
  getAllowedNextStatuses,
  isRoleTransitionAllowed,
  validateAuditEvent,
  validateNoticeDocument,
  validateOfficialUrl,
  validateReconciliationRecord,
  validateWorkflowStep,
} from './schemas.js';
import { detectSensitiveData, safeCsvCell } from '../publicEmploymentGuaranteeGuide/privacy.js';
import { buildRecordsCsv, buildWorkflowPacketText } from './engine.js';

describe('ruralEmploymentReconciliationPortal schemas & catalog integrity (#5796)', () => {
  it('validates every catalog reconciliation record and guarantees no real PII or live govt claims', () => {
    expect(RECONCILIATION_RECORDS.length).toBeGreaterThanOrEqual(8);
    for (const rec of RECONCILIATION_RECORDS) {
      const result = validateReconciliationRecord(rec);
      expect(result.errors, `Record ${rec.id} errors`).toEqual([]);
      expect(result.valid).toBe(true);
      expect(detectSensitiveData(JSON.stringify(rec))).toEqual([]);
      for (const ev of rec.events) {
        expect(ev.isLiveGovStatus).toBe(false);
      }
    }
  });

  it('validates every versioned notice document and participating department URL', () => {
    for (const doc of NOTICE_DOCUMENTS) {
      const res = validateNoticeDocument(doc);
      expect(res.errors, `Document ${doc.id} errors`).toEqual([]);
      expect(res.valid).toBe(true);
      if (doc.sourceUrl !== null) {
        expect(validateOfficialUrl(doc.sourceUrl)).not.toBeNull();
      }
    }
    for (const dept of PARTICIPATING_DEPARTMENTS) {
      if (dept.sourceUrl !== null) {
        expect(validateOfficialUrl(dept.sourceUrl), dept.name).not.toBeNull();
      }
    }
  });

  it('rejects non-official URLs, javascript: links, and HTTP links', () => {
    expect(validateOfficialUrl('http://nrega.dord.gov.in/')).toBeNull();
    expect(validateOfficialUrl('https://evil-nrega.example.com/')).toBeNull();
    expect(validateOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(validateOfficialUrl('https://nrega.dord.gov.in/')).toBe('https://nrega.dord.gov.in/');
  });

  it('rejects audit events claiming live government status or containing PII', () => {
    const liveEvent = validateAuditEvent({
      eventId: 'ev-bad',
      timestamp: '2026-12-20T10:00:00Z',
      sourceType: 'official_notice',
      sourceRef: 'REF-1',
      statusLabel: 'Live FTO Paid',
      isLiveGovStatus: true,
      summary: 'Claimed live API sync',
    });
    expect(liveEvent.valid).toBe(false);
    expect(liveEvent.errors.some((e) => e.includes('isLiveGovStatus'))).toBe(true);

    const piiEvent = validateAuditEvent({
      eventId: 'ev-pii',
      timestamp: '2026-12-20T10:00:00Z',
      sourceType: 'citizen_entered_draft',
      sourceRef: 'REF-2',
      statusLabel: 'Note added',
      isLiveGovStatus: false,
      summary: 'Worker Aadhaar 1234 5678 9012 attached',
    });
    expect(piiEvent.valid).toBe(false);
  });

  it('enforces role-based submission transition permissions strictly', () => {
    expect(isRoleTransitionAllowed('citizen', 'submitted', 'approved_local_preview')).toBe(false);
    expect(isRoleTransitionAllowed('citizen', 'submitted', 'withdrawn')).toBe(true);
    expect(isRoleTransitionAllowed('reviewer', 'submitted', 'flagged_conflict')).toBe(true);
    expect(isRoleTransitionAllowed('reviewer', 'needs_verification', 'approved_local_preview')).toBe(false);
    expect(isRoleTransitionAllowed('admin', 'needs_verification', 'approved_local_preview')).toBe(true);
    expect(isRoleTransitionAllowed('admin', 'approved_local_preview', 'superseded')).toBe(true);
    expect(getAllowedNextStatuses('admin', 'withdrawn')).toEqual([]);
  });

  it('validates multi-step workflow fields including future dates, ordering, and PII', () => {
    const step1Bad = validateWorkflowStep(1, { stateId: '', district: '9876543210', recordType: 'bad' });
    expect(step1Bad.valid).toBe(false);
    expect(step1Bad.errors.stateId).toBeTruthy();
    expect(step1Bad.errors.district).toContain('sensitive');
    expect(step1Bad.errors.recordType).toBeTruthy();

    const step2Bad = validateWorkflowStep(
      2,
      { demandDate: '2026-12-10', allocationDate: '2026-12-05', daysDemanded: '200' },
      '2026-12-29'
    );
    expect(step2Bad.valid).toBe(false);
    expect(step2Bad.errors.allocationDate).toContain('earlier');
    expect(step2Bad.errors.daysDemanded).toBeTruthy();

    const step3Bad = validateWorkflowStep(
      3,
      { recordType: 'wage_delay', musterClosureDate: '', daysWorkedRecorded: '99' },
      '2026-12-29'
    );
    expect(step3Bad.valid).toBe(false);
    expect(step3Bad.errors.musterClosureDate).toBeTruthy();
    expect(step3Bad.errors.daysWorkedRecorded).toBeTruthy();

    const step2Good = validateWorkflowStep(
      2,
      { demandDate: '2026-12-01', allocationDate: '2026-12-12', daysDemanded: '14', demandRefLabel: 'RCPT-4821' },
      '2026-12-29'
    );
    expect(step2Good.valid).toBe(true);
  });

  it('neutralizes CSV formulas and redacts PII in exported text packets', () => {
    expect(safeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    const csv = buildRecordsCsv(
      [
        {
          ...RECONCILIATION_RECORDS[0],
          title: '=SUM(A1:A2) synthetic title',
        },
      ],
      '2026-12-29'
    );
    expect(csv).toContain('"\'=SUM(A1:A2) synthetic title"');

    const packet = buildWorkflowPacketText(
      {
        stateId: 'kerala',
        district: 'Wayanad',
        recordType: 'wage_delay',
        demandDate: '2026-11-01',
        musterClosureDate: '2026-11-15',
        demandRefLabel: 'KL-01-002-003-004/9876',
        notes: 'Contact 9876543210 Aadhaar 1234 5678 9012 IFSC SBIN0001234',
      },
      '2026-12-29'
    );
    expect(packet).not.toContain('9876543210');
    expect(packet).not.toContain('1234 5678 9012');
    expect(packet).not.toContain('SBIN0001234');
    expect(packet).not.toContain('KL-01-002-003-004/9876');
    expect(packet).toContain('does not calculate binding rupee wages');
  });
});
