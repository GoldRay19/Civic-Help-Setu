import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/probation-aftercare-referral-navigator.js';
import ProbationAftercareReferralNavigator from './ProbationAftercareReferralNavigator.jsx';

describe('ProbationAftercareReferralNavigator SSR & route smoke test', () => {
  it('exposes the auto-discovered learn route definition', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('probation-aftercare-referral-navigator');
    expect(routeDefs[0].title).toContain('Probation');
    expect(typeof routeDefs[0].load).toBe('function');
  });

  it('renders valid static markup with emergency support and no sensitive inputs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ProbationAftercareReferralNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Probation &amp; Aftercare Public Service Referral Navigator');
    expect(html).toContain('[INFO ONLY]');
    expect(html).toContain('112');
    expect(html).toContain('14416');
    expect(html).toContain('1098');
    expect(html).toContain('181');
    expect(html).toContain('14446');
    expect(html).toContain('15100');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
