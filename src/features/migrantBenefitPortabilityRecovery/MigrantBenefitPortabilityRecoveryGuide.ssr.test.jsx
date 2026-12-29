import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MigrantBenefitPortabilityRecoveryGuide from './MigrantBenefitPortabilityRecoveryGuide.jsx';

describe('MigrantBenefitPortabilityRecoveryGuide SSR', () => {
  it('renders cleanly without browser globals, with one h1 and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MigrantBenefitPortabilityRecoveryGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Migrant Worker Inter-State Benefit Portability');
    expect(html).toContain('Independent Information &amp; Navigation Aid Only');
    expect(html).toContain('role="tablist"');
  });
});
