import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AS_OF_DATE,
  DEMO_PARK_REGISTER_RECORDS,
  JURISDICTION_RULES,
  OFFICIAL_SOURCES,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  buildDocumentChecklist,
  buildEscalationPathways,
  buildRedactedExportSummary,
  daysSinceDate,
  evaluateSourceFreshness,
  filterRegisterRecords,
  groupRulesByTier,
  resolveJurisdictionWorkflow,
  summarizeRegisterHealth,
} from './engine.js';

describe('publicParkTreeCensusBiodiversityRegister engine', () => {
  it('computes calendar day differences accurately and rejects invalid dates', () => {
    expect(daysSinceDate('2026-12-27', '2026-12-28')).toBe(1);
    expect(daysSinceDate('2026-06-01', '2026-12-28')).toBe(210);
    expect(daysSinceDate('2026-02-30', '2026-12-28')).toBeNull();
    expect(daysSinceDate('', '2026-12-28')).toBeNull();
  });

  it('flags stale, incomplete, conflicting, unavailable, and superseded records transparently', () => {
    const staleRecord = DEMO_PARK_REGISTER_RECORDS.find((r) => r.id === 'demo-park-dl-02');
    const stale = evaluateSourceFreshness(staleRecord, DEFAULT_AS_OF_DATE);
    expect(stale.effectiveStatus).toBe('stale');
    expect(stale.isStale).toBe(true);
    expect(stale.daysOld).toBeGreaterThan(STALE_AFTER_DAYS);

    const conflicting = evaluateSourceFreshness(
      DEMO_PARK_REGISTER_RECORDS.find((r) => r.id === 'demo-park-ka-03'),
      DEFAULT_AS_OF_DATE,
    );
    expect(conflicting.effectiveStatus).toBe('conflicting');

    const incomplete = evaluateSourceFreshness(
      DEMO_PARK_REGISTER_RECORDS.find((r) => r.id === 'demo-park-kl-04'),
      DEFAULT_AS_OF_DATE,
    );
    expect(incomplete.effectiveStatus).toBe('incomplete');

    const unavailable = evaluateSourceFreshness(
      DEMO_PARK_REGISTER_RECORDS.find((r) => r.id === 'demo-park-tn-05'),
      DEFAULT_AS_OF_DATE,
    );
    expect(unavailable.effectiveStatus).toBe('unavailable');

    const superseded = evaluateSourceFreshness(
      DEMO_PARK_REGISTER_RECORDS.find((r) => r.id === 'demo-park-od-06'),
      DEFAULT_AS_OF_DATE,
    );
    expect(superseded.effectiveStatus).toBe('superseded');
  });

  it('aggregates health counts matching every demo quality state', () => {
    const summary = summarizeRegisterHealth(DEMO_PARK_REGISTER_RECORDS, DEFAULT_AS_OF_DATE);
    expect(summary.total).toBe(DEMO_PARK_REGISTER_RECORDS.length);
    expect(summary.verified).toBe(1);
    expect(summary.stale).toBe(1);
    expect(summary.conflicting).toBe(1);
    expect(summary.incomplete).toBe(1);
    expect(summary.unavailable).toBe(1);
    expect(summary.superseded).toBe(1);
  });

  it('resolves central, state, district, and local-body routing distinctly by state', () => {
    const mh = resolveJurisdictionWorkflow({
      stateId: 'Maharashtra',
      localBodyType: 'municipal_corporation',
      scenarioId: 'census_correction',
    });
    expect(mh.stateProfile.id).toBe('Maharashtra');
    expect(mh.recommendedSources.some((s) => s.url.includes('mahaforest.gov.in'))).toBe(true);
    expect(mh.recommendedSources.some((s) => s.url.includes('pmc.gov.in'))).toBe(true);
    expect(mh.recommendedSources.some((s) => s.url.includes('nbaindia.nic.in'))).toBe(true);
    expect(mh.disclaimer).toMatch(/not an emergency dispatch system/i);

    const unknown = resolveJurisdictionWorkflow({
      stateId: 'NonExistentState',
      scenarioId: 'hazard_safety',
    });
    expect(unknown.stateProfile.id).toBe('Other');
    expect(unknown.stages[0].id).toBe('safety_first');
  });

  it('builds tailored document checklists with privacy guidance for each scenario', () => {
    const bio = buildDocumentChecklist('biodiversity_observation');
    expect(bio.required.some((d) => d.id === 'privacy_check')).toBe(true);
    expect(bio.required.every((d) => d.privacyTip.length > 0)).toBe(true);

    const hazard = buildDocumentChecklist('hazard_safety');
    expect(hazard.required.some((d) => d.id === 'safety_distance_note')).toBe(true);
  });

  it('tailors escalation context for cantonment and panchayat local bodies', () => {
    const cantonment = buildEscalationPathways({
      localBodyType: 'cantonment_or_board',
      scenario: { primaryTier: 'local_body', escalationTier: 'district' },
    });
    expect(cantonment[0].contextDetail).toMatch(/Cantonment/i);
    expect(cantonment[0].isHighlighted).toBe(true);
    expect(cantonment[1].isHighlighted).toBe(true);

    const panchayat = buildEscalationPathways({
      localBodyType: 'town_panchayat',
      scenario: { primaryTier: 'state', escalationTier: 'central' },
    });
    expect(panchayat[0].contextDetail).toMatch(/Panchayat BMC/i);
  });

  it('filters sample register records accurately including dynamic stale detection', () => {
    const staleOnly = filterRegisterRecords(
      DEMO_PARK_REGISTER_RECORDS,
      { dataQualityStatus: 'stale' },
      DEFAULT_AS_OF_DATE,
    );
    expect(staleOnly).toHaveLength(1);
    expect(staleOnly[0].id).toBe('demo-park-dl-02');

    const empty = filterRegisterRecords(
      DEMO_PARK_REGISTER_RECORDS,
      { query: 'nonexistent-park-xyz' },
      DEFAULT_AS_OF_DATE,
    );
    expect(empty).toHaveLength(0);
  });

  it('keeps jurisdiction rules strictly separated across central, state, district, and local body', () => {
    const grouped = groupRulesByTier(JURISDICTION_RULES, 'Maharashtra', DEFAULT_AS_OF_DATE);
    expect(grouped.central.length).toBeGreaterThan(0);
    expect(grouped.state.every((r) => r.state === 'Maharashtra')).toBe(true);
    expect(grouped.local_body.every((r) => r.state === 'Maharashtra')).toBe(true);
    expect(grouped.district.every((r) => r.state === 'All India')).toBe(true);
  });

  it('exports a redacted local summary with source provenance and unverified status', () => {
    const resolution = resolveJurisdictionWorkflow({
      stateId: 'Maharashtra',
      scenarioId: 'census_lookup',
    });
    const out = buildRedactedExportSummary(
      {
        parkName: 'Central Park',
        observationSummary: 'Saw tag broken; call 9876543210 or email test@example.org',
        noticeRef: 'PARK-2026-9988',
      },
      resolution,
    );
    expect(out.officialStatus).toBe('local_draft_unverified');
    expect(out.redactedFields).toContain('observationSummary');
    expect(out.redactedFields).toContain('noticeRef');
    expect(out.text).not.toContain('9876543210');
    expect(out.text).not.toContain('test@example.org');
    expect(out.text).not.toContain('PARK-2026-9988');
    expect(out.text).toContain('https://www.mahaforest.gov.in/');
  });

  it('verifies every bundled official source uses https and valid provenance fields', () => {
    expect(OFFICIAL_SOURCES.length).toBeGreaterThan(10);
    for (const src of OFFICIAL_SOURCES) {
      expect(src.url.startsWith('https://')).toBe(true);
      expect(src.authority.length).toBeGreaterThan(3);
      expect(src.geography.length).toBeGreaterThan(2);
      expect(src.ruleVersion.length).toBeGreaterThan(2);
      expect(evaluateSourceFreshness(src, DEFAULT_AS_OF_DATE).effectiveStatus).toBe('verified');
    }
  });
});
