/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOCK_SERVICES } from '../src/data/services.js';
import { CHALLAN_SOURCE_CATALOG } from '../src/data/trafficChallanReviewCatalog.js';
import { CHALLAN_STORAGE_KEY } from '../src/constants/trafficChallanReview.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';

const ROOT = process.cwd();

describe('Traffic E-Challan Evidence Review Workspace regression & discovery checks (#4299)', () => {
  it('registers primary, alias, and learn routes while preserving existing traffic e-challan features', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/traffic-echallan-review"');
    expect(appSource).toContain('path="/echallan-evidence-review"');
    expect(appSource).toContain('path="/services/traffic-echallan-review"');

    // Existing traffic e-challan routes remain intact
    expect(appSource).toContain('path="/traffic-echallan-workspace"');
    expect(appSource).toContain('path="/echallan-dispute"');
    expect(appSource).toContain('path="/traffic-fine-contest"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/traffic-echallan-review.js'),
      'utf8'
    );
    expect(learnRoute).toContain('challanReview/Navigator.jsx');

    const wrongVehicleLearnRoute = fs.readFileSync(
      path.join(
        ROOT,
        'src/learn/routes/traffic-e-challan-wrong-vehicle-or-duplicate-payment-dispute-guide.js'
      ),
      'utf8'
    );
    expect(wrongVehicleLearnRoute).toContain('traffic-e-challan-wrong-vehicle-or-duplicate-payment-dispute-guide');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/traffic-echallan-review'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/traffic-echallan-review'");

    for (const route of [
      '/traffic-echallan-review',
      '/echallan-evidence-review',
      '/services/traffic-echallan-review',
      '/learn/traffic-echallan-review',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('Traffic E-Challan Evidence Review');
    }

    expect(ROUTE_PATTERNS).toContain('/traffic-echallan-review');
    expect(ROUTE_PATTERNS).toContain('/echallan-evidence-review');
    expect(ROUTE_PATTERNS).toContain('/services/traffic-echallan-review');
    expect(STORAGE_INVENTORY_ALLOWLIST[CHALLAN_STORAGE_KEY]).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST[CHALLAN_STORAGE_KEY].consentRequired).toBe(true);
  });

  it('keeps existing MOCK_SERVICES official URLs intact and ensures every non-null challan catalog URL uses HTTPS', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
    for (const service of MOCK_SERVICES) {
      const url = service.officialUrl || service.applyUrl || service.portalUrl;
      if (url) {
        expect(safeHttpUrl(url), service.id).toMatch(/^https?:\/\//);
      }
    }

    for (const record of CHALLAN_SOURCE_CATALOG) {
      if (record.source.url !== null) {
        expect(record.source.url.startsWith('https://'), record.id).toBe(true);
        expect(() => new URL(record.source.url)).not.toThrow();
      }
    }
  });

  it('keeps API dispatcher mount and server-only Firestore rules intact', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"traffic-echallan-review": challanReview');
    expect(apiSource).toContain('"traffic-echallan-review",');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /challanSourceReviews/{recordId}');
    expect(rulesSource).toContain('match /challanCorrectionReports/{receiptCode}');
    expect(rulesSource).toContain('match /challanReviewAudit/{auditId}');
  });

  it('provides genuine multilingual UI labels across en, hi, bn, and ta without copying English', () => {
    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.trafficChallanReview, code).toBeTruthy();
      expect(loc.nav.trafficChallanReview).not.toBe(enLocale.nav.trafficChallanReview);
      expect(loc.challanReview.title, code).toBeTruthy();
      expect(loc.challanReview.title).not.toBe(enLocale.challanReview.title);
      expect(loc.challanReview.tabs.builder).not.toBe(enLocale.challanReview.tabs.builder);
    }
  });
});
