/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { PUBLISHED_REGISTER_RECORDS } from '../src/features/5231-public-government-school-meal-quality-inspection/catalog.js';

const ROOT = process.cwd();

describe('Public Government School Meal Quality Inspection Register regression & routing (#5231)', () => {
  it('registers #5231 routes while keeping existing school and #4289 routes intact', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/school-meal-inspection-register"');
    expect(appSource).toContain('path="/services/school-meal-inspection-register"');
    // Existing Civic Help Setu school routes preserved
    expect(appSource).toContain('path="/school-midday-meal-oversight"');
    expect(appSource).toContain('path="/school-defect-register"');
    expect(appSource).toContain('path="/government-school-building-safety"');
    expect(appSource).toContain('path="/school-disability-accommodation-planner"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/5231-public-government-school-meal-quality-inspection.js'),
      'utf8'
    );
    expect(learnRoute).toContain('SchoolMealInspectionRegister.jsx');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/school-meal-inspection-register'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/school-meal-inspection-register'");

    for (const route of [
      '/school-meal-inspection-register',
      '/services/school-meal-inspection-register',
      '/learn/5231-public-government-school-meal-quality-inspection',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('School Meal Quality Inspection');
    }

    expect(ROUTE_PATTERNS).toContain('/school-meal-inspection-register');
    expect(ROUTE_PATTERNS).toContain('/services/school-meal-inspection-register');
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_school_meal_inspection_register_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_school_meal_inspection_register_v1'].consentRequired).toBe(true);
  });

  it('keeps API dispatcher mount, Firestore rules, and documentation in sync', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"school-meal-inspection-register": schoolMealInspectionRegister');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /schoolMealInspectionRecords/{recordId}');
    expect(rulesSource).toContain('match /schoolMealInspectionObservations/{receiptCode}');
    expect(rulesSource).toContain('match /schoolMealInspectionAudit/{auditId}');

    const docSource = fs.readFileSync(path.join(ROOT, 'docs/school-meal-inspection-register.md'), 'utf8');
    expect(docSource).toContain('Data Ownership');
    expect(docSource).toContain('Source-Review Cadence');
    expect(docSource).toContain('Moderation Responsibilities');
    expect(docSource).toContain('Rollback');
  });

  it('ensures curated baseline URLs use HTTPS and locales provide genuine translations', () => {
    for (const record of PUBLISHED_REGISTER_RECORDS) {
      expect(record.sourceUrl.startsWith('https://')).toBe(true);
      expect(() => new URL(record.sourceUrl)).not.toThrow();
    }

    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.schoolMealInspectionRegister).toBeTruthy();
      expect(loc.nav.schoolMealInspectionRegister).not.toBe(enLocale.nav.schoolMealInspectionRegister);
      expect(loc.schoolMealInspectionRegister.title).toBeTruthy();
      expect(loc.schoolMealInspectionRegister.title).not.toBe(enLocale.schoolMealInspectionRegister.title);
    }
  });
});
