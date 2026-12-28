import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOCK_SERVICES } from '../src/data/services.js';
import { PARKING_TARIFF_CATALOG } from '../src/data/parkingTariffCatalog.js';
import { PARKING_DRAFT_STORAGE_PREFIX, PARKING_ROUTE_PATHS } from '../src/constants/parkingDispute.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('parking feature — service discovery & official-link regression checks', () => {
  it('keeps existing MOCK_SERVICES official URLs intact and safe', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(0);

    const urls = MOCK_SERVICES
      .map((s) => s.officialUrl || s.applyUrl || s.portalUrl)
      .filter(Boolean);
    urls.forEach((url) => {
      expect(safeHttpUrl(url), `unsafe service URL: ${url}`).toMatch(/^https?:\/\//);
    });
  });

  it('keeps every parking catalog official source and grievance URL strictly HTTPS and safe', () => {
    PARKING_TARIFF_CATALOG.forEach((rec) => {
      expect(safeHttpUrl(rec.source.url), `${rec.id} source`).toMatch(/^https:\/\//);
      (rec.grievanceDestinations || []).forEach((dest) => {
        expect(safeHttpUrl(dest.url), `${rec.id} dest ${dest.label}`).toMatch(/^https:\/\//);
      });
    });
  });

  it('wires routes, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, storage allowlist, and preserves existing routes', () => {
    const appSrc = readFileSync(join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSrc).toContain('path="/parking-fee-dispute"');
    expect(appSrc).toContain('path="/parking-receipt-verification"');
    expect(appSrc).toContain('path="/services/parking-fee-dispute"');
    expect(appSrc).toContain('path="/fee-evidence"');
    expect(appSrc).toContain('path="/fee-receipt-directory"');
    expect(appSrc).toContain('path="/traffic-echallan-workspace"');
    expect(appSrc).toContain('path="/water-tanker"');

    const navSrc = readFileSync(join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSrc).toContain("to: '/parking-fee-dispute'");
    expect(navSrc).toContain("to: '/fee-evidence'");
    expect(navSrc).toContain("to: '/water-tanker'");

    const servicesSrc = readFileSync(join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSrc).toContain("to: '/parking-fee-dispute'");

    for (const route of PARKING_ROUTE_PATHS) {
      expect(ROUTE_PATTERNS).toContain(route);
      expect(resolveRouteMetadata(route).title).toContain('Municipal Parking Fee Dispute');
    }

    expect(STORAGE_INVENTORY_ALLOWLIST[PARKING_DRAFT_STORAGE_PREFIX]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[PARKING_DRAFT_STORAGE_PREFIX].consentRequired).toBe(true);

    const rules = readFileSync(join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rules).toContain('match /parkingTariffReviews/{recordId}');
    expect(rules).toContain('match /parkingCorrectionReports/{receiptCode}');
    expect(rules).toContain('match /parkingReviewAudit/{auditId}');
  });

  it('provides genuine multilingual UI translations across en, hi, bn, and ta without copying English', () => {
    const enLocale = JSON.parse(readFileSync(join(ROOT, 'src/locales/en.json'), 'utf8'));
    expect(enLocale.nav.parkingFeeDispute).toBe('Parking Fee & Receipt Check');
    expect(enLocale.parkingDispute.title).toBeTruthy();

    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(readFileSync(join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.parkingFeeDispute, `${code} nav`).toBeTruthy();
      expect(loc.nav.parkingFeeDispute).not.toBe(enLocale.nav.parkingFeeDispute);
      expect(loc.parkingDispute.title, `${code} title`).toBeTruthy();
      expect(loc.parkingDispute.title).not.toBe(enLocale.parkingDispute.title);
      expect(loc.parkingDispute.tabSources).not.toBe(enLocale.parkingDispute.tabSources);
      expect(loc.parkingDispute.resetFilters).not.toBe(enLocale.parkingDispute.resetFilters);
    }
  });
});
