import { describe, expect, it } from 'vitest';
import { SEED_DIRECTORY_RECORDS } from './catalog.js';
import {
  amendDirectoryEntry,
  buildCorrectionDraft,
  buildPrintablePrepSummary,
  computeDirectoryMetrics,
  createFollowUpRecord,
  createLocalNote,
  detectDuplicateRecords,
  evaluateRecordStatus,
  exportDirectoryCsv,
  exportDirectoryJson,
  filterDirectoryRecords,
  getSanitizedAuditLog,
  publishDirectoryEntry,
  routeOfflineAlternatives,
} from './engine.js';

const REF_DATE = '2026-12-29';
const ADMIN_ACTOR = { role: 'admin', username: 'editorial-admin' };
const CITIZEN_ACTOR = { role: 'citizen', username: 'citizen-user' };

describe('portalOutageOfflineAlternatives/engine', () => {
  it('flags verified, expiring_soon, expired, conflicting, unavailable, missing, and superseded states accurately', () => {
    const byId = (id) => SEED_DIRECTORY_RECORDS.find((r) => r.id === id);

    expect(evaluateRecordStatus(byId('alt-nat-services-portal'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('verified');
    expect(evaluateRecordStatus(byId('alt-state-gj-digital-gujarat'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('expiring_soon');
    expect(evaluateRecordStatus(byId('alt-edge-mh-expired'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('expired');
    expect(evaluateRecordStatus(byId('alt-edge-up-conflict-a'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('conflicting');
    expect(evaluateRecordStatus(byId('alt-edge-up-conflict-b'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('conflicting');
    expect(evaluateRecordStatus(byId('alt-edge-mcd-unavailable'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('unavailable');
    expect(evaluateRecordStatus(byId('alt-edge-pmc-missing'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('missing');
    expect(evaluateRecordStatus(byId('alt-agency-uidai-ask-v1'), SEED_DIRECTORY_RECORDS, REF_DATE).effectiveStatus).toBe('superseded');

    const metrics = computeDirectoryMetrics(SEED_DIRECTORY_RECORDS, REF_DATE);
    expect(metrics.expired).toBeGreaterThanOrEqual(1);
    expect(metrics.conflicting).toBeGreaterThanOrEqual(2);
    expect(metrics.unavailable).toBeGreaterThanOrEqual(1);
    expect(metrics.missingOrIncomplete).toBeGreaterThanOrEqual(1);
    expect(metrics.superseded).toBeGreaterThanOrEqual(1);
  });

  it('routes by jurisdiction and state without leaking another state’s services', () => {
    const tnRoute = routeOfflineAlternatives(
      {
        serviceCategory: 'certificates_revenue',
        jurisdictionLevel: 'state',
        stateCode: 'TN',
        outageScenario: 'full_portal_down',
        hasUpcomingDeadline: true,
        needsAssistedAccess: true,
      },
      SEED_DIRECTORY_RECORDS,
      REF_DATE
    );
    expect(tnRoute.ok).toBe(true);
    expect(tnRoute.matches.some((m) => m.record.id === 'alt-state-tn-esevai')).toBe(true);
    expect(tnRoute.matches.some((m) => m.record.stateCode === 'KA')).toBe(false);
    expect(tnRoute.matches.some((m) => m.record.stateCode === 'RJ')).toBe(false);
    expect(tnRoute.caveats.some((c) => c.includes('deadline'))).toBe(true);

    const otherRoute = routeOfflineAlternatives(
      {
        serviceCategory: 'certificates_revenue',
        jurisdictionLevel: 'unsure',
        stateCode: 'OTHER',
        outageScenario: 'payment_upload_failure',
      },
      SEED_DIRECTORY_RECORDS,
      REF_DATE
    );
    expect(otherRoute.ok).toBe(true);
    expect(otherRoute.caveats.some((c) => c.includes('Not sure'))).toBe(true);
    expect(otherRoute.caveats.some((c) => c.includes('No state-specific'))).toBe(true);
    expect(otherRoute.caveats.some((c) => c.includes('debited'))).toBe(true);

    const mhRoute = routeOfflineAlternatives(
      {
        serviceCategory: 'certificates_revenue',
        jurisdictionLevel: 'state',
        stateCode: 'MH',
        outageScenario: 'full_portal_down',
      },
      SEED_DIRECTORY_RECORDS,
      REF_DATE
    );
    expect(mhRoute.matches.some((m) => m.record.id === 'alt-edge-mh-expired')).toBe(true);
    expect(mhRoute.caveats.some((c) => c.includes('expired'))).toBe(true);
  });

  it('filters directory records cleanly and hides superseded entries by default', () => {
    const defaultList = filterDirectoryRecords(SEED_DIRECTORY_RECORDS, { referenceDate: REF_DATE });
    expect(defaultList.some(({ record }) => record.id === 'alt-agency-uidai-ask-v1')).toBe(false);

    const withHistory = filterDirectoryRecords(SEED_DIRECTORY_RECORDS, {
      includeSuperseded: true,
      referenceDate: REF_DATE,
    });
    expect(withHistory.some(({ record }) => record.id === 'alt-agency-uidai-ask-v1')).toBe(true);

    const onlyPostal = filterDirectoryRecords(SEED_DIRECTORY_RECORDS, {
      channelType: 'postal_written',
      referenceDate: REF_DATE,
    });
    expect(onlyPostal.length).toBeGreaterThanOrEqual(2);
    expect(onlyPostal.every(({ record }) => record.channelType === 'postal_written')).toBe(true);
  });

  it('blocks unauthorized admin mutations and enforces source/expiry/duplicate/PII rules', () => {
    const validEntry = {
      serviceName: 'Kerala e-District',
      title: 'Akshaya Centre Assisted Filing',
      serviceCategory: 'certificates_revenue',
      channelType: 'assisted_service_centre',
      jurisdictionLevel: 'state',
      jurisdictionLabel: 'Kerala',
      stateCode: 'KL',
      authorityName: 'Kerala State IT Mission',
      sourceUrl: 'https://edistrict.kerala.gov.in/',
      lastVerifiedDate: '2026-12-28',
      expiryDate: '2027-03-28',
      dataStatus: 'verified',
      plainExplanation: 'Authorized Akshaya centres assist with supported Kerala certificates.',
      amendmentReason: 'Verified official portal link.',
    };

    expect(() =>
      publishDirectoryEntry(validEntry, { actor: CITIZEN_ACTOR, records: SEED_DIRECTORY_RECORDS, referenceDate: REF_DATE })
    ).toThrow();

    expect(() => getSanitizedAuditLog([], CITIZEN_ACTOR)).toThrow();

    const published = publishDirectoryEntry(validEntry, {
      actor: ADMIN_ACTOR,
      records: SEED_DIRECTORY_RECORDS,
      referenceDate: REF_DATE,
    });
    expect(published.record.dataStatus).toBe('verified');
    expect(published.auditEntry.action).toBe('publish_entry');

    const dupes = detectDuplicateRecords(validEntry, published.records);
    expect(dupes.length).toBeGreaterThan(0);

    expect(() =>
      publishDirectoryEntry(validEntry, {
        actor: ADMIN_ACTOR,
        records: published.records,
        referenceDate: REF_DATE,
      })
    ).toThrow(/duplicate/i);

    const amended = amendDirectoryEntry(
      published.record.id,
      { expiryDate: '2027-06-30', lastVerifiedDate: '2026-12-29' },
      {
        actor: ADMIN_ACTOR,
        records: published.records,
        auditLog: published.auditLog,
        amendmentReason: 'Extended after quarterly re-verification.',
        referenceDate: REF_DATE,
      }
    );
    expect(amended.record.version).toBe(2);
    expect(amended.superseded.dataStatus).toBe('superseded');
    expect(amended.superseded.supersededById).toBe(amended.record.id);

    expect(() =>
      publishDirectoryEntry(
        { ...validEntry, title: 'Leak OTP: 998877', jurisdictionLabel: 'Goa', stateCode: 'GA' },
        { actor: ADMIN_ACTOR, records: SEED_DIRECTORY_RECORDS, referenceDate: REF_DATE }
      )
    ).toThrow(/Sensitive data/i);

    expect(() =>
      amendDirectoryEntry(
        published.record.id,
        { expiryDate: '2027-06-30' },
        { actor: ADMIN_ACTOR, records: published.records, amendmentReason: '' }
      )
    ).toThrow(/reason/i);
  });

  it('builds redacted local notes, follow-ups, correction drafts, printable summaries, and safe exports', () => {
    const noteRes = createLocalNote('Portal failed; OTP: 123456 at 10:00 IST', REF_DATE);
    expect(noteRes.note.isOfficialStatus).toBe(false);
    expect(noteRes.redactionCount).toBeGreaterThan(0);
    expect(noteRes.note.text).not.toContain('123456');

    const fup = createFollowUpRecord({
      serviceLabel: 'State Revenue Desk',
      stage: 'submitted_at_counter',
      actionDate: REF_DATE,
      summary: 'Submitted copy; phone 9876543210',
      hasAcknowledgementSlip: true,
    });
    expect(fup.entry.summary).not.toContain('9876543210');

    const corr = buildCorrectionDraft({
      issueType: 'expired_entry',
      recordId: 'alt-edge-mh-expired',
      suggestedSourceUrl: 'https://aaplesarkar.mahaonline.gov.in/',
      description: 'Entry expired and should be re-verified against official portal.',
    }, REF_DATE);
    expect(corr.ok).toBe(true);
    expect(corr.markdown).toContain('#7308');

    const route = routeOfflineAlternatives(
      {
        serviceCategory: 'grievance_rti',
        jurisdictionLevel: 'central',
        stateCode: 'ALL',
        outageScenario: 'full_portal_down',
      },
      SEED_DIRECTORY_RECORDS,
      REF_DATE
    );
    const printable = buildPrintablePrepSummary({
      routingResult: route,
      checkedDocIds: ['doc-official-url'],
      notes: [noteRes.note],
      followUps: [fup.entry],
      referenceDate: REF_DATE,
    });
    expect(printable).toContain('NOT OFFICIAL CASE STATUS');
    expect(printable).toContain('Independent informational platform');

    const json = JSON.parse(exportDirectoryJson(SEED_DIRECTORY_RECORDS, REF_DATE));
    expect(json.issue).toBe(7308);
    expect(json.records.length).toBe(SEED_DIRECTORY_RECORDS.length);

    const csv = exportDirectoryCsv(SEED_DIRECTORY_RECORDS, REF_DATE);
    expect(csv.split('\n').length).toBe(SEED_DIRECTORY_RECORDS.length + 1);
  });
});
