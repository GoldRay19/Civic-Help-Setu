import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import Workspace from './Workspace.jsx';

describe('ElectricitySmartMeterDispute SSR safety', () => {
  it('renders standalone markup with one h1 and no browser globals required', () => {
    const html = renderToStaticMarkup(<Workspace referenceDate="2026-12-29" />);
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Electricity Smart Meter Dispute and Billing Anomaly Investigation');
    expect(html).toContain('not</strong> a government service');
    expect(html).toContain('https://powermin.gov.in/');
  });

  it('demotes hero heading to h2 when embedded in InternationalSupportHub', () => {
    const html = renderToStaticMarkup(<Workspace embedded referenceDate="2026-12-29" />);
    expect((html.match(/<h1/g) || []).length).toBe(0);
    expect(html).toContain('<h2');
  });
});
