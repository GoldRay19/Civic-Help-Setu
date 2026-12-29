import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Workspace from './Workspace.jsx';
import routeDefs from '../../learn/routes/public-transport-accessibility-audit.js';

describe('PublicTransportAccessibilityAudit SSR & route registration', () => {
  it('renders standalone SSR markup with exactly one h1 and scope disclaimer', () => {
    const html = renderToStaticMarkup(<Workspace />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Transport Accessibility Audit and Barrier Resolution Portal');
    expect(html).toContain('not a government service');
    expect(html).toContain('https://dtc.delhi.gov.in/');
  });

  it('renders embedded SSR markup without duplicating h1', () => {
    const html = renderToStaticMarkup(<Workspace embedded />);
    expect((html.match(/<h1/g) || []).length).toBe(0);
    expect(html).toContain('<h2');
    expect(html).toContain('ptaa-embedded');
  });

  it('registers the auto-discovered learn route cleanly', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('public-transport-accessibility-audit');
    expect(routeDefs[0].title).toContain('Public Transport Accessibility Audit');
    expect(typeof routeDefs[0].load).toBe('function');
  });
});
