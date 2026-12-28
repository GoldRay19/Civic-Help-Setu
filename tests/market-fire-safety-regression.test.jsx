/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOCK_SERVICES } from '../src/data/services.js';
import { MARKET_FIRE_SOURCE_CATALOG } from '../src/data/marketFireSafetyCatalog.js';
import { MARKET_FIRE_STORAGE_KEY } from '../src/constants/marketFireSafety.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { PERMISSIONS } from '../src/services/accessControl.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';

const ROOT = process.cwd();

describe('Local Market Fire Safety Tracker cross-layer regression checks (#4335)', () => {
  it('registers primary and alias routes while preserving existing fire and market routes', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/market-fire-safety-tracker"');
    expect(appSource).toContain('path="/local-market-fire-safety"');
    expect(appSource).toContain('path="/services/market-fire-safety-tracker"');

    // Existing fire and market routes remain intact
    expect(appSource).toContain('path="/services/fire-noc-guide"');
    expect(appSource).toContain('path="/fire-noc-guide"');
    expect(appSource).toContain('path="/fire-safety-certificate-renewal-guide"');
    expect(appSource).toContain('path="/fire-noc-renewal"');
    expect(appSource).toContain('path="/market-auction-transparency"');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics, permissions, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/market-fire-safety-tracker'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/market-fire-safety-tracker'");

    for (const route of [
      '/market-fire-safety-tracker',
      '/local-market-fire-safety',
      '/services/market-fire-safety-tracker',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('Local Market Fire Safety Inspection');
      expect(ROUTE_PATTERNS).toContain(route);
    }

    expect(STORAGE_INVENTORY_ALLOWLIST[MARKET_FIRE_STORAGE_KEY]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[MARKET_FIRE_STORAGE_KEY].consentRequired).toBe(true);
    expect(PERMISSIONS['marketFireSafety.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['marketFireSafety.audit'].roles).toEqual(['admin']);
  });

  it('preserves MOCK_SERVICES official URLs and ensures every non-null catalog URL uses HTTPS', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
    for (const service of MOCK_SERVICES) {
      const url = service.officialUrl || service.applyUrl || service.portalUrl;
      if (url) {
        expect(safeHttpUrl(url), service.id).toMatch(/^https?:\/\//);
      }
    }

    for (const record of MARKET_FIRE_SOURCE_CATALOG) {
      if (record.source.url !== null) {
        expect(record.source.url.startsWith('https://'), record.id).toBe(true);
        expect(() => new URL(record.source.url)).not.toThrow();
      }
    }
  });

  it('mounts API handler in api/[...path].js and enforces server-only Firestore rules', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"market-fire-safety": marketFireSafety');
    expect(apiSource).toContain('"market-fire-safety",');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /marketFireSafetyReviews/{recordId}');
    expect(rulesSource).toContain('match /marketFireSafetyCorrections/{receiptCode}');
    expect(rulesSource).toContain('match /marketFireSafetyAudit/{auditId}');
  });

  it('provides genuine multilingual translations across en, hi, bn, and ta without copying English', () => {
    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.marketFireSafetyTracker, code).toBeTruthy();
      expect(loc.nav.marketFireSafetyTracker).not.toBe(enLocale.nav.marketFireSafetyTracker);
      expect(loc.marketFireSafety.title, code).toBeTruthy();
      expect(loc.marketFireSafety.title).not.toBe(enLocale.marketFireSafety.title);
      expect(loc.marketFireSafety.tabs.report).not.toBe(enLocale.marketFireSafety.tabs.report);
    }
  });
});
