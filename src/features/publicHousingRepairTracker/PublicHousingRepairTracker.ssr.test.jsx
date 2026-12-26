import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PublicHousingRepairTracker from './PublicHousingRepairTracker.jsx';

describe('PublicHousingRepairTracker SSR', () => {
  it('renders cleanly to static markup without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicHousingRepairTracker />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Housing Common Area Repair Contract');
    expect(html).toContain('no official accreditation');
    expect(html).toContain('Public Submission (Unverified)');
  });
});
