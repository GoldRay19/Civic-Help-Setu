import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveRouteMetadata } from '../src/components/RouteMetadata.jsx';
import { ROUTE_PATTERNS } from '../src/utils/diagnostics.js';
import { PERMISSIONS } from '../src/services/accessControl.js';
import { STORAGE_INVENTORY_ALLOWLIST } from '../src/services/sensitiveStorageGuardService.js';

describe('urban tree census & citizen objection register cross-layer regression', () => {
  it('registers route metadata and diagnostics route patterns for primary and alias paths', () => {
    for (const path of [
      '/urban-tree-census-register',
      '/tree-census-register',
      '/tree-objection-register',
    ]) {
      const meta = resolveRouteMetadata(path);
      expect(meta.title).toContain('Urban Tree Census');
      expect(ROUTE_PATTERNS).toContain(path);
    }
  });

  it('registers admin-only permissions and consent-gated storage allowlist key', () => {
    expect(PERMISSIONS['urbanTreeCensus.review'].roles).toEqual(['admin']);
    expect(PERMISSIONS['urbanTreeCensus.audit'].roles).toEqual(['admin']);
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_urban_tree_census_v1']).toBeTruthy();
    expect(STORAGE_INVENTORY_ALLOWLIST['chs_urban_tree_census_v1'].consentRequired).toBe(true);
  });

  it('wires discoverable links in App, Navbar, Services, and all four locale files', () => {
    const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8');
    const services = readFileSync(new URL('../src/pages/Services.jsx', import.meta.url), 'utf8');
    const en = JSON.parse(readFileSync(new URL('../src/locales/en.json', import.meta.url), 'utf8'));
    const hi = JSON.parse(readFileSync(new URL('../src/locales/hi.json', import.meta.url), 'utf8'));
    const bn = JSON.parse(readFileSync(new URL('../src/locales/bn.json', import.meta.url), 'utf8'));
    const ta = JSON.parse(readFileSync(new URL('../src/locales/ta.json', import.meta.url), 'utf8'));

    expect(app).toContain('/urban-tree-census-register');
    expect(navbar).toContain('/urban-tree-census-register');
    expect(services).toContain('/urban-tree-census-register');

    for (const [name, dict] of Object.entries({ en, hi, bn, ta })) {
      expect(dict.nav.urbanTreeCensusRegister, name).toBeTruthy();
      expect(dict.urbanTreeCensus.title, name).toBeTruthy();
      expect(dict.urbanTreeCensus.tabs.register, name).toBeTruthy();
    }
  });
});
