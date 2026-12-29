import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicUtilityRowDamageGuide from './PublicUtilityRowDamageGuide.jsx';

describe('PublicUtilityRowDamageGuide SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicUtilityRowDamageGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Public Utility Right-of-Way Damage Compensation Guide');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('Jurisdiction-Aware Claim Routing Finder');
  });
});
