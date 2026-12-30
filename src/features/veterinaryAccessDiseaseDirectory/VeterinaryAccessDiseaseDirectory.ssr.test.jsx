import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import VeterinaryAccessDiseaseDirectory from './VeterinaryAccessDiseaseDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('VeterinaryAccessDiseaseDirectory SSR & route registration', () => {
  it('renders cleanly on the server with one h1, helpline 1962, and official gov.in links', () => {
    const html = renderToStaticMarkup(<VeterinaryAccessDiseaseDirectory />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Veterinary Hospital Access');
    expect(html).toContain('1962');
    expect(html).toContain('https://www.dahd.gov.in/schemes-programmes/lhdcp');
    expect(html).toContain('https://development.delhi.gov.in/development/24-x-7-emergency-services-veterinary-hospital-tis-hazari');
  });

  it('registers the learn route cleanly with a loader', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default);
    const match = defs.find((d) => d.path === 'veterinary-access-disease-directory');
    expect(match).toBeDefined();
    expect(typeof match.load).toBe('function');
    expect(match.title).toContain('Veterinary');
  });
});
