import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ConstructionWorkerPortabilityRenewalEngine from './ConstructionWorkerPortabilityRenewalEngine.jsx';

describe('ConstructionWorkerPortabilityRenewalEngine SSR (#7501)', () => {
  it('renders cleanly during SSR with single h1, disclaimer, skip link, and zero upload/credential inputs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ConstructionWorkerPortabilityRenewalEngine />
      </MemoryRouter>,
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Construction Worker Welfare Benefit Portability');
    expect(html).toContain('Informational Guidance Only');
    expect(html).toContain('cwbp-skip-link');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
  });
});
