import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AgriculturalInputSubsidyDependencyPlanner from './AgriculturalInputSubsidyDependencyPlanner.jsx';

describe('AgriculturalInputSubsidyDependencyPlanner SSR', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AgriculturalInputSubsidyDependencyPlanner />
      </MemoryRouter>,
    );
    expect(html).toContain('Agricultural Input Subsidy &amp; Grievance Dependency Planner');
    expect(html).toContain('Independent Civic Aid');
    expect(html).toContain('Dependency Planner');
    expect(html).toContain('Community Reports (Unverified)');
  });
});
