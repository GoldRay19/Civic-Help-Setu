/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BASELINE_RECORDS } from '../src/features/5233-public-government-pension-family-benefit-transition/catalog.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';

const ROOT = process.cwd();

describe('Public Government Pension Family Benefit Transition & Document Readiness Planner regression (#5233)', () => {
  it('registers #5233 routes while preserving existing pension and bereavement routes', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/pension-family-transition"');
    expect(appSource).toContain('path="/services/pension-family-transition"');

    // Existing pension & bereavement routes remain intact
    expect(appSource).toContain('path="/pension-life-certificate"');
    expect(appSource).toContain('path="/senior-pension-life-certificate"');
    expect(appSource).toContain('path="/disability-pension-verification"');
    expect(appSource).toContain('path="/bereavement-planner"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/5233-public-government-pension-family-benefit-transition.js'),
      'utf8'
    );
    expect(learnRoute).toContain('PensionFamilyTransitionWorkspace.jsx');
    expect(fs.existsSync(path.join(ROOT, 'src/learn/routes/family-transition.js'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/learn/routes/pension-life-certificate-recovery-guide.js'))).toBe(true);
  });

  it('wires Navbar, Services, RouteMetadata, ROUTE_PATTERNS, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/pension-family-transition'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/pension-family-transition'");

    for (const route of [
      '/pension-family-transition',
      '/services/pension-family-transition',
      '/learn/5233-public-government-pension-family-benefit-transition',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('Pension Family Benefit Transition');
      expect(ROUTE_PATTERNS).toContain(route);
    }

    expect(STORAGE_INVENTORY_ALLOWLIST['chs_pension_family_transition_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_pension_family_transition_v1'].consentRequired).toBe(true);
  });

  it('wires API dispatcher mount, server-only Firestore rules, and operations documentation', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"pension-family-transition": pensionFamilyTransition');
    expect(apiSource).toContain('"pension-family-transition",');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /pensionFamilyTransitionRecords/{recordId}');
    expect(rulesSource).toContain('match /pensionFamilyTransitionObservations/{receiptCode}');
    expect(rulesSource).toContain('match /pensionFamilyTransitionAudit/{auditId}');

    const docSource = fs.readFileSync(path.join(ROOT, 'docs/pension-family-benefit-transition.md'), 'utf8');
    expect(docSource).toContain('Data Ownership');
    expect(docSource).toContain('Source-Review Cadence');
    expect(docSource).toContain('Moderation Responsibilities');
    expect(docSource).toContain('Known Limitations');
    expect(docSource).toContain('Migration & Rollback');
  });

  it('ensures HTTPS official URLs and genuine translations across en, hi, bn, and ta', () => {
    for (const record of BASELINE_RECORDS) {
      expect(record.sourceUrl.startsWith('https://')).toBe(true);
      expect(() => new URL(record.sourceUrl)).not.toThrow();
    }

    const enLocale = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    for (const code of ['hi', 'bn', 'ta']) {
      const loc = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      expect(loc.nav.pensionFamilyTransition).toBeTruthy();
      expect(loc.nav.pensionFamilyTransition).not.toBe(enLocale.nav.pensionFamilyTransition);
      expect(loc.pensionFamilyTransition.title).toBeTruthy();
      expect(loc.pensionFamilyTransition.title).not.toBe(enLocale.pensionFamilyTransition.title);
      expect(loc.pensionFamilyTransition.tabs.finder).not.toBe(enLocale.pensionFamilyTransition.tabs.finder);
    }
  });
});
