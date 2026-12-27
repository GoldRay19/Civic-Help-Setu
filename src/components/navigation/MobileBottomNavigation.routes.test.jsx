import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MOBILE_NAV_ITEMS } from './MobileBottomNavigation';

const appSource = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');

describe('mobile navigation route contract', () => {
  it('points every mobile navigation item at a registered application route', () => {
    MOBILE_NAV_ITEMS.forEach(({ to }) => {
      expect(appSource, `expected App.jsx to register ${to}`).toContain(`path="${to}"`);
    });
  });
});
