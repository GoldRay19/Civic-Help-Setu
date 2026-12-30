import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RuralWaterAssetRepairTracker from './RuralWaterAssetRepairTracker.jsx';

describe('RuralWaterAssetRepairTracker SSR', () => {
  it('renders cleanly without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RuralWaterAssetRepairTracker />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Handpump &amp; Rural Drinking Water Asset Repair Tracker');
    expect(html).toContain('Illustrative Demo Asset');
    expect(html).toContain('Possible Duplicate');
  });
});
