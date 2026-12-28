import { describe, expect, it } from 'vitest';
import {
  assessOfficialSource, assetStatus, exportJourneySummary, filterStations, findJourneys, parseDatasetJSON, validateDataset,
} from './model.js';

// Fictional test fixture only. These names and statuses describe no real operator or station.
const fictionalFixture = () => ({
  schemaVersion: 1,
  datasetId: 'fictional-test-network',
  retrievedAt: '2026-12-28',
  authorities: [{ id: 'fictional-test-operator', name: 'Fictional Test Transit',
    jurisdiction: { country: 'Fictionland', state: null, district: null, locality: null },
    sourceIds: ['fictional-test-source'] }],
  sources: [{ id: 'fictional-test-source', version: 1, previousVersion: null, title: 'Fictional test source',
    url: 'https://example.org/test-source', authorityId: 'fictional-test-operator',
    jurisdiction: { country: 'Fictionland', state: 'Demo State', district: 'Example District', locality: null },
    publishedAt: null, effectiveFrom: null, effectiveUntil: null, lastVerifiedAt: '2026-12-28', retrievedAt: '2026-12-28',
    reviewStatus: 'verified' }],
  stations: [
    { id: 'fictional-station-a', version: 1, previousVersion: null, authorityId: 'fictional-test-operator', name: 'Fictional Origin',
      jurisdiction: { country: 'Fictionland', state: 'Demo State', district: 'Example District', locality: null },
      sourceId: 'fictional-test-source', lastVerifiedAt: '2026-12-28',
      access: { stepFree: 'step-free', boarding: 'unknown', wayfinding: 'unknown', information: 'unknown' } },
    { id: 'fictional-station-b', version: 1, previousVersion: null, authorityId: 'fictional-test-operator', name: 'Fictional Interchange',
      jurisdiction: { country: 'Fictionland', state: 'Demo State', district: 'Example District', locality: null },
      sourceId: 'fictional-test-source', lastVerifiedAt: '2026-12-28',
      access: { stepFree: 'step-free', boarding: 'unknown', wayfinding: 'unknown', information: 'unknown' } },
    { id: 'fictional-station-c', version: 1, previousVersion: null, authorityId: 'fictional-test-operator', name: 'Fictional Destination',
      jurisdiction: { country: 'Fictionland', state: 'Other State', district: 'Other District', locality: null },
      sourceId: 'fictional-test-source', lastVerifiedAt: '2026-12-28',
      access: { stepFree: 'unknown', boarding: 'unknown', wayfinding: 'unknown', information: 'unknown' } },
  ],
  assets: [{ id: 'fictional-lift-a', version: 1, previousVersion: null, authorityId: 'fictional-test-operator',
    stationId: 'fictional-station-b', type: 'lift', status: 'operational', lastVerifiedAt: '2026-12-28T17:00:00Z', sourceId: 'fictional-test-source' }],
  transfers: [
    { id: 'fictional-transfer-a-b', version: 1, previousVersion: null, authorityId: 'fictional-test-operator',
      fromStationId: 'fictional-station-a', toStationId: 'fictional-station-b', stepFreeStatus: 'step-free',
      description: 'Fictional test transfer requiring a lift', requiredAssetIds: ['fictional-lift-a'], sourceId: 'fictional-test-source', lastVerifiedAt: '2026-12-28' },
    { id: 'fictional-transfer-b-c', version: 1, previousVersion: null, authorityId: 'fictional-test-operator',
      fromStationId: 'fictional-station-b', toStationId: 'fictional-station-c', stepFreeStatus: 'unknown',
      description: 'Fictional test transfer with unknown step-free status', requiredAssetIds: [], sourceId: 'fictional-test-source', lastVerifiedAt: '2026-12-28' },
  ],
  notices: [],
});

describe('transit interchange dataset validation', () => {
  it('accepts a normalized fictional fixture and keeps jurisdiction attributes explicit', () => {
    const result = validateDataset(fictionalFixture());
    expect(result.valid).toBe(true);
    expect(result.dataset.stations[2].jurisdiction.state).toBe('Other State');
  });

  it('rejects missing references, duplicate versions, and changed jurisdiction history', () => {
    const missing = fictionalFixture();
    missing.transfers[0].requiredAssetIds = ['fictional-missing-lift'];
    expect(validateDataset(missing).errors).toContain('Transfer has an unknown relationship: fictional-transfer-a-b');

    const duplicate = fictionalFixture();
    duplicate.stations.push({ ...duplicate.stations[0] });
    expect(validateDataset(duplicate).errors.some(error => error.includes('Duplicate stations version'))).toBe(true);

    const changed = fictionalFixture();
    changed.stations.push({ ...changed.stations[0], version: 2, previousVersion: 1,
      jurisdiction: { ...changed.stations[0].jurisdiction, state: 'Other State' } });
    expect(validateDataset(changed).errors.some(error => error.includes('Changed identity or jurisdiction'))).toBe(true);
  });

  it('does not let an imported JSON file claim editorial verification', () => {
    const data = fictionalFixture();
    const imported = parseDatasetJSON(JSON.stringify(data));
    expect(imported.valid).toBe(true);
    expect(imported.dataset.sources[0].reviewStatus).toBe('unverified');
  });

  it('rejects invalid JSON, invalid URLs, and unsupported schema versions', () => {
    expect(parseDatasetJSON('{').errors[0]).toContain('valid JSON');
    const url = fictionalFixture();
    url.sources[0].url = 'http://example.org/not-secure';
    expect(validateDataset(url).valid).toBe(false);
    const version = fictionalFixture();
    version.schemaVersion = 2;
    expect(validateDataset(version).valid).toBe(false);
    expect(parseDatasetJSON('x'.repeat(1024 * 1024 + 1)).errors[0]).toContain('1 MB');
    const privateField = fictionalFixture();
    privateField.stations[0].contactPhone = '0000000000';
    expect(validateDataset(privateField).valid).toBe(false);
  });

  it('labels source metadata stale after its review window and missing dates unknown', () => {
    const record = {
      id: 'fictional-reference', version: 1, state: 'Demo State', jurisdiction: 'Demo State',
      source: { title: 'Fictional reference', url: 'https://example.org/reference', availability: 'available',
        published: null, effective: null, expires: null, checked: '2026-08-01' },
    };
    const stale = assessOfficialSource(record, null, '2026-12-28');
    expect(stale.alerts).toContain('Source review stale');
    const missing = assessOfficialSource({ ...record, source: { ...record.source, checked: null } }, null, '2026-12-28');
    expect(missing.alerts).toContain('Source date unavailable or conflicting');
  });
});

describe('journey constraints and freshness', () => {
  it('shows route steps and does not call an unknown interchange step-free', () => {
    const data = fictionalFixture();
    const routes = findJourneys(data, 'fictional-station-a', 'fictional-station-c', '2026-12-28', {
      now: new Date('2026-12-28T18:00:00Z'),
    });
    expect(routes).toHaveLength(1);
    expect(routes[0].status).toBe('unknown');
    expect(routes[0].parts[0].transfer.description).toContain('requiring a lift');
    expect(routes[0].parts[1].transfer.stepFreeStatus).toBe('unknown');
  });

  it('keeps user-imported routes unverified even when source JSON claims review', () => {
    const imported = parseDatasetJSON(JSON.stringify(fictionalFixture())).dataset;
    const result = findJourneys(imported, 'fictional-station-a', 'fictional-station-b', '2026-12-28', {
      now: new Date('2026-12-28T18:00:00Z'),
    });
    expect(result[0].status).toBe('unverified');
  });

  it('treats stale, absent-time, and unverified lift status as unknown', () => {
    const data = fictionalFixture();
    const lift = data.assets[0];
    expect(assetStatus(lift, [], '2026-12-28', new Date('2026-12-28T18:00:00Z')).status).toBe('operational');
    expect(assetStatus({ ...lift, lastVerifiedAt: '2026-12-27T17:00:00Z' }, [], '2026-12-28', new Date('2026-12-28T18:00:00Z')).status).toBe('unknown');
    expect(assetStatus({ ...lift, lastVerifiedAt: '2026-12-28' }, [], '2026-12-28', new Date('2026-12-28T18:00:00Z')).status).toBe('unknown');
  });

  it('uses active outage notices as constraints and preserves older notice versions', () => {
    const data = fictionalFixture();
    data.notices = [{ id: 'fictional-lift-notice', version: 1, previousVersion: null, authorityId: 'fictional-test-operator',
      assetId: 'fictional-lift-a', status: 'outage', title: 'Fictional lift notice', publishedAt: '2026-12-28',
      effectiveFrom: '2026-12-28', effectiveUntil: null, lastVerifiedAt: '2026-12-28T17:00:00Z', sourceId: 'fictional-test-source' }];
    expect(validateDataset(data).valid).toBe(true);
    const result = findJourneys(data, 'fictional-station-a', 'fictional-station-c', '2026-12-28', { now: new Date('2026-12-28T18:00:00Z') });
    expect(result[0].status).toBe('constraint');
    data.notices.push({ ...data.notices[0], version: 2, previousVersion: 1, status: 'resolved' });
    expect(validateDataset(data).valid).toBe(true);
  });

  it('filters by jurisdiction, operator, freshness and lift status with deterministic sorting', () => {
    const data = fictionalFixture();
    expect(filterStations(data, { state: 'Other State' }).map(row => row.id)).toEqual(['fictional-station-c']);
    expect(filterStations(data, { query: 'fictional test transit' }).map(row => row.id)).toHaveLength(3);
    expect(filterStations(data, { liftStatus: 'operational', today: '2026-12-28', now: new Date('2026-12-28T18:00:00Z') }).map(row => row.id))
      .toEqual(['fictional-station-b']);
    expect(filterStations(data, { liftStatus: 'unknown', today: '2026-12-28', now: new Date('2026-12-28T18:00:00Z') }).map(row => row.id))
      .toEqual(['fictional-station-c', 'fictional-station-a']);
  });

  it('exports a neutral source-aware summary and labels absent paths without drawing conclusions', () => {
    const summary = exportJourneySummary([], { fromName: 'Fictional A', toName: 'Fictional Z', exportedAt: '2026-12-28' });
    expect(summary).toContain('not proof that no service or accessible path exists');
    expect(summary).toContain('Confirm lift and interchange status with the operator');
  });
});
