import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DistrictCollegeFacultyVacancyTimeline from './DistrictCollegeFacultyVacancyTimeline.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('DistrictCollegeFacultyVacancyTimeline SSR & route discovery (#5628)', () => {
  it('renders cleanly during SSR without window or localStorage', () => {
    const html = renderToStaticMarkup(<DistrictCollegeFacultyVacancyTimeline />);
    expect(html).toContain('Public District Government College Faculty Vacancy');
    expect(html).toContain('no official certification');
    expect(html).toContain('MPSC/ADV-14/2026');
  });

  it('registers an auto-discovered LearnRoutes entry', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const match = defs.find((d) => d.path === 'district-college-faculty-vacancy-timeline');
    expect(match).toBeDefined();
    expect(typeof match.load).toBe('function');
    expect(match.title).toContain('Faculty Vacancy');
  });
});
