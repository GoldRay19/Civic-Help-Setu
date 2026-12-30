import { describe, expect, it } from 'vitest';
import {
  ACCESSIBLE_CONTACTS,
  APPOINTMENT_CHECKLIST,
  FACILITY_DIRECTORY,
} from './catalog.js';
import {
  buildPlainLanguageSummary,
  calculateChecklistProgress,
  evaluateSourceFreshness,
  filterDirectoryEntries,
  parseStrictIsoDate,
  resolveReferralPathway,
  validateFacilityCheckDraft,
} from './engine.js';
import { isSafeOfficialUrl, sanitizeTelHref } from './privacy.js';

describe('catalog integrity', () => {
  it('has unique IDs, allowlisted URLs on verified entries, and null URLs on unavailable entries', () => {
    const ids = FACILITY_DIRECTORY.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const entry of FACILITY_DIRECTORY) {
      expect(entry.jurisdictionLabel.length).toBeGreaterThan(0);
      if (entry.channelType === 'unavailable_placeholder') {
        expect(entry.sourceUrl).toBeNull();
        expect(entry.lastVerifiedDate).toBeNull();
        expect(entry.explicitStatus).toBe('unavailable');
      } else {
        expect(isSafeOfficialUrl(entry.sourceUrl)).toBe(true);
        expect(parseStrictIsoDate(entry.lastVerifiedDate)).not.toBeNull();
      }
    }

    for (const contact of ACCESSIBLE_CONTACTS) {
      expect(sanitizeTelHref(contact.number)).toMatch(/^tel:\d+$/);
      expect(parseStrictIsoDate(contact.lastVerifiedDate)).not.toBeNull();
    }
  });
});

describe('parseStrictIsoDate', () => {
  it('accepts real calendar dates including leap days and rejects invalid rollovers', () => {
    expect(parseStrictIsoDate('2026-12-30')).not.toBeNull();
    expect(parseStrictIsoDate('2024-02-29')).not.toBeNull();
    expect(parseStrictIsoDate('2026-02-29')).toBeNull();
    expect(parseStrictIsoDate('2026-02-30')).toBeNull();
    expect(parseStrictIsoDate('2026-13-01')).toBeNull();
    expect(parseStrictIsoDate('30-12-2026')).toBeNull();
    expect(parseStrictIsoDate('')).toBeNull();
  });
});

describe('evaluateSourceFreshness', () => {
  it('classifies fresh, aging, stale, future-dated, unverified, unavailable, and superseded accurately', () => {
    expect(evaluateSourceFreshness('2026-12-30', '2026-12-30').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-10-01', '2026-12-30').status).toBe('fresh'); // 90 days
    expect(evaluateSourceFreshness('2026-09-30', '2026-12-30').status).toBe('aging'); // 91 days
    expect(evaluateSourceFreshness('2026-07-03', '2026-12-30').status).toBe('aging'); // 180 days
    expect(evaluateSourceFreshness('2026-07-02', '2026-12-30').status).toBe('stale'); // 181 days
    expect(evaluateSourceFreshness('2027-01-05', '2026-12-30').status).toBe('future_dated');
    expect(evaluateSourceFreshness('2026-02-30', '2026-12-30').status).toBe('unverified');
    expect(evaluateSourceFreshness(null, '2026-12-30', 'unavailable').status).toBe('unavailable');
    expect(evaluateSourceFreshness('2026-12-30', '2026-12-30', 'superseded').status).toBe(
      'superseded',
    );
  });
});

describe('filterDirectoryEntries', () => {
  it('filters by jurisdiction, stage, channel, freshness, and query', () => {
    const keralaBooking = filterDirectoryEntries(FACILITY_DIRECTORY, {
      jurisdictionId: 'kerala',
      channelType: 'appointment_portal',
    });
    expect(keralaBooking.items.map((i) => i.id)).toEqual(['kerala-ehealth']);

    const gapsOnly = filterDirectoryEntries(FACILITY_DIRECTORY, {
      freshnessFilter: 'unavailable',
    });
    expect(gapsOnly.items.length).toBeGreaterThanOrEqual(2);
    expect(gapsOnly.hasUnavailableOrGap).toBe(true);

    const search = filterDirectoryEntries(FACILITY_DIRECTORY, { query: 'PMSMA' });
    expect(search.items.map((i) => i.id)).toEqual(['myscheme-pmsma']);
  });

  it('returns fallback notices for unverified states, ULB, central autonomous, and empty results', () => {
    const other = filterDirectoryEntries(FACILITY_DIRECTORY, {
      jurisdictionId: 'other_state_unverified',
    });
    expect(other.usedJurisdictionFallback).toBe(true);
    expect(other.notice).toContain('not yet verified');
    expect(other.items.some((i) => i.id === 'gap-other-states')).toBe(true);

    const ulb = filterDirectoryEntries(FACILITY_DIRECTORY, {
      jurisdictionId: 'municipal_ulb',
    });
    expect(ulb.usedJurisdictionFallback).toBe(true);
    expect(ulb.notice).toContain('Municipal/ULB');

    const empty = filterDirectoryEntries(FACILITY_DIRECTORY, {
      query: 'nonexistent-hospital-xyz-999',
    });
    expect(empty.totalMatched).toBe(0);
    expect(empty.notice).toContain('No verified entries match');
  });

  it('blocks unsafe URLs even if passed via custom directory entries', () => {
    const result = filterDirectoryEntries([
      {
        id: 'unsafe-sample',
        title: 'Unsafe sample',
        authority: 'Unknown',
        jurisdictionId: 'national',
        jurisdictionLabel: 'Test',
        hostTypeLabel: 'Test',
        channelType: 'appointment_portal',
        careStages: ['routine_anc'],
        sourceUrl: 'https://evil.example/ors.gov.in',
        lastVerifiedDate: '2026-12-30',
        plainSummary: 'Should be blocked.',
      },
    ]);
    expect(result.items[0].safeSourceUrl).toBeNull();
    expect(result.items[0].hasBlockedUnsafeUrl).toBe(true);
    expect(result.items[0].freshness.status).toBe('unavailable');
  });
});

describe('resolveReferralPathway', () => {
  it('flags emergencies and returns ownership caveats and starting tier', () => {
    const emergency = resolveReferralPathway({
      careStage: 'emergency_labour',
      jurisdictionId: 'central_autonomous',
      currentFacilityLevel: 'chc_fru',
    });
    expect(emergency.isEmergency).toBe(true);
    expect(emergency.pathwaySummary).toContain('112 / 108');
    expect(emergency.ownershipCaveat).toContain('CPGRAMS');
    expect(emergency.fruSignalFunctions).toHaveLength(9);
    expect(emergency.tiers[1].isCurrentStart).toBe(true);
  });
});

describe('validateFacilityCheckDraft', () => {
  it('accepts clean optional input and warns on stale dates or unsupported guarantees', () => {
    const res = validateFacilityCheckDraft(
      {
        facilityLabel: 'District Hospital Helpdesk',
        dateChecked: '2026-01-15',
        notes: 'Published notice claims guaranteed bed for walk-ins.',
      },
      '2026-12-30',
    );
    expect(res.valid).toBe(true);
    expect(res.dateFreshness.status).toBe('stale');
    expect(res.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects invalid dates, oversized text, and sensitive identifiers', () => {
    const bad = validateFacilityCheckDraft(
      {
        facilityLabel: 'A'.repeat(101),
        dateChecked: '2026-02-30',
        notes: `ABHA 12-3456-7890-1234 ${'x'.repeat(400)}`,
      },
      '2026-12-30',
    );
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('checklist progress and summary builder', () => {
  it('computes deduplicated valid progress and avoids division by zero', () => {
    expect(calculateChecklistProgress([], [])).toEqual({
      completed: 0,
      total: 0,
      percent: 0,
    });
    expect(
      calculateChecklistProgress(
        ['chk-emergency-plan', 'chk-emergency-plan', 'unknown-id'],
        APPOINTMENT_CHECKLIST,
      ),
    ).toEqual({
      completed: 1,
      total: APPOINTMENT_CHECKLIST.length,
      percent: Math.round((1 / APPOINTMENT_CHECKLIST.length) * 100),
    });
  });

  it('builds a redacted plain-text brief with fallback guidance', () => {
    const summary = buildPlainLanguageSummary({
      jurisdictionLabel: 'Kerala',
      sourceStatusLabel: 'Portal failed to load',
      facilityLabel: 'Clinic desk',
      dateChecked: '2026-01-01',
      notes: 'Contact 9876543210 if needed',
      directoryItems: filterDirectoryEntries(FACILITY_DIRECTORY, { jurisdictionId: 'kerala' })
        .items,
      referenceDate: '2026-12-30',
    });
    expect(summary).toContain('NOT a government portal');
    expect(summary).toContain('112:');
    expect(summary).toContain('https://ehealth.kerala.gov.in/');
    expect(summary).toContain('Outdated (> 180 days)');
    expect(summary).not.toContain('9876543210');
    expect(summary).toContain('[REDACTED-PHONE]');
    expect(summary).toContain('FALLBACK STEPS');
  });
});
