/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIGNAL_SAFETY_SOURCE_CATALOG } from '../src/data/trafficSignalSafetyCatalog.js';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';

const ROOT = process.cwd();

describe('Traffic Signal Failure & Junction Safety Coordinator regression & discovery checks (#4300)', () => {
  it('registers primary, alias, learn, and existing signal/road routes without breaking prior features', () => {
    const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSource).toContain('path="/traffic-signal-junction-safety"');
    expect(appSource).toContain('path="/junction-safety-coordinator"');
    expect(appSource).toContain('path="/services/traffic-signal-junction-safety"');

    // Existing signal, crossing, and road safety routes remain intact
    expect(appSource).toContain('path="/signal-outage-reports"');
    expect(appSource).toContain('path="/traffic-signal-outages"');
    expect(appSource).toContain('path="/road-safety"');
    expect(appSource).toContain('path="/road-sign-inspections"');
    expect(appSource).toContain('path="/pedestrian-barrier-map"');

    const learnRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/traffic-signal-junction-safety.js'),
      'utf8'
    );
    expect(learnRoute).toContain('trafficSignalSafety/JunctionSafetyCoordinator.jsx');

    const crossingHubRoute = fs.readFileSync(
      path.join(ROOT, 'src/learn/routes/pedestrian-crossing-signal-fault-hub.js'),
      'utf8'
    );
    expect(crossingHubRoute).toContain('PedestrianCrossingSignalFaultHub.jsx');
  });

  it('wires Navbar, Services directory, RouteMetadata, diagnostics ROUTE_PATTERNS, and storage allowlist', () => {
    const navSource = fs.readFileSync(path.join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSource).toContain("to: '/traffic-signal-junction-safety'");

    const servicesSource = fs.readFileSync(path.join(ROOT, 'src/pages/Services.jsx'), 'utf8');
    expect(servicesSource).toContain("to: '/traffic-signal-junction-safety'");

    for (const route of [
      '/traffic-signal-junction-safety',
      '/junction-safety-coordinator',
      '/services/traffic-signal-junction-safety',
      '/learn/traffic-signal-junction-safety',
    ]) {
      expect(resolveRouteMetadata(route).title).toContain('Traffic Signal Failure');
    }

    expect(ROUTE_PATTERNS).toContain('/traffic-signal-junction-safety');
    expect(ROUTE_PATTERNS).toContain('/junction-safety-coordinator');
    expect(ROUTE_PATTERNS).toContain('/services/traffic-signal-junction-safety');
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_traffic_signal_junction_safety_v1']).toBeDefined();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_traffic_signal_junction_safety_v1'].consentRequired).toBe(true);
  });

  it('keeps API dispatcher mount and server-only Firestore rules intact', () => {
    const apiSource = fs.readFileSync(path.join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSource).toContain('"traffic-signal-junction-safety": trafficSignalSafety');
    expect(apiSource).toContain('"traffic-signal-junction-safety",');

    const rulesSource = fs.readFileSync(path.join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rulesSource).toContain('match /trafficSignalSafetyReviews/{recordId}');
    expect(rulesSource).toContain('match /trafficSignalSafetyCorrections/{receiptCode}');
    expect(rulesSource).toContain('match /trafficSignalSafetyAudit/{auditId}');
  });

  it('ensures every non-null official source URL in the catalog uses HTTPS', () => {
    for (const record of SIGNAL_SAFETY_SOURCE_CATALOG) {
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
      expect(loc.nav.trafficSignalSafety).toBeTruthy();
      expect(loc.nav.trafficSignalSafety).not.toBe(enLocale.nav.trafficSignalSafety);
      expect(loc.trafficSignalSafety.title).toBeTruthy();
      expect(loc.trafficSignalSafety.title).not.toBe(enLocale.trafficSignalSafety.title);
      expect(loc.trafficSignalSafety.tabs.coordinator).not.toBe(
        enLocale.trafficSignalSafety.tabs.coordinator
      );
    }
  });
});
