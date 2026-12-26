import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/office-accessibility-visit-coordinator.js';
import OfficeAccessibilityCoordinator from './OfficeAccessibilityCoordinator.jsx';

describe('OfficeAccessibilityCoordinator SSR & learn route contract (#5507)', () => {
  it('exposes a valid auto-discovered learn route entry', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('office-accessibility-visit-coordinator');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toContain('Government Office Accessibility');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with source dates, non-inference policy, and zero diagnosis requirement', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OfficeAccessibilityCoordinator referenceDate="2026-12-26" />
      </MemoryRouter>,
    );

    expect(html).toContain(
      'Government Office Accessibility Accommodation Request and Visit Readiness Coordinator',
    );
    expect(html).toContain('No medical diagnosis is required');
    expect(html).toContain('Legally required accommodation');
    expect(html).toContain('Voluntarily reported amenity');
    expect(html).toContain('Unknown / not verified');
    expect(html).toContain('Verification Date:');
  });
});
