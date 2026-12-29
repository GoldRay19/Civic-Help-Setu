import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RentalHousingDepositDisputeGuide from './RentalHousingDepositDisputeGuide.jsx';

describe('RentalHousingDepositDisputeGuide SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RentalHousingDepositDisputeGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Rental Housing Deposit Dispute and Tenant Grievance Guide');
    expect(html).toContain('Independent informational guide');
    expect(html).toContain('Jurisdiction &amp; Dispute Routing');
  });
});
