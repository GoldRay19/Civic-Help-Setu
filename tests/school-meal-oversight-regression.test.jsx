/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SCHOOL_MEAL_SOURCE_CATALOG } from '../src/data/schoolMealCatalog.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';

const ROOT = process.cwd();

describe('School Midday Meal Quality & Delivery Oversight regression & discovery checks (#4289)', () => {
  it('registers primary, alias, and existing school-meal routes without breaking prior features', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/school-midday-meal-oversight"');
    expect(appSource).toContain('path="/school-meal-oversight"');
    expect(appSource).toContain('path="/services/school-midday-meal-oversight"');
    // Preserve existing school routes
    expect(appSource).toContain('path="/school-defect-register"');
    expect(appSource).toContain('path="/school-disability-accommodation-planner"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/school-meal-oversight.js'),
      'utf8'
    );
    expect(learnRoute).toContain('schoolMealOversight/Navigator.jsx');

    const wsFile = fs.readFileSync(
      path.join(ROOT, 'src/data/recordWorkspaces/school-meal-service-record.js'),
      'utf8'
    );
    expect(wsFile).toContain('export function dayOutcome');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/school-midday-meal-oversight'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/school-midday-meal-oversight'");

    for (const route of [
      '/school-midday-meal-oversight',
      '/school-meal-oversight',
      '/services/school-midday-meal-oversight',
      '/learn/school-meal-oversight',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('School Midday Meal Quality');
    }

    expect(ROUTE_PATTERNS).toContain('/school-midday-meal-oversight');
    expect(ROUTE_PATTERNS).toContain('/school-meal-oversight');
    expect(ROUTE_PATTERNS).toContain('/services/school-midday-meal-oversight');
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_school_meal_oversight_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_school_meal_oversight_v1'].consentRequired).toBe(true);
  });

  it('keeps API dispatcher mount and server-only Firestore rules intact', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"school-meal-oversight": schoolMealOversight');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /schoolMealOversightReviews/{recordId}');
    expect(rulesSource).toContain('match /schoolMealCorrections/{receiptCode}');
    expect(rulesSource).toContain('match /schoolMealAudit/{auditId}');
  });

  it('ensures all official source URLs in the catalog use HTTPS with no unsafe schemes', () => {
    for (const record of SCHOOL_MEAL_SOURCE_CATALOG) {
      expect(record.source.url.startsWith('https://'), record.id).toBe(true);
      expect(() => new URL(record.source.url)).not.toThrow();
    }
  });

  it('provides genuine multilingual UI labels across en, hi, bn, and ta without copying English', () => {
    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.schoolMealOversight).toBeTruthy();
      expect(loc.nav.schoolMealOversight).not.toBe(enLocale.nav.schoolMealOversight);
      expect(loc.schoolMealOversight.title).toBeTruthy();
      expect(loc.schoolMealOversight.title).not.toBe(enLocale.schoolMealOversight.title);
      expect(loc.schoolMealOversight.tabs.builder).not.toBe(
        enLocale.schoolMealOversight.tabs.builder
      );
    }
  });
});
