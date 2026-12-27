import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/district-disaster-relief-status-hub';

describe('DistrictDisasterReliefStatusHub SSR & route contract', () => {
  it('registers the expected learn route metadata', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('district-disaster-relief-status-hub');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly during SSR without browser globals and preserves core safeguards', async () => {
    const { default: Hub } = await routes[0].load();
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Hub initialDate="2026-12-25" />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('drh-skip-link');
    expect(html).toContain('id="drh-main-content"');
    expect(html).toContain('never calculates, estimates, or promises compensation');
    expect(html).toContain('Government disaster relief and private/regulated insurance are completely separate tracks');
    expect(html).toContain('Effective date:');
    expect(html).toContain('Last verified:');
    expect(html).toContain('Jurisdiction:');
  });
});
