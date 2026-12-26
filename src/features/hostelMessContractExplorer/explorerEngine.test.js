import { describe, expect, it } from 'vitest';
import { AS_OF_DATE, HOSTEL_MESS_DATASET } from './dataset.js';
import {
  buildDisclosureTimeline,
  buildEnrichedContractRows,
  buildProvenanceAudit,
  buildSummaryKpis,
  filterContractRows,
} from './explorerEngine.js';
import { buildSourceHealthSummary } from './ingestion.js';
import { HEALTH_STATUS, PROVENANCE } from './models.js';

describe('hostelMessContractExplorer query, timeline & audit engine', () => {
  const rows = buildEnrichedContractRows(HOSTEL_MESS_DATASET, AS_OF_DATE);

  it('filters by search term, state, health status, and provenance layer', () => {
    expect(filterContractRows(rows, { search: 'Pune' }).map((r) => r.contractId)).toEqual(['ctr-mh-pune-2026']);
    expect(filterContractRows(rows, { state: 'Karnataka' })).toHaveLength(2);
    expect(filterContractRows(rows, { healthStatus: HEALTH_STATUS.STALE }).map((r) => r.contractId)).toEqual([
      'ctr-up-lucknow-2026',
    ]);
    expect(filterContractRows(rows, { healthStatus: HEALTH_STATUS.CONFLICTING }).map((r) => r.contractId)).toEqual([
      'ctr-mh-pune-2026',
    ]);
    expect(filterContractRows(rows, { provenance: PROVENANCE.COMMUNITY }).length).toBeGreaterThan(0);
  });

  it('builds reverse-chronological timeline with optional community report exclusion', () => {
    const withComm = buildDisclosureTimeline(HOSTEL_MESS_DATASET, { includeCommunity: true });
    const withoutComm = buildDisclosureTimeline(HOSTEL_MESS_DATASET, { includeCommunity: false });
    expect(withComm.length).toBeGreaterThan(withoutComm.length);
    for (let i = 1; i < withComm.length; i += 1) {
      expect(withComm[i - 1].date >= withComm[i].date).toBe(true);
    }
  });

  it('reports accurate factual KPIs and provenance completeness metrics', () => {
    const health = buildSourceHealthSummary(HOSTEL_MESS_DATASET.documents, AS_OF_DATE);
    const kpis = buildSummaryKpis(HOSTEL_MESS_DATASET, health);
    expect(kpis.totalHostels).toBe(6);
    expect(kpis.activeContracts).toBe(6);
    expect(kpis.openConflicts).toBeGreaterThan(0);
    expect(kpis.flaggedHealthRecords).toBeGreaterThan(0);

    const audit = buildProvenanceAudit(HOSTEL_MESS_DATASET);
    expect(audit.totalOfficialDocs).toBe(HOSTEL_MESS_DATASET.documents.length);
    expect(audit.withChecksum).toBe(audit.totalOfficialDocs);
    expect(audit.archivedVersions).toBe(1);
  });
});
