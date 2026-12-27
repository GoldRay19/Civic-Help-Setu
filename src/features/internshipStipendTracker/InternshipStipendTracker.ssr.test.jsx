import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import InternshipStipendTracker from './InternshipStipendTracker.jsx';

describe('InternshipStipendTracker SSR (#6095)', () => {
  it('renders safely on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <InternshipStipendTracker />
      </MemoryRouter>,
    );
    expect(html).toContain('Student Internship Stipend Delay');
    expect(html).toContain('not a government authority');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
