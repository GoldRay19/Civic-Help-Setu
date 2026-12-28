import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import SoilReportExplainer from './SoilReportExplainer';

describe('SoilReportExplainer page', () => {
  it('renders official Soil Health Card source links and the 12 report parameters', () => {
    const html = renderToStaticMarkup(<SoilReportExplainer />);
    expect(html).toContain('Soil Health Card Portal');
    expect(html).toContain('Available Nitrogen (N)');
    expect(html).toContain('Available Phosphorus (P)');
    expect(html).toContain('Electrical Conductivity (EC)');
    expect(html).toContain('Organic Carbon (OC)');
  });

  it('requires report metadata and offers laboratory source verification', () => {
    const html = renderToStaticMarkup(<SoilReportExplainer />);
    expect(html).toContain('Record report provenance');
    expect(html).toContain('Laboratory name');
    expect(html).toContain('Public lab authorization');
  });

  it('does not prefill a guessed nutrient unit', () => {
    const html = renderToStaticMarkup(<SoilReportExplainer />);
    expect(html).toContain('Missing / not printed');
    expect(html).toContain('A value with a missing / unsupported unit must be flagged');
  });

  it('provides safe unit conversion and OCR manual-review tools', () => {
    const html = renderToStaticMarkup(<SoilReportExplainer />);
    expect(html).toContain('Convert only compatible units');
    expect(html).toContain('Correct extracted text against the original');
    expect(html).toContain('manually verify');
  });

  it('provides retest guidance and an agronomic safety disclaimer', () => {
    const html = renderToStaticMarkup(<SoilReportExplainer />);
    expect(html).toContain('Retest and correction');
    expect(html).toContain('does not prescribe fertilizer doses');
    expect(html).toContain('District Agriculture Officer');
  });

  it('registers the route and Explore navigation entry', () => {
    const app = readFileSync(new URL('../../App.jsx', import.meta.url), 'utf8');
    const navbar = readFileSync(new URL('../../components/Navbar.jsx', import.meta.url), 'utf8');
    expect(app).toContain('<Route path="/soil-report-explainer" element={<SoilReportExplainer />} />');
    expect(navbar).toContain("to: '/soil-report-explainer'");
  });
});
