/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { MOCK_SERVICES } from '../src/data/services.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';
import {
  OFFICIAL_CHANNELS,
  STORAGE_KEY,
} from '../src/features/mswFacilityComplianceExplorer/constants.js';
import { DISCLOSURE_RECORDS, FACILITIES } from '../src/features/mswFacilityComplianceExplorer/catalog.js';

const ROOT = process.cwd();

describe('MSW facility compliance explorer regression & route checks (#5234)', () => {
  it('registers routes while preserving all existing MSW and waste routes in Civic Help Setu', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/msw-facility-compliance"');
    expect(appSource).toContain('path="/msw-facility-compliance-explorer"');
    expect(appSource).toContain('path="/services/msw-facility-compliance-explorer"');

    // Existing routes remain untouched
    expect(appSource).toContain('path="/msw-route-reconciliation"');
    expect(appSource).toContain('path="/solid-waste-workspace"');
    expect(appSource).toContain('path="/learn/*"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/msw-facility-compliance-explorer.js'),
      'utf8',
    );
    expect(learnRoute).toContain('msw-facility-compliance-explorer');

    // Existing learn waste explorers remain intact
    expect(
      fs.existsSync(path.join(ROOT, 'src/learn/routes/msw-contract-performance-explorer.js')),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT, 'src/learn/routes/industrial-hazardous-waste-explorer.js')),
    ).toBe(true);
    expect(
      fs.existsSync(path.join(ROOT, 'src/data/recordWorkspaces/biomedical-waste-facility-explorer.js')),
    ).toBe(true);
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics, API dispatcher, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/msw-facility-compliance'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/msw-facility-compliance'");

    for (const route of [
      '/msw-facility-compliance',
      '/msw-facility-compliance-explorer',
      '/services/msw-facility-compliance-explorer',
      '/learn/msw-facility-compliance-explorer',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain(
        'Public Municipal Solid Waste Processing Facility Compliance Disclosure Explorer',
      );
    }

    expect(ROUTE_PATTERNS).toContain('/msw-facility-compliance');
    expect(ROUTE_PATTERNS).toContain('/msw-facility-compliance-explorer');
    expect(STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[STORAGE_KEY].consentRequired).toBe(true);

    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"msw-facility-compliance": mswFacilityCompliance');
    expect(apiSource).toContain('"msw-facility-compliance",');
  });

  it('keeps MOCK_SERVICES URLs valid and ensures all facility/record/channel source URLs are HTTPS', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    for (const service of MOCK_SERVICES) {
      const url = service.officialUrl || service.applyUrl || service.portalUrl;
      if (url) {
        expect(safeHttpUrl(url), service.id).toMatch(/^https?:\/\//);
      }
    }

    for (const fac of FACILITIES) {
      expect(safeHttpUrl(fac.primaryPortalUrl)).toMatch(/^https:\/\//);
      expect(safeHttpUrl(fac.ulbPortalUrl)).toMatch(/^https:\/\//);
    }
    for (const rec of DISCLOSURE_RECORDS) {
      if (rec.sourceUrl) {
        expect(safeHttpUrl(rec.sourceUrl), rec.id).toMatch(/^https:\/\//);
      }
    }
    for (const ch of OFFICIAL_CHANNELS) {
      expect(safeHttpUrl(ch.url), ch.id).toMatch(/^https:\/\//);
    }
  });
});
