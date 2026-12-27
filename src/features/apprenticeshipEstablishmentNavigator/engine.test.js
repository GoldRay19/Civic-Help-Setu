import { describe, expect, it } from 'vitest';
import {
  buildDefaultCatalog,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_THRESHOLD_DAYS,
} from './catalog.js';
import {
  computeChecklistProgress,
  daysBetweenUtc,
  detectConflicts,
  evaluateFreshness,
  evaluateLifecycleScenario,
  filterGuideRecords,
  loadNavigatorCatalog,
  parseIsoDate,
  safeOfficialUrl,
  scanProhibitedSensitiveData,
  validateAcknowledgementEntry,
  validateCatalog,
  validateSourceRecord,
} from './engine.js';
import {
  clearNavigatorState,
  exportSanitizedLogJson,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';

describe('apprenticeshipEstablishmentNavigator engine (#6217)', () => {
  describe('safeOfficialUrl', () => {
    it('allows HTTPS URLs on allowlisted .gov.in and .nic.in domains', () => {
      expect(safeOfficialUrl('https://www.apprenticeshipindia.gov.in/')).toBe(
        'https://www.apprenticeshipindia.gov.in/',
      );
      expect(safeOfficialUrl('https://nats.education.gov.in/')).toBe(
        'https://nats.education.gov.in/',
      );
      expect(safeOfficialUrl('https://www.indiacode.nic.in/')).toBe(
        'https://www.indiacode.nic.in/',
      );
    });

    it('rejects insecure HTTP, javascript:, data:, non-government domains, and embedded credentials', () => {
      expect(safeOfficialUrl('http://www.apprenticeshipindia.gov.in/')).toBe('');
      expect(safeOfficialUrl('javascript:alert(1)')).toBe('');
      expect(safeOfficialUrl('data:text/html,<h1>x</h1>')).toBe('');
      expect(safeOfficialUrl('https://example.com/apprenticeship')).toBe('');
      expect(safeOfficialUrl('https://user:pass@nats.education.gov.in/')).toBe('');
      expect(safeOfficialUrl('')).toBe('');
    });
  });

  describe('date parsing & freshness boundaries', () => {
    it('parses valid ISO dates including leap years and rejects invalid calendar dates', () => {
      expect(parseIsoDate('2024-02-29')).not.toBeNull();
      expect(parseIsoDate('2026-02-29')).toBeNull();
      expect(parseIsoDate('2026-13-01')).toBeNull();
      expect(parseIsoDate('2026-04-31')).toBeNull();
      expect(parseIsoDate('26-12-2026')).toBeNull();
      expect(daysBetweenUtc('2026-01-01', '2026-01-11')).toBe(10);
      expect(daysBetweenUtc('2026-02-29', '2026-03-01')).toBeNull();
    });

    it('handles exact stale threshold boundary (180 current vs 181 stale)', () => {
      const baseRecord = {
        recordKind: 'authoritative_rule',
        isEditorialExample: false,
        effectiveDate: '2026-01-01',
        status: 'current',
      };
      const onBoundary = evaluateFreshness(
        { ...baseRecord, lastVerifiedDate: '2026-06-29' },
        { referenceDate: '2026-12-26', staleThresholdDays: 180 },
      );
      expect(onBoundary.daysSinceVerified).toBe(180);
      expect(onBoundary.status).toBe('current');
      expect(onBoundary.isStale).toBe(false);

      const pastBoundary = evaluateFreshness(
        { ...baseRecord, lastVerifiedDate: '2026-06-28' },
        { referenceDate: '2026-12-26', staleThresholdDays: 180 },
      );
      expect(pastBoundary.daysSinceVerified).toBe(181);
      expect(pastBoundary.status).toBe('stale');
      expect(pastBoundary.isStale).toBe(true);
    });

    it('detects upcoming, superseded, conflicting, missing-date, and invalid-date records', () => {
      expect(
        evaluateFreshness({
          recordKind: 'authoritative_rule',
          effectiveDate: '2027-01-15',
          lastVerifiedDate: '2026-12-26',
          status: 'current',
        }).status,
      ).toBe('upcoming');

      const superseded = evaluateFreshness({
        recordKind: 'authoritative_rule',
        effectiveDate: '2019-09-25',
        lastVerifiedDate: '2025-11-01',
        status: 'superseded',
        supersededBy: 'src-stipend-current-basis',
      });
      expect(superseded.status).toBe('superseded');
      expect(superseded.isSuperseded).toBe(true);
      expect(superseded.message).toContain('src-stipend-current-basis');

      expect(
        evaluateFreshness({
          recordKind: 'authoritative_rule',
          effectiveDate: '2024-09-10',
          lastVerifiedDate: '2026-12-26',
          status: 'conflicting',
        }).status,
      ).toBe('conflicting');

      expect(
        evaluateFreshness({ recordKind: 'authoritative_rule', effectiveDate: '2024-01-01' }).status,
      ).toBe('missing_date');

      expect(
        evaluateFreshness({
          recordKind: 'authoritative_rule',
          effectiveDate: '2026-02-29',
          lastVerifiedDate: '2026-12-26',
        }).status,
      ).toBe('invalid_date');
    });
  });

  describe('catalog & record validation', () => {
    it('validates the default catalog with zero errors', () => {
      const catalog = buildDefaultCatalog();
      const result = validateCatalog(catalog);
      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });

    it('rejects records mixing authoritative/editorial flags or inverted dates', () => {
      const badMix = validateSourceRecord({
        id: 'bad-1',
        jurisdiction: 'IN',
        title: 'Mixed record',
        authority: 'Test Authority',
        recordKind: 'authoritative_rule',
        isEditorialExample: true,
        sourceUrl: 'https://dgt.gov.in/',
        publicationDate: '2026-05-01',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-05-02',
      });
      expect(badMix.valid).toBe(false);
      expect(badMix.errors.join(' ')).toContain('isEditorialExample=true');
      expect(badMix.errors.join(' ')).toContain('effectiveDate cannot precede publicationDate');
    });
  });

  describe('conflict detection & filtering', () => {
    it('detects high-severity stipend conflict and track-split info alerts', () => {
      const catalog = buildDefaultCatalog();
      const conflicts = detectConflicts(catalog.authoritativeRecords);
      const stipendConflict = conflicts.find((c) => c.group === 'stipend-notification-basis');
      expect(stipendConflict).toBeDefined();
      expect(stipendConflict.severity).toBe('high');
      expect(stipendConflict.recordIds).toContain('src-stipend-current-basis');
      expect(stipendConflict.recordIds).toContain('src-stipend-legacy-circular');
    });

    it('filters by jurisdiction (state + central baseline), pathway, recordKind, status, and keyword', () => {
      const catalog = buildDefaultCatalog();
      const combined = [...catalog.authoritativeRecords, ...catalog.editorialGuides];

      const mhTrade = filterGuideRecords(combined, {
        jurisdiction: 'MH',
        pathway: 'trade',
        referenceDate: DEFAULT_REFERENCE_DATE,
        staleThresholdDays: DEFAULT_STALE_THRESHOLD_DAYS,
      });
      expect(mhTrade.some((r) => r.jurisdiction === 'MH')).toBe(true);
      expect(mhTrade.some((r) => r.jurisdiction === 'IN')).toBe(true);
      expect(mhTrade.some((r) => r.jurisdiction === 'TN')).toBe(false);
      // State-specific records sorted before central baseline
      expect(mhTrade[0].jurisdiction).toBe('MH');

      const editorialOnly = filterGuideRecords(combined, {
        jurisdiction: 'IN',
        recordKind: 'editorial_example',
      });
      expect(editorialOnly.length).toBeGreaterThan(0);
      expect(editorialOnly.every((r) => r.isEditorialExample)).toBe(true);

      const graduateOnly = filterGuideRecords(combined, {
        jurisdiction: 'IN',
        pathway: 'graduate',
        recordKind: 'authoritative_rule',
      });
      expect(graduateOnly.some((r) => r.id === 'src-nats-portal-workflow')).toBe(true);
      expect(graduateOnly.some((r) => r.id === 'src-naps-portal-workflow')).toBe(false);

      const noHits = filterGuideRecords(combined, { query: 'zzzz-nonexistent-term' });
      expect(noHits).toEqual([]);
    });
  });

  describe('lifecycle scenarios (amendments, transfers, delayed certification)', () => {
    it('evaluates all three scenarios tailored by pathway and jurisdiction', () => {
      const catalog = buildDefaultCatalog();

      const amendment = evaluateLifecycleScenario(catalog, 'contract_amendment', 'trade', 'MH');
      expect(amendment.portalName).toContain('NAPS');
      expect(amendment.grievancePortal).toBe('https://grievanceredressal.dvet.gov.in/');

      const transfer = evaluateLifecycleScenario(catalog, 'training_transfer', 'technician', 'TN');
      expect(transfer.portalName).toContain('NATS 2.0');
      expect(transfer.pathwayNote).toContain('BOAT / BOPT');

      const delayedCert = evaluateLifecycleScenario(
        catalog,
        'delayed_certification',
        'graduate',
        'KA',
      );
      expect(delayedCert.requiredChecks.some((step) => step.includes('CPGRAMS'))).toBe(true);

      expect(evaluateLifecycleScenario(catalog, 'unknown_case')).toBeNull();
    });
  });

  describe('checklist progress, privacy guards & storage', () => {
    it('computes checklist progress accurately including zero-item boundary', () => {
      expect(computeChecklistProgress([], []).percent).toBe(0);
      const items = [
        { id: '1', stage: 'contract' },
        { id: '2', stage: 'contract' },
        { id: '3', stage: 'training' },
        { id: '4', stage: 'completion' },
      ];
      const progress = computeChecklistProgress(items, ['1', '3']);
      expect(progress.completed).toBe(2);
      expect(progress.total).toBe(4);
      expect(progress.percent).toBe(50);
      expect(progress.byStage.contract).toEqual({ total: 2, completed: 1 });
    });

    it('blocks Aadhaar, PAN, IFSC, bank account numbers, OTP/password, and base64 document scans', () => {
      expect(scanProhibitedSensitiveData('ACK-****-42 contract accepted').safe).toBe(true);
      expect(scanProhibitedSensitiveData('Aadhaar 1234 5678 9012').safe).toBe(false);
      expect(scanProhibitedSensitiveData('PAN ABCDE1234F').safe).toBe(false);
      expect(scanProhibitedSensitiveData('IFSC SBIN0001234').safe).toBe(false);
      expect(scanProhibitedSensitiveData('account number: 12345678901').safe).toBe(false);
      expect(scanProhibitedSensitiveData('otp=456789').safe).toBe(false);
      expect(scanProhibitedSensitiveData('data:image/png;base64,AAAA').safe).toBe(false);

      const badEntry = validateAcknowledgementEntry({
        label: 'Stipend follow-up',
        stage: 'training',
        eventDate: '2026-12-20',
        maskedRef: 'SBIN0001234',
      });
      expect(badEntry.valid).toBe(false);

      const goodEntry = validateAcknowledgementEntry({
        label: 'Portal ticket raised',
        stage: 'completion',
        eventDate: '2026-12-20',
        maskedRef: 'TKT-****-88',
        notes: 'Waiting for RDSDE review.',
      });
      expect(goodEntry.valid).toBe(true);
      expect(goodEntry.entry.maskedRef).toBe('TKT-****-88');
    });

    it('persists sanitized state locally, exports JSON, rejects sensitive writes, and clears cleanly', () => {
      clearNavigatorState();
      const saved = saveNavigatorState({
        jurisdiction: 'MH',
        pathway: 'trade',
        language: 'hi',
        checkedMilestones: ['ms-c1'],
        acknowledgements: [
          {
            id: 'e1',
            label: 'Contract accepted',
            stage: 'contract',
            eventDate: '2026-12-10',
            maskedRef: 'ACK-****-12',
            notes: '',
            createdAt: '2026-12-10T10:00:00.000Z',
          },
        ],
      });
      expect(saved.ok).toBe(true);

      const loaded = loadNavigatorState();
      expect(loaded.state.jurisdiction).toBe('MH');
      expect(loaded.state.checkedMilestones).toEqual(['ms-c1']);

      const exported = JSON.parse(exportSanitizedLogJson(loaded.state));
      expect(exported.acknowledgements).toHaveLength(1);
      expect(exported.privacyNotice).toContain('zero bank credentials');

      const blocked = saveNavigatorState({
        ...loaded.state,
        acknowledgements: [{ label: 'Bad', notes: 'password=secret123' }],
      });
      expect(blocked.ok).toBe(false);

      clearNavigatorState();
      expect(loadNavigatorState().state.acknowledgements).toEqual([]);
    });
  });

  describe('loadNavigatorCatalog failure & state handling', () => {
    it('returns ready, empty, stale, error, and unavailable states with recovery info', async () => {
      const defaultRes = await loadNavigatorCatalog();
      expect(defaultRes.state).toBe('stale'); // includes MH stale sample circular
      expect(defaultRes.staleCount).toBeGreaterThan(0);
      expect(defaultRes.conflictCount).toBeGreaterThan(0);

      const emptyRes = await loadNavigatorCatalog({
        fetcher: async () => ({ authoritativeRecords: [], editorialGuides: [] }),
      });
      expect(emptyRes.state).toBe('empty');
      expect(emptyRes.recovery).not.toBeNull();

      const errorRes = await loadNavigatorCatalog({
        fetcher: async () => {
          throw new Error('Unexpected parse error');
        },
      });
      expect(errorRes.state).toBe('error');
      expect(errorRes.recovery.title).toContain('Unable to load');

      const offlineRes = await loadNavigatorCatalog({
        fetcher: async () => {
          throw new Error('Network offline / source unavailable');
        },
      });
      expect(offlineRes.state).toBe('unavailable');
      expect(offlineRes.recovery.title).toContain('unavailable');
    });
  });
});
