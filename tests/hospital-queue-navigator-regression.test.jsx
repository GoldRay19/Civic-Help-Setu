/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOSPITAL_QUEUE_SOURCE_CATALOG } from '../src/data/hospitalQueueNavigatorCatalog.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';

const ROOT = process.cwd();

describe('Hospital Queue Transparency & Appointment Access Navigator regression & discovery checks (#4301)', () => {
  it('registers primary, alias, learn, and existing hospital/queue routes without breaking prior features', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/hospital-queue-navigator"');
    expect(appSource).toContain('path="/government-hospital-queue-navigator"');
    expect(appSource).toContain('path="/services/hospital-queue-navigator"');

    // Existing hospital, patient-rights, and queue routes stay intact
    expect(appSource).toContain('path="/health-services"');
    expect(appSource).toContain('path="/hospital-grievance-escalation"');
    expect(appSource).toContain('path="/patient-rights-workflow"');
    expect(appSource).toContain('path="/public-health-facility-board"');
    expect(appSource).toContain('path="/office-queue-observatory"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/hospital-queue-navigator.js'),
      'utf8'
    );
    expect(learnRoute).toContain('hospitalQueueNavigator/Navigator.jsx');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/hospital-queue-navigator'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/hospital-queue-navigator'");

    for (const route of [
      '/hospital-queue-navigator',
      '/government-hospital-queue-navigator',
      '/services/hospital-queue-navigator',
      '/learn/hospital-queue-navigator',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('Government Hospital Queue Transparency');
    }

    expect(ROUTE_PATTERNS).toContain('/hospital-queue-navigator');
    expect(ROUTE_PATTERNS).toContain('/government-hospital-queue-navigator');
    expect(ROUTE_PATTERNS).toContain('/services/hospital-queue-navigator');
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_hospital_queue_navigator_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_hospital_queue_navigator_v1'].consentRequired).toBe(true);
  });

  it('keeps API dispatcher mount and server-only Firestore rules intact', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"hospital-queue-navigator": hospitalQueueNavigator');
    expect(apiSource).toContain('"hospital-queue-navigator",');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /hospitalQueueNavigatorReviews/{recordId}');
    expect(rulesSource).toContain('match /hospitalQueueNavigatorCorrections/{receiptCode}');
    expect(rulesSource).toContain('match /hospitalQueueNavigatorAudit/{auditId}');
  });

  it('ensures every non-null official source URL in the catalog uses HTTPS', () => {
    for (const record of HOSPITAL_QUEUE_SOURCE_CATALOG) {
      if (record.source.url !== null) {
        expect(record.source.url.startsWith('https://'), record.id).toBe(true);
        expect(() => new URL(record.source.url)).not.toThrow();
      }
    }
  });

  it('provides genuine multilingual UI labels across en, hi, bn, and ta without copying English', () => {
    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.hospitalQueueNavigator).toBeTruthy();
      expect(loc.nav.hospitalQueueNavigator).not.toBe(enLocale.nav.hospitalQueueNavigator);
      expect(loc.hospitalQueueNavigator.title).toBeTruthy();
      expect(loc.hospitalQueueNavigator.title).not.toBe(enLocale.hospitalQueueNavigator.title);
      expect(loc.hospitalQueueNavigator.tabs.navigator).not.toBe(
        enLocale.hospitalQueueNavigator.tabs.navigator
      );
    }
  });
});
