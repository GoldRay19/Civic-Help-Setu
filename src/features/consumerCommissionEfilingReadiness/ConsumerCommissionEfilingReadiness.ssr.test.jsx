import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ConsumerCommissionEfilingReadiness from './ConsumerCommissionEfilingReadiness.jsx';

describe('ConsumerCommissionEfilingReadiness SSR safety', () => {
  it('renders cleanly in Node without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConsumerCommissionEfilingReadiness />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Consumer Commission E-Filing Readiness and Case Progress Assistant');
    expect(html).toContain('not a government service');
    expect(html).toContain('https://e-jagriti.gov.in/');
  });
});
