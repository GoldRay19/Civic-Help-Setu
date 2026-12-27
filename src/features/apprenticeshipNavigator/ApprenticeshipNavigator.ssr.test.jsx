import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ApprenticeshipNavigator from './ApprenticeshipNavigator.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ApprenticeshipNavigator SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'apprenticeship-contract-stipend-grievance-navigator',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain(
      'Apprenticeship Contract, Stipend and Training-Grievance Navigator',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ApprenticeshipNavigator />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Apprenticeship Contract, Stipend and Training-Grievance Navigator');
    expect(html).toContain('Not Every Workplace Trainee Is Legally an Apprentice');
    expect(html).toContain('https://www.apprenticeshipindia.gov.in/');
    expect(html).toContain('https://nats.education.gov.in/');
    expect(html).toContain('https://samadhan.labour.gov.in/');
  });
});
