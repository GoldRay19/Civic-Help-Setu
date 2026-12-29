import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DisasterHouseholdDamageClaimGuide from './DisasterHouseholdDamageClaimGuide.jsx';

describe('DisasterHouseholdDamageClaimGuide SSR', () => {
  it('renders without browser globals and includes emergency vs claim safeguards', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DisasterHouseholdDamageClaimGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Disaster Relief Household Damage Assessment');
    expect(html).toContain('[EMERGENCY — CALL 112]');
    expect(html).toContain('Not a government portal');
  });
});
