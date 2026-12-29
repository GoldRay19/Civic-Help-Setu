import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import WaterQualityIncidentExplainer from './WaterQualityIncidentExplainer.jsx';

describe('WaterQualityIncidentExplainer SSR safety', () => {
  it('renders cleanly to static HTML without browser globals', () => {
    const html = renderToStaticMarkup(
      <WaterQualityIncidentExplainer todayOverride="2026-12-29" />,
    );
    expect(html).toContain('Public Water Quality Incident Reporting and Laboratory Result Explainer');
    expect(html).toContain('Not a government service, legal determination');
    expect(html).toContain('https://delhijalboard.delhi.gov.in/daily-drinking-water-quality');
    expect(html).toContain('BIS IS 10500:2012');
  });
});
