import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import RtiFeeExemptionFirstAppeal from './RtiFeeExemptionFirstAppeal.jsx';

describe('RtiFeeExemptionFirstAppeal SSR', () => {
  it('renders cleanly to static markup without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RtiFeeExemptionFirstAppeal />
      </MemoryRouter>,
    );
    expect(html).toContain('RTI Application, Fee Exemption');
    expect(html).toContain('Independent Guide');
    expect(html).toContain('role="tablist"');
  });

  it('renders admin maintenance mode cleanly in SSR', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RtiFeeExemptionFirstAppeal initialMode="admin" />
      </MemoryRouter>,
    );
    expect(html).toContain('Administrator Source Maintenance');
  });
});
