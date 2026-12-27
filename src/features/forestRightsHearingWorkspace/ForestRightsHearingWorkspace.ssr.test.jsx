import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ForestRightsHearingWorkspace from './ForestRightsHearingWorkspace.jsx';

describe('ForestRightsHearingWorkspace SSR', () => {
  it('renders cleanly on the server with one semantic h1 and key disclaimers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ForestRightsHearingWorkspace />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Forest Rights Claim Community Hearing');
    expect(html).toContain('Educational &amp; Local Preparation Workspace Only');
    expect(html).toContain('Privacy &amp; Community-Safety Safeguard');
  });
});
