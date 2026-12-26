import { describe, expect, it } from 'vitest';
import {
  CUSTOMS_NOTICES,
  INLAND_PORT_FACILITIES,
  INLAND_PORT_SCHEMA_VERSION,
  OFFICIAL_PORTAL_SOURCES,
} from '../data/inlandPortCustomsData.js';
import {
  assessSourceFreshness,
  buildEnquiryPreparationTemplate,
  buildPrintableChecklistText,
  detectConfidentialTradeOrPII,
  evaluateLinkHealth,
  evaluateNoticeLifecycle,
  filterFacilities,
  filterNotices,
  findOverlappingJurisdictions,
  flagBrokenAndSupersededNotices,
  isValidHttpsUrl,
  isValidIsoDate,
  loadInlandPortDirectorySnapshot,
  parseAndValidateNoticeFeed,
  redactTradeAndPII,
  validateEnquiryDraft,
  validateFacilityRecord,
  validateNoticeRecord,
  validateSourceRecord,
} from './inlandPortCustomsService.js';

describe('inlandPortCustomsService (#6227)', () => {
  describe('seed data integrity and validation', () => {
    it('validates all bundled official portal sources', () => {
      for (const source of OFFICIAL_PORTAL_SOURCES) {
        expect(validateSourceRecord(source), source.id).toEqual([]);
        expect(source.canonicalUrl).toMatch(/^https:\/\//);
      }
    });

    it('validates all bundled inland port facilities and forbids non-authority listings', () => {
      for (const facility of INLAND_PORT_FACILITIES) {
        expect(validateFacilityRecord(facility), facility.id).toEqual([]);
        expect(facility.entityKind).toBe('customs-authority');
        expect(facility.operatingHours).toBeNull();
        expect(facility.contactPhone).toBeNull();
      }
      const badBroker = { ...INLAND_PORT_FACILITIES[0], entityKind: 'private-broker' };
      expect(validateFacilityRecord(badBroker)).toContain('Facility directory accepts official customs authority entries only.');
    });

    it('validates all bundled notices and rejects malformed feed records', () => {
      for (const notice of CUSTOMS_NOTICES) {
        expect(validateNoticeRecord(notice), notice.id).toEqual([]);
      }
      const feed = parseAndValidateNoticeFeed([
        CUSTOMS_NOTICES[0],
        { id: 'broken-item', schemaVersion: INLAND_PORT_SCHEMA_VERSION, title: '', officialSourceUrl: 'http://insecure.example' },
      ]);
      expect(feed.valid).toHaveLength(1);
      expect(feed.rejected).toHaveLength(1);
      expect(feed.rejected[0].id).toBe('broken-item');
      expect(parseAndValidateNoticeFeed('not-an-array').rejected).toHaveLength(1);
    });
  });

  describe('date and URL helpers', () => {
    it('validates ISO calendar dates strictly including leap years', () => {
      expect(isValidIsoDate('2026-12-26')).toBe(true);
      expect(isValidIsoDate('2024-02-29')).toBe(true);
      expect(isValidIsoDate('2026-02-29')).toBe(false);
      expect(isValidIsoDate('2026-13-01')).toBe(false);
      expect(isValidIsoDate('26-12-2026')).toBe(false);
    });

    it('accepts only HTTPS official URLs', () => {
      expect(isValidHttpsUrl('https://www.cbic.gov.in/')).toBe(true);
      expect(isValidHttpsUrl('http://www.cbic.gov.in/')).toBe(false);
      expect(isValidHttpsUrl('not a url')).toBe(false);
    });
  });

  describe('source freshness thresholds', () => {
    it('classifies current, due-soon, stale, future-dated, and unknown dates', () => {
      expect(assessSourceFreshness('2026-12-20', '2026-12-26').state).toBe('current-review');
      expect(assessSourceFreshness('2026-10-20', '2026-12-26').state).toBe('due-soon');
      expect(assessSourceFreshness('2026-09-15', '2026-12-26').state).toBe('stale');
      expect(assessSourceFreshness('2026-09-15', '2026-12-26').needsReview).toBe(true);
      expect(assessSourceFreshness('2027-01-10', '2026-12-26').state).toBe('future-dated');
      expect(assessSourceFreshness(null, '2026-12-26').state).toBe('unknown');
    });
  });

  describe('overlapping jurisdictions and filtering', () => {
    it('detects overlapping jurisdictions for Delhi-NCR symmetrically', () => {
      const delhiOverlaps = findOverlappingJurisdictions('delhi-ncr').map((j) => j.id);
      expect(delhiOverlaps).toContain('india-central');
      expect(delhiOverlaps).toContain('haryana-ncr-border');

      const haryanaOverlaps = findOverlappingJurisdictions('haryana-ncr-border').map((j) => j.id);
      expect(haryanaOverlaps).toContain('delhi-ncr');
    });

    it('includes or excludes overlapping port facilities based on toggle', () => {
      const withOverlap = filterFacilities({ jurisdictionId: 'delhi-ncr', includeOverlapping: true });
      const withoutOverlap = filterFacilities({ jurisdictionId: 'delhi-ncr', includeOverlapping: false });

      expect(withOverlap.some((f) => f.id === 'ncr-haryana-icd-catchment')).toBe(true);
      expect(withOverlap.some((f) => f.id === 'icegate-central-helpdesk')).toBe(true);
      expect(withoutOverlap.every((f) => f.jurisdictionId === 'delhi-ncr')).toBe(true);
    });

    it('filters facilities by type and search query', () => {
      expect(filterFacilities({ facilityType: 'tsk' }).map((f) => f.id)).toEqual(['ahmedabad-tsk-directory']);
      expect(filterFacilities({ query: 'Whitefield' }).map((f) => f.id)).toEqual(['icd-whitefield-bengaluru']);
      expect(filterFacilities({ query: 'nonexistent-icd-xyz' })).toEqual([]);
    });
  });

  describe('staged effective dates, amendments, supersession, and link flags', () => {
    const stagedNotice = CUSTOMS_NOTICES.find((n) => n.id === 'delhi-ncr-staged-filing-advisory');

    it('evaluates staged effective-date boundaries accurately', () => {
      const before = evaluateNoticeLifecycle(stagedNotice, '2026-10-31');
      expect(before.status).toBe('upcoming');
      expect(before.activeStages).toHaveLength(0);
      expect(before.upcomingStages).toHaveLength(2);

      const phase1 = evaluateNoticeLifecycle(stagedNotice, '2026-11-01');
      expect(phase1.status).toBe('staged-partial');
      expect(phase1.activeStages).toHaveLength(1);
      expect(phase1.upcomingStages).toHaveLength(1);

      const allActive = evaluateNoticeLifecycle(stagedNotice, '2027-02-01');
      expect(allActive.status).toBe('active');
      expect(allActive.activeStages).toHaveLength(2);
      expect(allActive.upcomingStages).toHaveLength(0);
    });

    it('evaluates superseded, amended, expired, and invalid-date records', () => {
      const superseded = CUSTOMS_NOTICES.find((n) => n.id === 'jnch-legacy-notice-superseded');
      expect(evaluateNoticeLifecycle(superseded, '2026-12-26').status).toBe('superseded');
      expect(evaluateNoticeLifecycle(superseded, '2026-12-26').supersededBy).toBe('cbic-turant-customs-framework');

      const amended = CUSTOMS_NOTICES.find((n) => n.id === 'cbic-turant-customs-framework');
      expect(evaluateNoticeLifecycle(amended, '2026-12-26').status).toBe('amended');

      expect(evaluateNoticeLifecycle({ effectiveDate: '2026-01-01', expiresAt: '2026-03-01' }, '2026-03-02').status).toBe('expired');
      expect(evaluateNoticeLifecycle({ effectiveDate: 'bad-date' }, '2026-12-26').status).toBe('invalid-date');
    });

    it('flags broken circular links, unavailable sources, superseded notices, and stale records', () => {
      const flags = flagBrokenAndSupersededNotices(CUSTOMS_NOTICES, '2026-12-26');
      expect(flags.brokenLinks.map((x) => x.id)).toContain('gujarat-broken-circular-link-example');
      expect(flags.unavailableSources.map((x) => x.id)).toContain('bengaluru-unavailable-source-example');
      expect(flags.supersededNotices.map((x) => x.id)).toContain('jnch-legacy-notice-superseded');
      expect(flags.staleNotices.map((x) => x.id)).toContain('delhi-ncr-staged-filing-advisory');

      const broken = evaluateLinkHealth(CUSTOMS_NOTICES.find((n) => n.id === 'gujarat-broken-circular-link-example'));
      expect(broken.isFlagged).toBe(true);
      expect(broken.recoveryUrl).toBe('https://gujaratcustoms.gov.in/');

      const flaggedOnly = filterNotices({ flaggedOnly: true, asOf: '2026-12-26' });
      expect(flaggedOnly.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('privacy, shipment identifiers, enquiry template, and printable checklist', () => {
    it('detects and redacts shipment IDs, commercial IDs, GSTIN, IEC, credentials, and PII', () => {
      const samples = [
        'Container ABCD1234567 delayed',
        'Bill of Entry BOE-1234567 query',
        'Shipping Bill SB 9876543 pending',
        'GSTIN 27ABCDE1234F1Z5 check',
        'IEC-AB12345678 verification',
        'Invoice INV-2026-99881 attached',
        'AWB123456789 status',
        'Share OTP for login',
      ];
      for (const sample of samples) {
        expect(detectConfidentialTradeOrPII(sample).detected, sample).toBe(true);
      }
      const redacted = redactTradeAndPII('Check BOE-1234567 container ABCD1234567 and email test@example.com');
      expect(redacted).not.toContain('BOE-1234567');
      expect(redacted).not.toContain('ABCD1234567');
      expect(redacted).not.toContain('test@example.com');
    });

    it('validates enquiry drafts and blocks sensitive trade/PII values', () => {
      expect(validateEnquiryDraft({}).valid).toBe(false);

      const blocked = validateEnquiryDraft({
        jurisdictionId: 'delhi-ncr',
        serviceCategory: 'import-clearance',
        subject: 'Question on BOE-1234567',
        question: 'Please confirm published TSK desk timing for document checks.',
      });
      expect(blocked.valid).toBe(false);
      expect(blocked.sensitiveContentDetected).toBe(true);

      const built = buildEnquiryPreparationTemplate({
        jurisdictionId: 'delhi-ncr',
        serviceCategory: 'document-verification',
        subject: 'Confirm TSK counter timings',
        question: 'Where can small traders verify active TSK document verification hours for Delhi-NCR?',
        checklist: [{ id: 'tsk-counter', label: 'Confirm TSK location', checked: true }],
      }, '2026-12-26');
      expect(built.ok).toBe(true);
      expect(built.text).toContain('NOT filed, verified, or transmitted');
      expect(built.text).toContain('Overlapping jurisdiction note');
      expect(built.text).toContain('https://www.cbic.gov.in/');
    });

    it('generates a printable checklist keeping private agents separate', () => {
      const text = buildPrintableChecklistText({
        serviceCategory: 'import-clearance',
        jurisdictionId: 'gujarat-ahmedabad',
        checkedMap: { 'imp-cip': true },
        asOf: '2026-12-26',
      });
      expect(text).toContain('[x]');
      expect(text).toContain('PRIVATE CLEARING AGENTS (SEPARATE)');
      expect(text).toContain('https://gujaratcustoms.gov.in/');
    });
  });

  describe('async directory snapshot states', () => {
    it('handles error, unavailable-source, empty, stale, and ready states', async () => {
      const errored = await loadInlandPortDirectorySnapshot({
        fetcher: async () => { throw new Error('Network timeout'); },
      });
      expect(errored.status).toBe('error');
      expect(errored.recoveryGuidance).toContain('cbic.gov.in');

      const unavailable = await loadInlandPortDirectorySnapshot({
        fetcher: async () => ({ sourceUnavailable: true }),
      });
      expect(unavailable.status).toBe('unavailable-source');

      const empty = await loadInlandPortDirectorySnapshot({
        fetcher: async () => ({ facilities: [], notices: [], sources: OFFICIAL_PORTAL_SOURCES }),
      });
      expect(empty.status).toBe('empty');

      const defaultSnapshot = await loadInlandPortDirectorySnapshot({ asOf: '2026-12-26' });
      expect(defaultSnapshot.status).toBe('stale');
      expect(defaultSnapshot.flags.staleNotices.length).toBeGreaterThan(0);

      const freshSnapshot = await loadInlandPortDirectorySnapshot({
        asOf: '2026-12-26',
        fetcher: async () => ({
          facilities: [INLAND_PORT_FACILITIES[0]],
          notices: [CUSTOMS_NOTICES[1]],
          sources: [OFFICIAL_PORTAL_SOURCES[0]],
        }),
      });
      expect(freshSnapshot.status).toBe('ready');
    });
  });
});
