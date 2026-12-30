import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PensionReconciliationResolution6912 from './PensionReconciliationResolution6912.jsx';

describe('PensionReconciliationResolution6912 SSR safety', () => {
  it('renders cleanly to static HTML without browser globals', () => {
    const html = renderToStaticMarkup(<PensionReconciliationResolution6912 asOfDate="2026-12-30" />);
    expect(html).toContain('<h1');
    expect(html).toContain('Pension Disbursement Reconciliation');
    expect(html).toContain('not a government service');
    expect(html).toContain('#6912');
  });
});
