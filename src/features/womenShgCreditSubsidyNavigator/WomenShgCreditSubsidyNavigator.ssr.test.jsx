import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WomenShgCreditSubsidyNavigator from './WomenShgCreditSubsidyNavigator.jsx';

describe('WomenShgCreditSubsidyNavigator SSR smoke test (#7296)', () => {
  it('renders cleanly without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WomenShgCreditSubsidyNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Women Self-Help Group Credit Linkage and Subsidy Navigator');
    expect(html).toContain('NOT guaranteed');
    expect(html).toContain('DAY-NRLM');
  });
});
