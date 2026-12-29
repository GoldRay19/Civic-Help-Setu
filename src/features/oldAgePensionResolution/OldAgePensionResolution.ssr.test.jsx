import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OldAgePensionResolution from './OldAgePensionResolution.jsx';

describe('OldAgePensionResolution SSR', () => {
  it('renders cleanly without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OldAgePensionResolution />
      </MemoryRouter>
    );
    expect(html).toContain('Old Age Pension Life Certificate');
    expect(html).toContain('not affiliated with any government department');
    expect(html).toContain('No live integration');
  });
});
