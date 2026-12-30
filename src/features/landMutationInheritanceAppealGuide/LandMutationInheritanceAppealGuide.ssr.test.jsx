import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LandMutationInheritanceAppealGuide from './LandMutationInheritanceAppealGuide.jsx';

describe('LandMutationInheritanceAppealGuide SSR (#6893)', () => {
  it('renders cleanly to static markup without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LandMutationInheritanceAppealGuide />
      </MemoryRouter>,
    );
    expect(html).toContain('Land Record Mutation, Inheritance and Appeal Workflow Navigator');
    expect(html).toContain('Not a Government Portal');
    expect(html).toContain('https://bhulekh.mahabhumi.gov.in/');
    expect(html).toContain('Memory-only (default)');
    expect(html).not.toContain('Something went wrong in this guide');
  });
});
