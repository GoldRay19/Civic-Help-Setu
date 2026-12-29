import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicRoadWorkQualityDlpWorkflow from './PublicRoadWorkQualityDlpWorkflow.jsx';

describe('PublicRoadWorkQualityDlpWorkflow SSR (#6926)', () => {
  it('renders clean static markup with single h1, scope notice, and source provenance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicRoadWorkQualityDlpWorkflow />
      </MemoryRouter>,
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Not a government service or approval portal');
    expect(html).toContain('4-Tier Authority Map');
    expect(html).toContain('Rule version:');
    expect(html).toContain('Last verified:');
    expect(html).toContain('Geography:');
    expect(html).toContain('PRWQD-2026.12.1');
  });
});
