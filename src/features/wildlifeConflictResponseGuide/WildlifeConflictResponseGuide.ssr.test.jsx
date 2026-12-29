import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WildlifeConflictResponseGuide from './WildlifeConflictResponseGuide.jsx';

describe('WildlifeConflictResponseGuide SSR', () => {
  it('renders cleanly to static markup with safety warnings and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WildlifeConflictResponseGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Wildlife Conflict Compensation');
    expect(html).toContain('not affiliated with any Forest Department');
    expect(html).toContain('What NOT to do');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
