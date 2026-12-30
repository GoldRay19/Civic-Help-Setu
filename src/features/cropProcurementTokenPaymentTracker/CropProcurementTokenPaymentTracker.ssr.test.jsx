import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CropProcurementTokenPaymentTracker from './CropProcurementTokenPaymentTracker.jsx';

describe('CropProcurementTokenPaymentTracker SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker />
      </MemoryRouter>,
    );
    expect(html).toContain('Crop Procurement Token &amp; Payment Delay Tracker');
    expect(html).toContain('No Live Portal Status');
    expect(html).toContain('Official Procurement Centre Registration');
  });
});
