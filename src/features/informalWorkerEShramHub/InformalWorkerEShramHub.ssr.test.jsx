import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import InformalWorkerEShramHub from './InformalWorkerEShramHub.jsx';

describe('InformalWorkerEShramHub SSR', () => {
  it('renders safely on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <InformalWorkerEShramHub />
      </MemoryRouter>
    );
    expect(html).toContain('Informal Worker e-Shram Profile Correction');
    expect(html).toContain('Registration Alone Does Not Guarantee Benefits');
    expect(html).toContain('independent informational platform');
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
  });
});
