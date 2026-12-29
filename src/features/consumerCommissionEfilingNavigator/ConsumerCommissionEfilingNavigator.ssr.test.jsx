import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ConsumerCommissionEfilingNavigator from './ConsumerCommissionEfilingNavigator.jsx';

describe('ConsumerCommissionEfilingNavigator SSR smoke test', () => {
  it('renders cleanly to static markup without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConsumerCommissionEfilingNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Consumer Commission E-Filing Readiness');
    expect(html).toContain('NOT a government authority');
  });
});
