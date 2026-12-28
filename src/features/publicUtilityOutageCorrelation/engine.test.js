import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  SYNTHETIC_INCIDENT_CLUSTERS,
} from './catalog.js';
import {
  assessIncidentQuality,
  buildCorrectionReport,
  buildDocumentChecklist,
  buildRedactedIncidentSummary,
  buildSourceMap,
  correlateIncidents,
  evaluateSourceFreshness,
  resolveAuthorityMatrix,
  summarizeDataHealth,
} from './engine.js';

const FIXED_NOW = '2026-12-28T00:00:00Z';

describe('evaluateSourceFreshness', () => {
  it('marks recently verified HTTPS sources as current', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src-dl-power');
    const result = evaluateSourceFreshness(src, { now: FIXED_NOW });
    expect(result.status).toBe('current');
    expect(result.ageDays).toBeLessThanOrEqual(90);
  });

  it('flags sources older than 90 days as outdated', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-uppcl');
    const result = evaluateSourceFreshness(src, { now: FIXED_NOW });
    expect(result.status).toBe('outdated');
    expect(result.ageDays).toBeGreaterThan(90);
  });

  it('flags sources missing a portal URL as incomplete', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-district');
    const result = evaluateSourceFreshness(src, { now: FIXED_NOW });
    expect(result.status).toBe('incomplete');
  });

  it('flags unavailable sources and missing metadata transparently', () => {
    const unavail = OFFICIAL_SOURCES.find((s) => s.id === 'src-ka-bbmp');
    expect(evaluateSourceFreshness(unavail, { now: FIXED_NOW }).status).toBe('unavailable');
    expect(evaluateSourceFreshness(null, { now: FIXED_NOW }).status).toBe('unavailable');
  });

  it('treats missing or unparseable verification date as outdated/unverified', () => {
    const result = evaluateSourceFreshness({
      sourceUrl: 'https://example.gov.in',
      availability: 'available',
      lastVerifiedDate: 'not-a-date',
    }, { now: FIXED_NOW });
    expect(result.status).toBe('outdated');
    expect(result.ageDays).toBeNull();
  });
});

describe('correlateIncidents', () => {
  it('groups overlapping multi-department incidents and detects cascading dependencies', () => {
    const clusters = correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, { stateId: 'IN-DL' }, { now: FIXED_NOW });
    const feederCluster = clusters.find((c) => c.correlationKey === 'DL-SOUTH-GRID-01');
    expect(feederCluster).toBeDefined();
    expect(feederCluster.isMultiDepartment).toBe(true);
    expect(feederCluster.departments.length).toBeGreaterThanOrEqual(3);
    expect(feederCluster.cascades.some((c) => c.from === 'electricity' && c.to === 'water')).toBe(true);
    expect(feederCluster.hasEtaConflict).toBe(true);
    expect(feederCluster.qualityFlags).toContain('conflicting');
  });

  it('surfaces outdated, incomplete, and unavailable quality flags transparently', () => {
    const upClusters = correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, { qualityFlag: 'outdated' }, { now: FIXED_NOW });
    expect(upClusters.some((c) => c.correlationKey === 'UP-EAST-DT-01')).toBe(true);

    const incompleteClusters = correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, { qualityFlag: 'incomplete' }, { now: FIXED_NOW });
    expect(incompleteClusters.some((c) => c.correlationKey === 'UP-EAST-DT-01')).toBe(true);

    const unavailClusters = correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, { qualityFlag: 'unavailable' }, { now: FIXED_NOW });
    expect(unavailClusters.some((c) => c.correlationKey === 'KA-LAKE-RAIN-01')).toBe(true);
  });

  it('sorts hazard clusters before non-hazard clusters', () => {
    const clusters = correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, {}, { now: FIXED_NOW });
    expect(clusters[0].hasHazard).toBe(true);
  });

  it('returns empty list cleanly for unindexed state or non-matching search', () => {
    expect(correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, { stateId: 'IN-UNINDEXED' }, { now: FIXED_NOW })).toEqual([]);
    expect(correlateIncidents(SYNTHETIC_INCIDENT_CLUSTERS, { search: 'zzzz-no-such-corridor' }, { now: FIXED_NOW })).toEqual([]);
  });

  it('detects missing ETA in assessIncidentQuality', () => {
    const inc = SYNTHETIC_INCIDENT_CLUSTERS.find((i) => i.id === 'inc-up-water-01');
    const quality = assessIncidentQuality(inc, buildSourceMap(), { now: FIXED_NOW });
    expect(quality.flags).toContain('incomplete');
    expect(quality.flags).toContain('outdated');
  });
});

describe('resolveAuthorityMatrix', () => {
  it('separates central, state, district, and local_body tiers for every indexed state', () => {
    for (const profile of STATE_PROFILES.filter((p) => p.id !== 'IN-UNINDEXED')) {
      const matrix = resolveAuthorityMatrix({
        stateId: profile.id,
        selectedUtilities: ['electricity', 'water', 'piped_gas', 'drainage_sewage'],
        now: FIXED_NOW,
      });
      expect(matrix.tiers.map((t) => t.id)).toEqual(['central', 'state', 'district', 'local_body']);
      expect(matrix.isUnindexed).toBe(false);
    }
  });

  it('handles unindexed jurisdiction fallback safely without inventing state rules', () => {
    const matrix = resolveAuthorityMatrix({
      stateId: 'IN-UNINDEXED',
      selectedUtilities: ['electricity', 'water'],
      now: FIXED_NOW,
    });
    expect(matrix.isUnindexed).toBe(true);
    expect(matrix.allFreshnessWarnings.length).toBeGreaterThan(0);
    expect(matrix.tiers.find((t) => t.id === 'central').authorities.length).toBeGreaterThan(0);
    expect(matrix.tiers.find((t) => t.id === 'state').authorities.length).toBe(0);
  });

  it('surfaces emergency safety guidance and cascading advice when hazard is set', () => {
    const matrix = resolveAuthorityMatrix({
      stateId: 'IN-DL',
      selectedUtilities: ['electricity', 'water', 'piped_gas'],
      isEmergency: true,
      now: FIXED_NOW,
    });
    expect(matrix.isEmergency).toBe(true);
    expect(matrix.emergencyGuidance.some((g) => g.emergencyNumber.includes('1906'))).toBe(true);
    expect(matrix.suggestedCascades.some((c) => c.from === 'Electricity' && c.to === 'Water')).toBe(true);
  });
});

describe('document checklist, summary, data health, and corrections', () => {
  it('adds hazard-only checklist items only when hazard is selected', () => {
    const routine = buildDocumentChecklist({ selectedUtilities: ['electricity'], hasHazard: false });
    const hazard = buildDocumentChecklist({ selectedUtilities: ['electricity'], hasHazard: true });
    expect(routine.some((i) => i.id === 'doc-hazard-photo')).toBe(false);
    expect(hazard.some((i) => i.id === 'doc-hazard-photo')).toBe(true);
  });

  it('redacts sensitive identifiers in the generated incident summary', () => {
    const summary = buildRedactedIncidentSummary({
      stateId: 'IN-DL',
      selectedUtilities: ['electricity', 'water'],
      draft: {
        corridor: 'Ward 14 Sector B near park',
        observedSince: '2026-12-28 06:00',
        notes: 'Call 9876543210 or email citizen@example.com about CA No: ABC123456',
      },
      now: FIXED_NOW,
    });
    expect(summary.validation.valid).toBe(false);
    expect(summary.text).not.toContain('9876543210');
    expect(summary.text).not.toContain('citizen@example.com');
    expect(summary.text).toContain('[REDACTED_PHONE]');
    expect(summary.text).toContain('[REDACTED_EMAIL]');
    expect(summary.text).toContain('Not a government complaint filing');
  });

  it('summarizes data health counts accurately', () => {
    const health = summarizeDataHealth(OFFICIAL_SOURCES, SYNTHETIC_INCIDENT_CLUSTERS, { now: FIXED_NOW });
    expect(health.sources.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.sources.outdated).toBeGreaterThanOrEqual(2);
    expect(health.sources.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.sources.unavailable).toBeGreaterThanOrEqual(2);
    expect(health.clusters.conflicting).toBeGreaterThanOrEqual(2);
  });

  it('builds valid local correction reports and rejects invalid or PII-bearing ones', () => {
    const bad = buildCorrectionReport({
      sourceId: 'src-up-uppcl',
      issueType: 'broken_link',
      suggestedUrl: 'javascript:alert(1)',
      details: 'Too short',
    });
    expect(bad.ok).toBe(false);
    expect(bad.validation.errors.suggestedUrl).toBeTruthy();

    const pii = buildCorrectionReport({
      sourceId: 'src-up-uppcl',
      issueType: 'outdated',
      suggestedUrl: 'https://uppcl.org',
      details: 'Reach me at 9876543210 for updated circular details.',
    });
    expect(pii.ok).toBe(false);
    expect(pii.validation.piiFindings.length).toBeGreaterThan(0);

    const good = buildCorrectionReport({
      sourceId: 'src-up-uppcl',
      issueType: 'outdated',
      suggestedUrl: 'https://uppcl.org',
      details: 'Updated UPERC supply code notice published for 2026-27 feeder restoration timelines.',
    });
    expect(good.ok).toBe(true);
    expect(good.record.status).toBe('local_draft_only');
  });
});
