// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/emergency-market-closure-price-grievance-navigator.js';
import EmergencyMarketPriceGrievanceNavigator from './EmergencyMarketPriceGrievanceNavigator.jsx';

describe('Issue #8130 Learn route discovery and SSR safety', () => {
  it('exposes a valid auto-discovered Learn route entry with loader', async () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('emergency-market-closure-price-grievance-navigator');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.title).toBe('string');
    expect(typeof entry.summary).toBe('string');
    expect(typeof entry.load).toBe('function');

    const loaded = await entry.load();
    expect(loaded.default).toBe(EmergencyMarketPriceGrievanceNavigator);
  });

  it('renders cleanly during SSR without window or browser-storage access', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyMarketPriceGrievanceNavigator referenceTimestamp="2026-12-30T16:55:00+05:30" />
      </MemoryRouter>
    );
    expect(html).toContain('Emergency Market Closure, Essential Goods');
    expect(html).toContain('does not promise stock availability');
    expect(html).toContain('https://consumerhelpline.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
  });
});
