// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HospitalQueueNavigatorPage from './HospitalQueueNavigatorPage.jsx';

describe('HospitalQueueNavigatorPage (#4301)', () => {
  it('renders cleanly during SSR with a single <h1>, emergency boundary, and non-submission notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HospitalQueueNavigatorPage />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Government Hospital Queue Transparency &amp; Appointment Access Navigator');
    expect(html).toContain('never books hospital appointments');
    expect(html).toContain('112');
  });
});
