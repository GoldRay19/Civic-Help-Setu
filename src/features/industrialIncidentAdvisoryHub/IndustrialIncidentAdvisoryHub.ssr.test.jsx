import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routeDefs from '../../learn/routes/industrial-incident-advisory-hub.js';
import IndustrialIncidentAdvisoryHub from './IndustrialIncidentAdvisoryHub.jsx';

describe('IndustrialIncidentAdvisoryHub SSR and route contract', () => {
  it('exposes a single valid auto-discovered Learn route entry', () => {
    expect(routeDefs).toHaveLength(1);
    const [entry] = routeDefs;
    expect(entry.path).toBe('industrial-incident-advisory-hub');
    expect(typeof entry.title).toBe('string');
    expect(typeof entry.summary).toBe('string');
    expect(typeof entry.load).toBe('function');
  });

  it('renders safely on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <IndustrialIncidentAdvisoryHub referenceDate="2026-12-30" />
    );
    expect(html).toContain('Industrial Incident Public Advisory');
    expect(html).toContain('tel:112');
    expect(html).toContain('WITHDRAWN ALERT');
    expect(html).toContain('CONFLICTING OFFICIAL UPDATES');
  });
});
