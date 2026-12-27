import { describe, expect, it } from 'vitest';
import { GLOSSARY_TERMS, PROJECTS } from './dataset.js';
import {
  buildComparisonCsv,
  buildComparisonMatrix,
  buildConsultationChecklist,
  buildPrintableBriefingText,
  buildRevisionDiff,
  detectDocumentAndRevisionFlags,
  filterGlossary,
  filterProjects,
  normalizeLeaseRateInrPerHaYear,
  summarizeParcelsByOwnership,
  summarizePhases,
} from './explorerEngine.js';

const REF_DATE = '2026-12-27';

describe('explorerEngine — multi-parcel, multi-phase, and revisions (#6209)', () => {
  it('aggregates multi-parcel ownership and flags non-convertible local units', () => {
    const solar = PROJECTS.find((p) => p.id === 're-rj-bhadla-sector-c');
    const summary = summarizeParcelsByOwnership(solar);
    expect(summary.parcelCount).toBe(4);
    expect(summary.phaseCount).toBe(2);
    expect(summary.totalsByOwnership.government_owned).toBe(320);
    expect(summary.totalsByOwnership.community).toBe(48);
    expect(summary.totalsByOwnership.private).toBeCloseTo(125.45, 2);
    expect(summary.unconvertibleParcels).toHaveLength(1);
    expect(summary.unconvertibleParcels[0].originalUnit).toBe('bigha');

    const phases = summarizePhases(solar);
    expect(phases).toHaveLength(2);
    expect(phases.find((p) => p.id === 'phase-2').hasUnconvertibleUnit).toBe(true);
  });

  it('builds structured revision diffs across v1 → v2 → v3 approvals', () => {
    const hydro = PROJECTS.find((p) => p.id === 're-tn-nilgiri-pumped-storage');
    const diff = buildRevisionDiff(hydro);
    expect(diff).toHaveLength(2);
    expect(diff[0].previousValue).toContain('165 ha');
    expect(diff[1].revisedValue).toContain('140 ha');
    expect(diff[1].hasConflict).toBe(true);
  });

  it('flags missing, superseded, stale, unavailable, undisclosed lease, and revision conflicts', () => {
    const wind = PROJECTS.find((p) => p.id === 're-mh-dhule-wind-ridge');
    const windFlags = detectDocumentAndRevisionFlags(wind, REF_DATE);
    expect(windFlags.some((f) => f.code === 'missing_document')).toBe(true);

    const biomass = PROJECTS.find((p) => p.id === 're-ka-kalaburagi-biomass');
    const biomassFlags = detectDocumentAndRevisionFlags(biomass, REF_DATE);
    expect(biomassFlags.some((f) => f.code === 'stale_record')).toBe(true);
    expect(biomassFlags.some((f) => f.code === 'unavailable_source')).toBe(true);

    const solar = PROJECTS.find((p) => p.id === 're-rj-bhadla-sector-c');
    const solarFlags = detectDocumentAndRevisionFlags(solar, REF_DATE);
    expect(solarFlags.some((f) => f.code === 'superseded_document')).toBe(true);
    expect(solarFlags.some((f) => f.code === 'revision_conflict')).toBe(true);
    expect(solarFlags.some((f) => f.code === 'non_standard_area_unit')).toBe(true);

    const hybrid = PROJECTS.find((p) => p.id === 're-gj-kutch-hybrid-zone');
    const hybridFlags = detectDocumentAndRevisionFlags(hybrid, REF_DATE);
    expect(hybridFlags.some((f) => f.code === 'undisclosed_lease')).toBe(true);
  });
});

describe('explorerEngine — filtering, unit comparison, glossary, and briefings (#6209)', () => {
  it('filters by technology, district, ownership, disclosure status, and search query', () => {
    expect(filterProjects(PROJECTS, { technology: 'wind_onshore' }, REF_DATE)).toHaveLength(1);
    expect(filterProjects(PROJECTS, { district: 'Kutch' }, REF_DATE)).toHaveLength(1);
    expect(filterProjects(PROJECTS, { ownershipType: 'community' }, REF_DATE)).toHaveLength(2);
    expect(
      filterProjects(PROJECTS, { disclosureStatus: 'not_disclosed' }, REF_DATE)
    ).toHaveLength(1);
    expect(filterProjects(PROJECTS, { query: 'EC-RJ-2026-014' }, REF_DATE)).toHaveLength(1);
    expect(filterProjects(PROJECTS, { freshnessState: 'stale' }, REF_DATE)).toHaveLength(1);
    expect(
      filterProjects(PROJECTS, { sortBy: 'capacity_desc' }, REF_DATE)[0].project.id
    ).toBe('re-tn-nilgiri-pumped-storage');
  });

  it('normalizes lease rates consistently only when disclosed and convertible', () => {
    const solar = PROJECTS.find((p) => p.id === 're-rj-bhadla-sector-c');
    expect(normalizeLeaseRateInrPerHaYear(solar).value).toBe(42000);

    const wind = PROJECTS.find((p) => p.id === 're-mh-dhule-wind-ridge');
    expect(normalizeLeaseRateInrPerHaYear(wind).status).toBe('converted');
    expect(normalizeLeaseRateInrPerHaYear(wind).value).toBeGreaterThan(45000);

    const biomass = PROJECTS.find((p) => p.id === 're-ka-kalaburagi-biomass');
    expect(normalizeLeaseRateInrPerHaYear(biomass).value).toBe(100000);

    const hybrid = PROJECTS.find((p) => p.id === 're-gj-kutch-hybrid-zone');
    expect(normalizeLeaseRateInrPerHaYear(hybrid).status).toBe('not_disclosed');
    expect(normalizeLeaseRateInrPerHaYear(hybrid).value).toBeNull();
  });

  it('builds consistent comparison matrices and formula-neutralized CSV', () => {
    const rows = buildComparisonMatrix(PROJECTS, {
      capacityUnit: 'kW',
      areaUnit: 'acres',
      referenceDate: REF_DATE,
    });
    const hybrid = rows.find((r) => r.id === 're-gj-kutch-hybrid-zone');
    expect(hybrid.capacityValue).toBe(450000); // 0.45 GW -> 450,000 kW
    expect(hybrid.knownAreaValue).toBeCloseTo(2026.26, 1); // 8.2 km2 -> 820 ha -> acres
    expect(hybrid.leaseTermYears).toBeNull();

    const csv = buildComparisonCsv(rows);
    expect(csv).toContain('Project ID');
    expect(csv).toContain('Not disclosed');
  });

  it('filters glossary terms, generates context-aware questions, and builds redacted briefing text', () => {
    const corrMatches = filterGlossary(GLOSSARY_TERMS, { query: 'corrigendum' });
    expect(corrMatches.length).toBeGreaterThanOrEqual(1);
    expect(corrMatches.some((t) => t.id === 'gl-corrigendum')).toBe(true);
    expect(filterGlossary(GLOSSARY_TERMS, { query: 'Lease Payment Escalation' })).toHaveLength(1);
    expect(filterGlossary(GLOSSARY_TERMS, { category: 'Land & Tenure' }).length).toBeGreaterThan(
      2
    );

    const solar = PROJECTS.find((p) => p.id === 're-rj-bhadla-sector-c');
    const questions = buildConsultationChecklist(solar, REF_DATE);
    expect(questions.some((q) => q.id === `q-ctx-${solar.id}-community`)).toBe(true);
    expect(questions.some((q) => q.id === `q-ctx-${solar.id}-units`)).toBe(true);

    const briefing = buildPrintableBriefingText(solar, {
      checkedQuestionIds: [`q-ctx-${solar.id}-community`],
      consultationNote: 'Ask Panchayat office; phone 9876543210 email a@b.com',
      referenceDate: REF_DATE,
    });
    expect(briefing).toContain('NO PRIVATE LANDOWNER DATA');
    expect(briefing).toContain('Does NOT assert independent compliance');
    expect(briefing).toContain('[REDACTED-PHONE]');
    expect(briefing).toContain('[REDACTED-EMAIL]');
    expect(briefing).not.toContain('9876543210');
  });
});
