import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicSchoolMiddayMealWorkflow from './PublicSchoolMiddayMealWorkflow.jsx';

describe('PublicSchoolMiddayMealWorkflow SSR', () => {
  it('renders cleanly without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicSchoolMiddayMealWorkflow />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public School Midday Meal Quality and Grievance Workflow');
    expect(html).toContain('NOT affiliated with any government department');
    expect(html).toContain('112 / 108');
  });
});
