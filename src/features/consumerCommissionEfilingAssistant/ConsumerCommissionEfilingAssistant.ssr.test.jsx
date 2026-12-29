import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Workspace from './Workspace.jsx';

describe('ConsumerCommissionEfilingAssistant SSR safety', () => {
  it('renders standalone markup with one h1 and official e-Jagriti link without browser globals', () => {
    const html = renderToStaticMarkup(<Workspace referenceDate="2026-12-29" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Consumer Commission E-Filing Readiness and Case Progress Assistant');
    expect(html).toContain('not</strong> a government');
    expect(html).toContain('https://e-jagriti.gov.in/');
    expect(html).toContain('Storage disclosure');
  });

  it('demotes hero heading to h2 when embedded in InternationalSupportHub', () => {
    const html = renderToStaticMarkup(<Workspace embedded referenceDate="2026-12-29" />);
    expect((html.match(/<h1/g) || []).length).toBe(0);
    expect(html).toContain('<h2');
  });
});
