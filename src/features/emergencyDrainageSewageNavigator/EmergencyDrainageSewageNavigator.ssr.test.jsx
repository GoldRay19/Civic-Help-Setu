import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyDrainageSewageNavigator from './EmergencyDrainageSewageNavigator.jsx';

describe('EmergencyDrainageSewageNavigator SSR', () => {
  it('renders cleanly without browser globals, with one h1 and explicit non-submission notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyDrainageSewageNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Public Drainage Overflow');
    expect(html).toContain('NOT a government portal or dispatch service');
    expect(html).toContain('href="/learn"');
  });
});
