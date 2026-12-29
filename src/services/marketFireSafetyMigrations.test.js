import { describe, expect, it } from 'vitest';
import {
  DRAFT_V100,
  DRAFT_V110,
  migrateCatalogRecord,
  migrateMarketFireDraftToV110,
  rollbackCatalogRecord,
  rollbackMarketFireDraftToV100,
} from './marketFireSafetyMigrations.js';
import { MARKET_FIRE_SOURCE_CATALOG } from '../data/marketFireSafetyCatalog.js';

describe('marketFireSafetyMigrations (#4335)', () => {
  it('migrates v1.0.0 drafts forward to v1.1.0 and rolls back cleanly without data loss', () => {
    const v100 = {
      schemaVersion: DRAFT_V100,
      form: {
        state: 'Maharashtra',
        marketLabel: 'Main Spice Bazaar Wing A',
        hazardCategory: 'unsafe_wiring',
        followupStatus: 'notice_issued',
      },
      checkedIds: { 'chk-exit-clearance': true },
      timelineEntries: [{ id: 'tl-1', date: '2026-12-10', status: 'notice_issued', note: 'Notice cited' }],
      evidenceItems: [{ id: 'ev-1', fileName: 'panel.png', metadataStripped: true }],
    };

    const upgraded = migrateMarketFireDraftToV110(v100);
    expect(upgraded.schemaVersion).toBe(DRAFT_V110);
    expect(upgraded.observationOrigin).toBe('community_unverified');
    expect(upgraded.checkedIds['chk-exit-clearance']).toBe(true);
    expect(upgraded.timelineEntries).toHaveLength(1);

    const rolledBack = rollbackMarketFireDraftToV100(upgraded);
    expect(rolledBack.schemaVersion).toBe(DRAFT_V100);
    expect(rolledBack.observationOrigin).toBeUndefined();
    expect(rolledBack.checkedIds['chk-exit-clearance']).toBe(true);
    expect(rolledBack.timelineEntries).toHaveLength(1);
    expect(rolledBack.evidenceItems).toHaveLength(1);
  });

  it('migrates and rolls back catalog overlay metadata cleanly', () => {
    const migrated = migrateCatalogRecord(MARKET_FIRE_SOURCE_CATALOG[0]);
    expect(migrated.recordTier).toBe('statutory_requirement');
    const stripped = rollbackCatalogRecord({
      ...migrated,
      reviewMeta: { revision: 2 },
      freshness: { isStale: false },
      matchExplanation: 'Matched',
    });
    expect(stripped.reviewMeta).toBeUndefined();
    expect(stripped.freshness).toBeUndefined();
    expect(stripped.matchExplanation).toBeUndefined();
    expect(stripped.id).toBe(MARKET_FIRE_SOURCE_CATALOG[0].id);
  });
});
