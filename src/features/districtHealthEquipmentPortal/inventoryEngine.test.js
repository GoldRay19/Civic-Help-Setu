import { describe, it, expect } from 'vitest';
import { createInitialEquipmentDataset } from './dataset.js';
import {
  buildEquipmentPortalSnapshot,
  buildLowBandwidthEquipmentDigest,
  exportEquipmentCsv,
  exportEquipmentJson,
  filterEquipmentInventory,
} from './inventoryEngine.js';
import { ROLES } from './privacy.js';
import { DATA_LAYERS, EQUIPMENT_STATES, HEALTH_STATES, OUT_OF_SCOPE_NOTICE } from './schemas.js';

describe('districtHealthEquipmentPortal inventoryEngine (#5609)', () => {
  it('distinguishes installed, operational, under_maintenance, and unverified states with full provenance', () => {
    const dataset = createInitialEquipmentDataset();
    const snapshot = buildEquipmentPortalSnapshot(dataset);

    expect(snapshot.stateCounts[EQUIPMENT_STATES.OPERATIONAL]).toBe(2); // CT + stale CBNAAT
    expect(snapshot.stateCounts[EQUIPMENT_STATES.INSTALLED]).toBe(1); // Dialysis
    expect(snapshot.stateCounts[EQUIPMENT_STATES.UNDER_MAINTENANCE]).toBe(1); // PSA Oxygen
    expect(snapshot.stateCounts[EQUIPMENT_STATES.UNVERIFIED]).toBe(3); // Conflict X-Ray, Unavailable ILR, Missing USG

    for (const item of snapshot.inventoryItems) {
      expect(item.materialClaims.length).toBeGreaterThan(0);
      for (const claim of item.materialClaims) {
        expect(claim.citation).toBeDefined();
        expect(Object.hasOwn(claim.citation, 'lastVerifiedDate')).toBe(true);
        expect(Object.hasOwn(claim.citation, 'sourceUrl')).toBe(true);
      }
    }
  });

  it('withholds derived indicators on conflicts, unavailable sources, and missing provenance', () => {
    const dataset = createInitialEquipmentDataset();
    const snapshot = buildEquipmentPortalSnapshot(dataset);

    const ct = snapshot.inventoryItems.find((i) => i.equipment.id === 'eq-mh-pune-ct');
    const xray = snapshot.inventoryItems.find((i) => i.equipment.id === 'eq-mh-pune-xray');
    const ilr = snapshot.inventoryItems.find((i) => i.equipment.id === 'eq-od-ctc-ilr');
    const usg = snapshot.inventoryItems.find((i) => i.equipment.id === 'eq-up-vns-usg');

    expect(ct.derived.dataLayer).toBe(DATA_LAYERS.DERIVED);
    expect(ct.derived.isOfficialFact).toBe(false);
    expect(ct.derived.indicatorStatus).toBe('computed');

    expect(xray.overallHealth).toBe(HEALTH_STATES.CONFLICTING);
    expect(xray.derived.indicatorStatus).toBe('withheld_conflict');

    expect(ilr.overallHealth).toBe(HEALTH_STATES.UNAVAILABLE);
    expect(ilr.derived.indicatorStatus).toBe('withheld_unavailable');

    expect(usg.overallHealth).toBe(HEALTH_STATES.MISSING_PROVENANCE);
    expect(usg.derived.indicatorStatus).toBe('withheld_missing_provenance');
  });

  it('builds reverse-chronological timelines, filters, low-bandwidth digest, and exports preserving source refs & disclaimers', () => {
    const dataset = createInitialEquipmentDataset();
    const snapshot = buildEquipmentPortalSnapshot(dataset);

    expect(snapshot.timeline.length).toBeGreaterThan(6);
    for (let i = 1; i < snapshot.timeline.length; i += 1) {
      expect(Date.parse(snapshot.timeline[i - 1].timestamp)).toBeGreaterThanOrEqual(
        Date.parse(snapshot.timeline[i].timestamp),
      );
    }

    const installedOnly = filterEquipmentInventory(snapshot.inventoryItems, {
      operationalState: EQUIPMENT_STATES.INSTALLED,
    });
    expect(installedOnly).toHaveLength(1);
    expect(installedOnly[0].equipment.id).toBe('eq-mh-pune-dialysis');

    const digest = buildLowBandwidthEquipmentDigest(installedOnly[0]);
    expect(digest).toContain('Installed');
    expect(digest).toContain('https://nhm.maharashtra.gov.in/');
    expect(digest).toContain('sha256:');
    expect(digest).toContain(OUT_OF_SCOPE_NOTICE);

    const csv = exportEquipmentCsv(snapshot.inventoryItems);
    expect(csv).toContain('source_url');
    expect(csv).toContain('checksum');
    expect(csv).toContain('last_verified_date');
    expect(csv).toContain('disclaimer');
    expect(csv).toContain('NO automatic approval');

    const json = JSON.parse(exportEquipmentJson(snapshot, { role: ROLES.PUBLIC_VIEWER }));
    expect(json.disclaimer).toBe(OUT_OF_SCOPE_NOTICE);
    expect(json.dataLayersIncluded).toEqual([DATA_LAYERS.OFFICIAL, DATA_LAYERS.DERIVED]);
    expect(json.derivedIndicators[0].sourceReferences.length).toBeGreaterThan(0);
  });
});
