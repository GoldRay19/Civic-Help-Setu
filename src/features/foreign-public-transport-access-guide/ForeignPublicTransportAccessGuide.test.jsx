import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ForeignPublicTransportAccessGuide from './ForeignPublicTransportAccessGuide';

describe('ForeignPublicTransportAccessGuide page', () => {
  it('renders destination, access need and transport mode filters', () => {
    const html = renderToStaticMarkup(<ForeignPublicTransportAccessGuide />);
    expect(html).toContain('Foreign Public Transport Accessibility and Assistance Booking Guide');
    expect(html).toContain('Destination city');
    expect(html).toContain('Access need');
    expect(html).toContain('Transport mode');
    expect(html).toContain('London');
    expect(html).toContain('Toronto');
  });

  it('shows official operator instructions and visitor guidance', () => {
    const html = renderToStaticMarkup(<ForeignPublicTransportAccessGuide />);
    expect(html).toContain('Official information');
    expect(html).toContain('Visitor and practical guidance');
    expect(html).toContain('Turn Up and Go');
    expect(html).toContain('Advance booking');
  });

  it('provides a general accessible journey planner and operator request builder', () => {
    const html = renderToStaticMarkup(<ForeignPublicTransportAccessGuide />);
    expect(html).toContain('Create an accessible journey checklist');
    expect(html).toContain('Prepare a message to the transport operator');
    expect(html).toContain('Prepare assistance request');
  });

  it('communicates privacy and no-booking limitations', () => {
    const html = renderToStaticMarkup(<ForeignPublicTransportAccessGuide />);
    expect(html).toContain('diagnosis details');
    expect(html).toContain('does not reserve transport');
    expect(html).toContain('visitor eligibility');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/foreign-public-transport-access-guide.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'foreign-public-transport-access-guide'");
    expect(route).toContain("import('../../features/foreign-public-transport-access-guide/ForeignPublicTransportAccessGuide.jsx')");
  });
});
