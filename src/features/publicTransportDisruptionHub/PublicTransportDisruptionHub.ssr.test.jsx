import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicTransportDisruptionHub from './PublicTransportDisruptionHub.jsx';

describe('PublicTransportDisruptionHub SSR', () => {
  it('renders cleanly without browser globals, includes one h1, and shows non-determination notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicTransportDisruptionHub />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Public Transport Emergency Continuity');
    expect(html).toContain('No Official Determinations');
    expect(html).toContain('does not issue official determinations');
  });
});
