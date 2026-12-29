import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PensionDisbursementReconciliation from './PensionDisbursementReconciliation.jsx';

describe('PensionDisbursementReconciliation SSR safety', () => {
  it('renders cleanly to static markup without window or localStorage dependencies', () => {
    const html = renderToStaticMarkup(<PensionDisbursementReconciliation />);
    expect(html).toContain('Pension Disbursement Reconciliation &amp; Missing-Payment Resolution');
    expect(html).toContain('not a government service');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('https://');
  });
});
