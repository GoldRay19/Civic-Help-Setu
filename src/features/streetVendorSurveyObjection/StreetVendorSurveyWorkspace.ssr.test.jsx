import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeDefs from '../../learn/routes/street-vendor-survey-objection.js';
import StreetVendorSurveyWorkspace from './StreetVendorSurveyWorkspace.jsx';

describe('StreetVendorSurveyWorkspace SSR & Route (#5480)', () => {
  it('renders complete SSR markup with non-adjudication notice, metadata, scenarios, and verified sources', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <StreetVendorSurveyWorkspace />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Non-Adjudication Notice');
    expect(html).toContain('does not determine vending entitlement');
    expect(html).toContain('Schema v1.0.0');
    expect(html).toContain('Data v2026.12.2');
    expect(html).toContain('Missing Survey Entry');
    expect(html).toContain('Duplicate Certificates');
    expect(html).toContain('Zone Revision');
    expect(html).toContain('Renewal Delay');
    expect(html).toContain('Changed Committee Jurisdiction');
    expect(html).toContain('Statutory vs. Local');
    expect(html).toContain('Evidence Checklist');
    expect(html).toContain('Hearings &amp; Updates');
    expect(html).toContain('Print &amp; Export');
    expect(html).toContain('https://www.indiacode.nic.in/bitstream/123456789/19057/1/sv_act_2014.pdf');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).toContain('https://rtionline.gov.in/');
    expect(html).toContain('https://services.india.gov.in/');
    expect(html).toContain('https://pmsvanidhi.mohua.gov.in/');
  });

  it('registers a valid learn route definition pointing to the workspace component', async () => {
    expect(Array.isArray(routeDefs)).toBe(true);
    expect(routeDefs.length).toBe(1);
    const [route] = routeDefs;
    expect(route.path).toBe('street-vendor-survey-objection');
    expect(route.path.startsWith('/')).toBe(false);
    expect(route.title).toBeTruthy();
    expect(typeof route.load).toBe('function');

    const loadedModule = await route.load();
    expect(loadedModule.default).toBe(StreetVendorSurveyWorkspace);
  });

  it('does not collide with any other path in src/learn/routes', () => {
    const modules = import.meta.glob('../../learn/routes/*.js', { eager: true });
    const allPaths = Object.values(modules).flatMap((m) => (m.default || []).map((d) => d.path));
    const uniquePaths = new Set(allPaths);
    expect(uniquePaths.size).toBe(allPaths.length);
    expect(uniquePaths.has('street-vendor-survey-objection')).toBe(true);
  });
});
