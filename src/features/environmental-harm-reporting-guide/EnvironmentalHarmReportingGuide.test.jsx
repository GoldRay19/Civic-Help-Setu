import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import EnvironmentalHarmReportingGuide from './EnvironmentalHarmReportingGuide';

describe('EnvironmentalHarmReportingGuide page', () => {
  it('renders destination and incident-type filters', () => {
    const html = renderToStaticMarkup(<EnvironmentalHarmReportingGuide />);
    expect(html).toContain('International Environmental Harm Reporting');
    expect(html).toContain('Jurisdiction');
    expect(html).toContain('Incident type');
    expect(html).toContain('Ontario');
    expect(html).toContain('England');
  });

  it('separates official instructions from general preparation guidance', () => {
    const html = renderToStaticMarkup(<EnvironmentalHarmReportingGuide />);
    expect(html).toContain('Official authority instructions');
    expect(html).toContain('General preparation guidance');
    expect(html).toContain('Last verified');
  });

  it('includes factual report preparation and safe evidence checklist controls', () => {
    const html = renderToStaticMarkup(<EnvironmentalHarmReportingGuide />);
    expect(html).toContain('Prepare a factual incident note');
    expect(html).toContain('General public location');
    expect(html).toContain('Safe evidence checklist');
  });

  it('shows privacy and safety limitations', () => {
    const html = renderToStaticMarkup(<EnvironmentalHarmReportingGuide />);
    expect(html).toContain('passport number');
    expect(html).toContain('Do not enter contaminated areas');
    expect(html).toContain('does not investigate incidents');
  });

  it('registers the guide in the auto-discovered Learn route registry', () => {
    const route = readFileSync(new URL('../../learn/routes/environmental-harm-reporting-guide.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'environmental-harm-reporting-guide'");
    expect(route).toContain("import('../../features/environmental-harm-reporting-guide/EnvironmentalHarmReportingGuide.jsx')");
  });
});
