// @vitest-environment jsdom
/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { MOCK_SERVICES } from '../src/data/services.js';
import GovernmentCollegeAntiRaggingNavigatorPage from '../src/pages/GovernmentCollegeAntiRaggingNavigatorPage.jsx';
import { INITIAL_ANTI_RAGGING_RECORDS } from '../src/features/nsoc26-5235-government-college-anti-ragging-navigator/catalog.js';
import { ANTI_RAGGING_STORAGE_KEY } from '../src/features/nsoc26-5235-government-college-anti-ragging-navigator/storage.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { PERMISSIONS } from '../src/services/accessControl.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';

const ROOT = process.cwd();

describe('Public Government College Anti-Ragging Navigator — Cross-Layer Regression (#5235)', () => {
  it('registers primary, alias, and learn routes while preserving existing anti-ragging and grievance routes', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/government-college-anti-ragging-navigator"');
    expect(appSource).toContain('path="/college-anti-ragging-navigator"');
    expect(appSource).toContain('path="/services/government-college-anti-ragging-navigator"');

    // Existing routes remain intact
    expect(appSource).toContain('path="/anti-ragging-support"');
    expect(appSource).toContain('path="/university-grievance-ombudsperson"');

    const legacyLearnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/government-college-anti-ragging-reporting-guide.js'),
      'utf8'
    );
    expect(legacyLearnRoute).toContain('collegeAntiRaggingGuide/CitizenServiceWorkspace.jsx');

    const newLearnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/government-college-anti-ragging-navigator.js'),
      'utf8'
    );
    expect(newLearnRoute).toContain('nsoc26-5235-government-college-anti-ragging-navigator/AntiRaggingNavigator.jsx');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, RBAC, storage guard, and API dispatcher', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/government-college-anti-ragging-navigator'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/government-college-anti-ragging-navigator'");

    for (const route of [
      '/government-college-anti-ragging-navigator',
      '/college-anti-ragging-navigator',
      '/services/government-college-anti-ragging-navigator',
      '/learn/government-college-anti-ragging-navigator',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('Anti-Ragging');
    }

    expect(ROUTE_PATTERNS).toContain('/government-college-anti-ragging-navigator');
    expect(ROUTE_PATTERNS).toContain('/college-anti-ragging-navigator');
    expect(ROUTE_PATTERNS).toContain('/services/government-college-anti-ragging-navigator');

    expect(PERMISSIONS['antiRaggingNavigator.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['antiRaggingNavigator.audit'].roles).toEqual(['admin']);
    expect(STORAGE_INVENTORY_ALLOWLIST[ANTI_RAGGING_STORAGE_KEY].consentRequired).toBe(true);

    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"government-college-anti-ragging-navigator": governmentCollegeAntiRaggingNavigator');
    expect(apiSource).toContain('"government-college-anti-ragging-navigator",');
  });

  it('keeps existing MOCK_SERVICES official URLs intact and ensures every non-null catalog sourceUrl uses HTTPS', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(20);
    for (const svc of MOCK_SERVICES) {
      const url = svc.officialUrl || svc.applyUrl || svc.portalUrl;
      if (url) {
        expect(safeHttpUrl(url), svc.id).toMatch(/^https?:\/\//);
      }
    }

    for (const rec of INITIAL_ANTI_RAGGING_RECORDS) {
      if (rec.sourceUrl !== null) {
        expect(safeHttpUrl(rec.sourceUrl), rec.id).toMatch(/^https:\/\//);
      }
    }
  });

  it('provides localized labels across en, hi, bn, and ta without leaving untranslated English', () => {
    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.governmentCollegeAntiRaggingNavigator, code).toBeTruthy();
      expect(loc.nav.governmentCollegeAntiRaggingNavigator).not.toBe(
        enLocale.nav.governmentCollegeAntiRaggingNavigator
      );
      expect(loc.antiRaggingNavigator.title, code).toBeTruthy();
      expect(loc.antiRaggingNavigator.title).not.toBe(enLocale.antiRaggingNavigator.title);
    }
  });

  it('mounts GovernmentCollegeAntiRaggingNavigatorPage cleanly inside router context', () => {
    render(
      <MemoryRouter>
        <GovernmentCollegeAntiRaggingNavigatorPage referenceDate="2026-12-28" />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Public Government College Anti-Ragging Complaint Process and Support Referral Navigator/i,
      })
    ).toBeTruthy();
  });
});
