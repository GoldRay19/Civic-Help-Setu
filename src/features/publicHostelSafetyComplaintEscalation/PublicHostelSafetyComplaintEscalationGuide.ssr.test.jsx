import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicHostelSafetyComplaintEscalationGuide from './PublicHostelSafetyComplaintEscalationGuide.jsx';

describe('PublicHostelSafetyComplaintEscalationGuide SSR safety', () => {
  it('renders static markup cleanly with one h1 and non-government notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicHostelSafetyComplaintEscalationGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Hostel Safety');
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('1800-180-5522');
  });
});
