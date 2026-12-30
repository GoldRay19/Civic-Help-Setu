import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import StreetLightingFailureWardSlaMonitor from './StreetLightingFailureWardSlaMonitor.jsx';

describe('StreetLightingFailureWardSlaMonitor SSR', () => {
  it('renders cleanly without window or localStorage', () => {
    const html = renderToStaticMarkup(<StreetLightingFailureWardSlaMonitor />);
    expect(html).toContain('Street Lighting Failure Mapping');
    expect(html).toContain('Not a government service or live complaint portal');
    expect(html).toContain('112');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
