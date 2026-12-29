import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBudgetWardWorksExplorer from './MunicipalBudgetWardWorksExplorer.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

function renderStatic(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <MunicipalBudgetWardWorksExplorer {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalBudgetWardWorksExplorer SSR safety & route discovery (#6951)', () => {
  it('registers its conflict-free auto-discovered route under LearnRoutes', () => {
    const defs = Object.values(allRouteModules).flatMap((mod) => mod.default || []);
    const match = defs.find(
      (d) => d.path === 'municipal-budget-ward-works-expenditure-tracking-explorer',
    );
    expect(match).toBeTruthy();
    expect(typeof match.load).toBe('function');
  });

  it('renders valid static markup with single h1, disclaimers, and official HTTPS links', () => {
    const html = renderStatic();
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Municipal Budget, Ward Works and Expenditure Tracking Explorer');
    expect(html).toContain('Information &amp; Navigation Aid Only');
    expect(html).toContain('Urgent Public-Safety Hazard Warning');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).toContain('Rule version:');
  });

  it('renders sources tab showing stale, incomplete, conflicting, and unavailable flags', () => {
    const html = renderStatic({ initialTab: 'sources' });
    expect(html).toContain('Stale (&gt;180 days)');
    expect(html).toContain('Incomplete');
    expect(html).toContain('Conflicting');
    expect(html).toContain('Unavailable');
  });

  it('renders offline, loading, error, tracker, and escalation views safely in SSR', () => {
    expect(renderStatic({ simulateOffline: true })).toContain('You are currently offline');
    expect(renderStatic({ initialLoadState: 'loading' })).toContain('Loading Municipal Budget');
    expect(renderStatic({ simulateLoadError: true })).toContain('MBW_INIT_ERR');
    expect(renderStatic({ initialTab: 'tracker' })).toContain('Illustrative Sample');
    expect(renderStatic({ initialTab: 'escalation' })).toContain('/ward-works-explorer');
  });
});
