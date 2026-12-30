import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicFireNocEvidencePlanner from './PublicFireNocEvidencePlanner.jsx';

describe('PublicFireNocEvidencePlanner SSR smoke test', () => {
  it('renders cleanly on the server with one h1, disclaimer, and emergency numbers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicFireNocEvidencePlanner />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Fire NOC Application, Renewal &amp; Evidence Planner');
    expect(html).toContain('Guidance Only — Not Technical Certification');
    expect(html).toContain('101');
    expect(html).toContain('112');
    expect(html).toContain('role="tablist"');
  });
});
