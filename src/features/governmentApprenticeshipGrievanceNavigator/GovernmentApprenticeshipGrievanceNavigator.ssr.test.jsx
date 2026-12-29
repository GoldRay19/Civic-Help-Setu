import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import GovernmentApprenticeshipGrievanceNavigator from './GovernmentApprenticeshipGrievanceNavigator.jsx';

describe('GovernmentApprenticeshipGrievanceNavigator SSR', () => {
  it('renders cleanly to static markup without browser APIs', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GovernmentApprenticeshipGrievanceNavigator />
      </MemoryRouter>
    );
    expect(html).toContain('Government Apprenticeship Contract &amp; Stipend Grievance Navigator');
    expect(html).toContain('Independent Informational Platform');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
