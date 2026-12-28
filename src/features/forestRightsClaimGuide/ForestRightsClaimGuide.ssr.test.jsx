import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ForestRightsClaimGuide from './ForestRightsClaimGuide.jsx';

describe('ForestRightsClaimGuide SSR (#7319)', () => {
  it('renders cleanly to static markup with disclaimers, offline badge, and no unsafe HTML', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ForestRightsClaimGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Forest Rights Claim Status and Gram Sabha Documentation Guide');
    expect(html).toContain('NOT affiliated with the Ministry of Tribal Affairs');
    expect(html).toContain('Offline Reference Only');
    expect(html).not.toContain('dangerouslySetInnerHTML');
    expect(html).not.toContain('type="file"');
  });
});
