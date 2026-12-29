import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  DEFAULT_INTAKE,
  buildCorrectionReportPreview,
  buildDocumentChecklist,
  buildEscalationOptions,
  buildProcessStages,
  enrichSources,
  evaluateSourceFreshness,
  filterSources,
  resolveJurisdictionPlan,
  summarizeIntakeWarnings,
} from './engine.js';

const NOW_MS = Date.parse('2026-12-28T12:00:00Z');

describe('publicEventTrafficDiversionHub engine', () => {
  it('resolves Commissionerate vs District Magistrate tiers accurately', () => {
    const goaPlan = resolveJurisdictionPlan({
      ...DEFAULT_INTAKE,
      geographyProfile: 'goa-north',
      crowdScale: 'medium',
      roadImpact: 'full',
      roadOwner: 'national_highway',
      usesAmplifiedSound: true,
    });
    expect(goaPlan.profile.governanceModel).toBe('district_magistrate');
    expect(goaPlan.applicableTierIds).toEqual(
      expect.arrayContaining(['central', 'state', 'district', 'local']),
    );
    expect(goaPlan.warnings.some((w) => w.id === 'warn-nh')).toBe(true);
    expect(goaPlan.warnings.some((w) => w.id === 'warn-full-closure')).toBe(true);
    expect(goaPlan.warnings.some((w) => w.id === 'warn-sound')).toBe(true);

    const smallLocalPlan = resolveJurisdictionPlan({
      ...DEFAULT_INTAKE,
      geographyProfile: 'delhi',
      crowdScale: 'small',
      roadImpact: 'none',
      roadOwner: 'municipal',
      usesAmplifiedSound: false,
      hasTempStructures: false,
    });
    expect(smallLocalPlan.profile.governanceModel).toBe('commissionerate');
    expect(smallLocalPlan.applicableTierIds).toEqual(['local']);
  });

  it('flags unknown road ownership, past dates, and short lead times', () => {
    const warnings = summarizeIntakeWarnings(
      {
        ...DEFAULT_INTAKE,
        geographyProfile: 'general-india',
        roadOwner: 'unknown',
        eventDate: '2026-12-30',
      },
      { governanceModel: 'varies' },
      NOW_MS,
    );
    expect(warnings.some((w) => w.id === 'warn-unknown-owner')).toBe(true);
    expect(warnings.some((w) => w.id === 'warn-short-lead')).toBe(true);
    expect(warnings.some((w) => w.id === 'warn-general-geo')).toBe(true);

    const pastWarnings = summarizeIntakeWarnings(
      {
        ...DEFAULT_INTAKE,
        eventDate: '2025-01-01',
      },
      { governanceModel: 'commissionerate' },
      NOW_MS,
    );
    expect(pastWarnings.some((w) => w.id === 'warn-past-date')).toBe(true);
  });

  it('evaluates freshness states transparently and escalates stale verified records', () => {
    const fresh = evaluateSourceFreshness(
      {
        id: 'src-fresh',
        title: 'Fresh Source',
        authority: 'Delhi Police',
        tier: 'state',
        geography: 'Delhi',
        ruleVersion: 'v1',
        sourceUrl: 'https://delhipolice.gov.in/',
        lastVerifiedAt: '2026-12-20',
        maxAgeDays: 90,
        freshnessState: 'verified',
        dataKind: 'official_reference',
      },
      NOW_MS,
    );
    expect(fresh.effectiveState).toBe('verified');
    expect(fresh.withholdOperationalReliance).toBe(false);

    const stale = evaluateSourceFreshness(
      {
        id: 'src-stale',
        title: 'Stale Source',
        authority: 'MCD',
        tier: 'local',
        geography: 'Delhi',
        ruleVersion: 'v1',
        sourceUrl: 'https://mcdonline.nic.in/',
        lastVerifiedAt: '2026-01-01',
        maxAgeDays: 90,
        freshnessState: 'verified',
        dataKind: 'official_reference',
      },
      NOW_MS,
    );
    expect(stale.effectiveState).toBe('outdated');
    expect(stale.withholdOperationalReliance).toBe(true);

    const futureDate = evaluateSourceFreshness(
      {
        id: 'src-future',
        title: 'Future Timestamp Source',
        authority: 'MCD',
        tier: 'local',
        geography: 'Delhi',
        ruleVersion: 'v1',
        sourceUrl: 'https://mcdonline.nic.in/',
        lastVerifiedAt: '2027-06-01',
        maxAgeDays: 90,
        freshnessState: 'verified',
        dataKind: 'official_reference',
      },
      NOW_MS,
    );
    expect(futureDate.effectiveState).toBe('conflicting');
    expect(futureDate.withholdOperationalReliance).toBe(true);

    const malformed = evaluateSourceFreshness({ id: 'bad' }, NOW_MS);
    expect(malformed.effectiveState).toBe('incomplete');
    expect(malformed.withholdOperationalReliance).toBe(true);
  });

  it('filters catalog sources by tier, geography, freshness, scenario, and query', () => {
    const enriched = enrichSources(OFFICIAL_SOURCES, NOW_MS);
    expect(filterSources(enriched, { scenario: 'empty_state' })).toEqual([]);
    expect(
      filterSources(enriched, { scenario: 'conflict_focus' }).every(
        (s) => s.freshness.effectiveState === 'conflicting',
      ),
    ).toBe(true);
    expect(
      filterSources(enriched, { scenario: 'outdated_unavailable' }).every((s) =>
        ['outdated', 'unavailable', 'incomplete'].includes(s.freshness.effectiveState),
      ),
    ).toBe(true);

    const goaDistrict = filterSources(enriched, {
      tier: 'district',
      geographyProfile: 'goa-north',
      query: 'triathlon',
    });
    expect(goaDistrict).toHaveLength(1);
    expect(goaDistrict[0].id).toBe('district-north-goa-triathlon');
    expect(goaDistrict[0].freshness.effectiveState).toBe('outdated');
  });

  it('tailors document checklist, process stages, and escalation options', () => {
    const minimalChecklist = buildDocumentChecklist(DEFAULT_INTAKE);
    expect(minimalChecklist.some((d) => d.id === 'doc-nh-coordination')).toBe(false);
    expect(minimalChecklist.some((d) => d.id === 'doc-diversion-proposal')).toBe(false);

    const fullIntake = {
      ...DEFAULT_INTAKE,
      crowdScale: 'large',
      roadImpact: 'full',
      roadOwner: 'national_highway',
      usesAmplifiedSound: true,
      hasTempStructures: true,
    };
    const fullChecklist = buildDocumentChecklist(fullIntake);
    expect(fullChecklist.some((d) => d.id === 'doc-nh-coordination')).toBe(true);
    expect(fullChecklist.some((d) => d.id === 'doc-diversion-proposal')).toBe(true);
    expect(fullChecklist.some((d) => d.id === 'doc-sound-undertaking')).toBe(true);
    expect(fullChecklist.some((d) => d.id === 'doc-fire-structure')).toBe(true);
    expect(fullChecklist.some((d) => d.id === 'doc-crowd-medical')).toBe(true);

    const stages = buildProcessStages(fullIntake);
    expect(stages.find((s) => s.id === 'stage-multi-agency').tailoredNotes.length).toBeGreaterThanOrEqual(2);
    expect(stages.find((s) => s.id === 'stage-order-issued').tailoredNotes.length).toBe(1);

    const escalations = buildEscalationOptions(fullIntake);
    expect(escalations.find((e) => e.id === 'esc-emergency').highlighted).toBe(true);
    expect(escalations.find((e) => e.id === 'esc-senior-officer').highlighted).toBe(true);
  });

  it('builds redacted local correction previews and blocks disallowed upload keys', () => {
    const blocked = buildCorrectionReportPreview({
      issueType: 'broken_link',
      tier: 'district',
      geography: 'North Goa',
      officialUrl: 'https://dip.goa.gov.in/road-closure-for-triathlon-event/',
      summary: 'Official circular link returns 404 during review.',
      file: { name: 'secret.pdf' },
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errors.uploads).toContain('blocked');

    const built = buildCorrectionReportPreview({
      issueType: 'outdated_rule',
      tier: 'state',
      geography: 'Goa',
      officialUrl: 'https://www.goa.gov.in/department/goa-police/',
      summary:
        'Call 9876543210 or email test@example.com about PRM-2026-12345 for vehicle MH12AB1234.',
    });
    expect(built.ok).toBe(true);
    expect(built.preview).not.toContain('9876543210');
    expect(built.preview).not.toContain('test@example.com');
    expect(built.preview).not.toContain('PRM-2026-12345');
    expect(built.preview).not.toContain('MH12AB1234');
    expect(built.findings).toEqual(
      expect.arrayContaining(['personal_identifier', 'vehicle_reg', 'permit_ref']),
    );
  });
});
