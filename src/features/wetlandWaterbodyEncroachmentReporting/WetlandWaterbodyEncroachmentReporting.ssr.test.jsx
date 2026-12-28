import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WetlandWaterbodyEncroachmentReporting from './WetlandWaterbodyEncroachmentReporting.jsx';

describe('WetlandWaterbodyEncroachmentReporting SSR', () => {
  it('renders safely on the server with one h1 and non-affiliation notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WetlandWaterbodyEncroachmentReporting />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Wetland and Waterbody Encroachment Reporting Workflow');
    expect(html).toContain('independent informational platform');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
