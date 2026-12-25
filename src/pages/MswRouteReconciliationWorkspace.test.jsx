import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import MswRouteReconciliationWorkspace from './MswRouteReconciliationWorkspace';

describe('MswRouteReconciliationWorkspace', () => {
  it('renders the main heading and key section headings', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('MSW Collection Route and Missed-Pickup Reconciliation');
  });

  it('renders the ward filter with all monitored wards', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('All Monitored Wards');
    expect(html).toContain('Koramangala Ward 151');
    expect(html).toContain('Saket Ward S-12');
    expect(html).toContain('Reset all');
  });

  it('renders the report observation form with required fields', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('Report a Missed Collection Observation');
    expect(html).toContain('Street or Lane Name');
    expect(html).toContain('Submit Observation');
  });

  it('renders the export section', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('Export Reconciliation Checklist');
    expect(html).toContain('Generate checklist');
  });

  it('renders the loading state text', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('Loading route reconciliation data');
  });

  it('contains a PII warning in the form', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('no house numbers');
    expect(html).toContain('Aadhaar');
  });

  it('contains reference to Solid Waste Management Rules', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('Solid Waste Management Rules 2016');
  });

  it('shows the reset filters control', () => {
    const html = renderToStaticMarkup(<MswRouteReconciliationWorkspace />);
    expect(html).toContain('Reset all');
  });
});
