import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/fire-safety-certificate-verification-building-complaint-navigator.js';
import FireSafetyBuildingComplaintNavigator from './FireSafetyBuildingComplaintNavigator.jsx';

describe('FireSafetyBuildingComplaintNavigator SSR & route registration', () => {
  it('registers the auto-discovered learn route cleanly', () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs).toHaveLength(1);
    const entry = routeDefs[0];
    expect(entry.path).toBe('fire-safety-certificate-verification-building-complaint-navigator');
    expect(entry.title).toContain('Fire Safety Certificate Verification');
    expect(typeof entry.load).toBe('function');
  });

  it('renders valid static HTML with emergency numbers and independent notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <FireSafetyBuildingComplaintNavigator referenceDate="2026-12-29" />
      </MemoryRouter>,
    );
    expect(html).toContain('Fire Safety Certificate Verification');
    expect(html).toContain('Call 101');
    expect(html).toContain('Call 112');
    expect(html).toContain('Independent informational platform');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
