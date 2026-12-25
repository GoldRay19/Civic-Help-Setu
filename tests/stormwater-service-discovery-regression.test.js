import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOCK_SERVICES } from '../src/data/services.js';
import { STORMWATER_SOURCE_CATALOG } from '../src/data/stormwaterSourceCatalog.js';
import { safeHttpUrl } from '../src/utils/safeContent.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('stormwater accountability — service discovery & official-link regression checks (#4306)', () => {
  it('keeps existing MOCK_SERVICES official URLs intact and safe', () => {
    expect(Array.isArray(MOCK_SERVICES)).toBe(true);
    expect(MOCK_SERVICES.length).toBeGreaterThan(0);

    const urls = MOCK_SERVICES
      .map((s) => s.officialUrl || s.applyUrl || s.portalUrl)
      .filter(Boolean);
    urls.forEach((url) => {
      expect(safeHttpUrl(url), `unsafe service URL: ${url}`).toMatch(/^https?:\/\//);
    });
  });

  it('keeps every stormwater catalog URL and contactDestination strictly HTTPS and safe', () => {
    STORMWATER_SOURCE_CATALOG.forEach((rec) => {
      expect(safeHttpUrl(rec.url), `${rec.id} url`).toMatch(/^https:\/\//);
      if (rec.contactDestination) {
        expect(safeHttpUrl(rec.contactDestination), `${rec.id} contactDestination`).toMatch(/^https:\/\//);
      }
    });
  });

  it('wires /stormwater-accountability without breaking existing flood and drainage routes', () => {
    const appSrc = readFileSync(join(ROOT, 'src/App.jsx'), 'utf8');
    expect(appSrc).toContain('path="/stormwater-accountability"');
    expect(appSrc).toContain('path="/urban-flood-accountability"');
    expect(appSrc).toContain('path="/flood-board"');
    expect(appSrc).toContain('path="/flood-depth-reports"');
    expect(appSrc).toContain('path="/municipal-stormwater-reporting"');
    expect(appSrc).toContain('path="/municipal-desilting-schedule"');

    const navSrc = readFileSync(join(ROOT, 'src/components/Navbar.jsx'), 'utf8');
    expect(navSrc).toContain("to: '/stormwater-accountability'");
    expect(navSrc).toContain("to: '/flood-board'");
    expect(navSrc).toContain("to: '/municipal-stormwater-reporting'");
    expect(navSrc).toContain("to: '/municipal-desilting-schedule'");

    const enLocale = JSON.parse(readFileSync(join(ROOT, 'src/locales/en.json'), 'utf8'));
    expect(enLocale.nav.stormwaterAccountability).toBe('Stormwater Accountability');
    expect(enLocale.stormwaterAccountability.title).toBeTruthy();

    const rules = readFileSync(join(ROOT, 'firebase/firestore.rules'), 'utf8');
    expect(rules).toContain('match /stormwaterSourceReviews/{recordId}');
    expect(rules).toContain('match /stormwaterCorrectionReports/{receiptCode}');
    expect(rules).toContain('match /stormwaterReviewAudit/{auditId}');

    const apiSrc = readFileSync(join(ROOT, 'api/[...path].js'), 'utf8');
    expect(apiSrc).toContain('"stormwater-accountability"');
  });
});
