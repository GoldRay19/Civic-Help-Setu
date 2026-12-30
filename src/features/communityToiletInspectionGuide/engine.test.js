import { describe, it, expect } from 'vitest';
import {
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildPrivacySafeDraft,
  detectSensitiveCategories,
  evaluateFreshness,
  getAuditedSources,
  getDaysSince,
  redactComplaintText,
  resolveResponsibleChannel,
  validateInspectionInput,
} from './engine.js';

describe('communityToiletInspectionGuide catalog & sources', () => {
  it('uses only valid https .gov.in or .nic.in official source URLs with verification dates', () => {
    OFFICIAL_SOURCES.forEach((src) => {
      expect(src.sourceUrl.startsWith('https://')).toBe(true);
      const hostname = new URL(src.sourceUrl).hostname;
      expect(hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in')).toBe(true);
      expect(src.geography.length).toBeGreaterThan(2);
      expect(src.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });

  it('uses valid official portal URLs across all jurisdiction profiles', () => {
    JURISDICTION_PROFILES.forEach((profile) => {
      expect(profile.portalUrl.startsWith('https://')).toBe(true);
      const hostname = new URL(profile.portalUrl).hostname;
      expect(hostname.endsWith('.gov.in') || hostname.endsWith('.nic.in')).toBe(true);
    });
  });
});

describe('freshness evaluation', () => {
  it('computes exact day offsets and rejects invalid calendar dates', () => {
    expect(getDaysSince('2026-12-28', '2026-12-30')).toBe(2);
    expect(getDaysSince('2026-04-10', '2026-12-30')).toBe(264);
    expect(getDaysSince('2026-02-31', '2026-12-30')).toBeNull();
    expect(getDaysSince('not-a-date', '2026-12-30')).toBeNull();
  });

  it('flags outdated, conflicting, unavailable, incomplete, and future-dated records', () => {
    expect(
      evaluateFreshness({ declaredStatus: 'verified', lastVerifiedAt: '2026-12-28' }).status
    ).toBe('verified');
    expect(
      evaluateFreshness({ declaredStatus: 'verified', lastVerifiedAt: '2026-04-10' }).status
    ).toBe('outdated');
    expect(
      evaluateFreshness({ declaredStatus: 'conflicting', lastVerifiedAt: '2026-12-28' }).status
    ).toBe('conflicting');
    expect(
      evaluateFreshness({ declaredStatus: 'unavailable', lastVerifiedAt: '2026-12-28' }).status
    ).toBe('unavailable');
    expect(
      evaluateFreshness({ declaredStatus: 'incomplete', lastVerifiedAt: '2026-12-28' }).status
    ).toBe('incomplete');
    expect(
      evaluateFreshness({ declaredStatus: 'verified', lastVerifiedAt: '2027-01-05' }).status
    ).toBe('unavailable');
    expect(evaluateFreshness(null).status).toBe('unavailable');
  });

  it('filters audited sources by tier and review state', () => {
    const cityReview = getAuditedSources({ tier: 'city', freshness: 'needs_review' });
    expect(cityReview.map((s) => s.id)).toEqual(
      expect.arrayContaining(['src_ghmc_outdated', 'src_gcc_conflict', 'src_local_contractor'])
    );
    expect(getAuditedSources({ tier: 'state', freshness: 'needs_review' })).toHaveLength(0);
  });
});

describe('channel resolution', () => {
  it('routes municipal blocks to the selected ULB and hides helplines on outdated profiles', () => {
    const bmc = resolveResponsibleChannel({
      jurisdictionId: 'mumbai_bmc',
      facilityTypeId: 'community_toilet',
      boardStatusId: 'missing_or_blank',
      selectedCategoryIds: ['water_sanitation'],
    });
    expect(bmc.primaryAuthority).toContain('BMC');
    expect(bmc.helpline).toBe('1916');
    expect(bmc.contractorNote).toContain('[UNAVAILABLE]');

    const ghmc = resolveResponsibleChannel({
      jurisdictionId: 'hyderabad_ghmc',
      facilityTypeId: 'public_toilet',
      boardStatusId: 'unsure',
      selectedCategoryIds: ['cleanliness_waste'],
    });
    expect(ghmc.freshness.status).toBe('outdated');
    expect(ghmc.helpline).toBeNull();
    expect(ghmc.notices.some((n) => n.text.includes('[OUTDATED]'))).toBe(true);
  });

  it('routes non-municipal facilities away from municipal corporations and flags safety hazards', () => {
    const transit = resolveResponsibleChannel({
      jurisdictionId: 'mumbai_bmc',
      facilityTypeId: 'transit_or_other',
      boardStatusId: 'unsure',
      selectedCategoryIds: ['structural_safety', 'accessibility'],
    });
    expect(transit.isNonMunicipal).toBe(true);
    expect(transit.helpline).toBeNull();
    expect(transit.primaryPortalUrl).toBe('https://pgportal.gov.in/');
    expect(transit.linkedSources.some((s) => s.id === 'src_railways')).toBe(true);
    expect(transit.linkedSources.some((s) => s.id === 'src_depwd')).toBe(true);
    expect(transit.hasHighUrgencyIssue).toBe(true);
  });

  it('flags conflicting notices and unlisted city baselines cleanly', () => {
    const gcc = resolveResponsibleChannel({ jurisdictionId: 'chennai_gcc' });
    expect(gcc.freshness.status).toBe('conflicting');
    expect(gcc.notices.some((n) => n.text.includes('[CONFLICTING]'))).toBe(true);

    const other = resolveResponsibleChannel({ jurisdictionId: 'other_city' });
    expect(other.freshness.status).toBe('unavailable');
    expect(other.helpline).toBeNull();
  });
});

describe('privacy redaction and validation', () => {
  it('redacts sensitive identifiers from free text without stripping plain observations', () => {
    const raw =
      'Tap broken near gate. Call 9876543210, email citizen@example.com, Aadhaar 2345 6789 0123, PAN ABCDE1234F, OTP 4829, ticket: BMC-9921, name: Ramesh Kumar, UPI ramesh@upi. Water leaking.';
    const redacted = redactComplaintText(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('citizen@example.com');
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('4829');
    expect(redacted).not.toContain('BMC-9921');
    expect(redacted).not.toContain('Ramesh Kumar');
    expect(redacted).not.toContain('ramesh@upi');
    expect(redacted).toContain('Tap broken near gate.');
    expect(redacted).toContain('Water leaking.');

    const detected = detectSensitiveCategories(raw);
    expect(detected.length).toBeGreaterThanOrEqual(5);
  });

  it('validates required fields, unlisted city names, and future/invalid dates', () => {
    const invalid = validateInspectionInput({
      jurisdictionId: 'other_city',
      selectedCategoryIds: [],
      cityName: '',
      wardOrLocality: '',
      landmark: 'ab',
      observedDate: '2027-01-01',
    });
    expect(invalid.isValid).toBe(false);
    expect(invalid.errors.selectedCategoryIds).toBeTruthy();
    expect(invalid.errors.cityName).toBeTruthy();
    expect(invalid.errors.wardOrLocality).toBeTruthy();
    expect(invalid.errors.landmark).toBeTruthy();
    expect(invalid.errors.observedDate).toContain(GUIDE_META.referenceDate);

    const valid = validateInspectionInput({
      jurisdictionId: 'pune_pmc',
      selectedCategoryIds: ['water_sanitation'],
      wardOrLocality: 'Ward 12',
      landmark: 'Near Shivajinagar bus stop',
      observedDate: '2026-12-29',
    });
    expect(valid.isValid).toBe(true);
  });

  it('builds a privacy-safe draft with redacted notes and accessibility guidance', () => {
    const res = buildPrivacySafeDraft({
      jurisdictionId: 'bengaluru_bbmp',
      facilityTypeId: 'community_toilet',
      boardStatusId: 'missing_or_blank',
      selectedCategoryIds: ['accessibility', 'water_sanitation'],
      flaggedPromptIds: ['ac_stall_unlocked'],
      wardOrLocality: 'Ward 88',
      landmark: 'Opposite City Market Gate',
      observedDate: '2026-12-29',
      hasPriorComplaint: true,
      notes: 'Accessible stall locked. Caretaker phone 9988776655.',
    });
    expect(res.ok).toBe(true);
    expect(res.draftText).toContain('BBMP');
    expect(res.draftText).toContain('Accessible cubicle unlocked');
    expect(res.draftText).toContain('RPwD Act, 2016');
    expect(res.draftText).not.toContain('9988776655');
    expect(res.redactedCategories).toContain('Phone number');
  });
});
