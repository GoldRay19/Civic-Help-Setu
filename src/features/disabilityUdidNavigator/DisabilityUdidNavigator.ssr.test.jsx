import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import DisabilityUdidNavigator from './DisabilityUdidNavigator.jsx';

describe('DisabilityUdidNavigator SSR safety', () => {
  it('renders cleanly with renderToStaticMarkup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DisabilityUdidNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Disability Certificate');
    expect(html).toContain('not affiliated with DEPwD');
    expect(html).toContain('role="tablist"');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
