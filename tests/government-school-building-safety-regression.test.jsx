import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MOCK_SERVICES } from '../src/data/services.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { PERMISSIONS } from '../src/services/accessControl.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { INITIAL_SAFETY_SOURCE_CATALOG } from '../src/features/government-school-building-safety/data/governmentSchoolBuildingSources.js';

describe('Government School Building Safety — Cross-Layer Regression Checks (#4290)', () => {
  it('keeps existing MOCK_SERVICES official URLs intact and safe', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(0);
    for (const svc of MOCK_SERVICES) {
      const url = svc.officialUrl || svc.applyUrl || svc.portalUrl;
      if (url) {
        expect(safeHttpUrl(url), svc.id).toMatch(/^https?:\/\//);
      }
    }
  });

  it('keeps all non-unavailable catalog URLs strictly HTTPS', () => {
    for (const rec of INITIAL_SAFETY_SOURCE_CATALOG) {
      if (rec.availabilityState !== 'unavailable') {
        expect(safeHttpUrl(rec.url), rec.id).toMatch(/^https:\/\//);
      }
    }
  });

  it('registers routes, RouteMetadata, diagnostics ROUTE_PATTERNS, and preserves existing school routes', () => {
    for (const path of [
      '/government-school-building-safety',
      '/school-building-safety-audit',
      '/services/government-school-building-safety',
    ]) {
      expect(ROUTE_PATTERNS).toContain(path);
      expect(resolveRouteMetadata(path).title).toContain('Government School Building Safety');
    }

    const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
    expect(app).toContain('path="/government-school-building-safety"');
    expect(app).toContain('path="/school-defect-register"');
    expect(app).toContain('path="/school-infrastructure-audit-quest"');
    expect(app).toContain('path="/school-zone-safety"');

    const navbar = readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8');
    expect(navbar).toContain("to: '/government-school-building-safety'");
    expect(navbar).toContain("to: '/school-zone-safety'");

    const services = readFileSync(new URL('../src/pages/Services.jsx', import.meta.url), 'utf8');
    expect(services).toContain("to: '/government-school-building-safety'");
  });

  it('registers RBAC permissions, consent-gated storage key, API handler, Firestore rules, and locale keys', () => {
    expect(PERMISSIONS['schoolBuildingSafety.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['schoolBuildingSafety.audit'].roles).toEqual(['admin']);
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_gov_school_building_safety_v1'].consentRequired).toBe(true);

    const api = readFileSync(new URL('../api/[...path].js', import.meta.url), 'utf8');
    expect(api).toContain('"government-school-building-safety": governmentSchoolBuildingSafety');
    expect(api).toContain('"government-school-building-safety",');

    const rules = readFileSync(new URL('../firebase/firestore.rules', import.meta.url), 'utf8');
    expect(rules).toContain('match /schoolBuildingSafetyReviews/{recordId}');
    expect(rules).toContain('match /schoolBuildingSafetyCorrections/{receiptCode}');
    expect(rules).toContain('match /schoolBuildingSafetyAudit/{auditId}');

    for (const code of ['en', 'hi', 'bn', 'ta']) {
      const dict = JSON.parse(readFileSync(new URL(`../src/locales/${code}.json`, import.meta.url), 'utf8'));
      expect(dict.nav.governmentSchoolBuildingSafety, code).toBeTruthy();
      expect(dict.schoolBuildingSafety.title, code).toBeTruthy();
    }
  });
});
