import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RuralEmploymentReconciliationPortal from './RuralEmploymentReconciliationPortal.jsx';
import routeEntries from '../../learn/routes/rural-employment-work-demand-muster-wage-reconciliation-portal.js';

const TARGET_PATH = 'rural-employment-work-demand-muster-wage-reconciliation-portal';

describe('RuralEmploymentReconciliationPortal SSR & LearnRoutes discovery (#5796)', () => {
  it('registers a unique slash-free route across src/learn/routes', () => {
    const routesDir = new URL('../../learn/routes/', import.meta.url);
    const files = readdirSync(routesDir).filter((name) => name.endsWith('.js'));
    const pathMatches = files.filter((name) => {
      const content = readFileSync(join(routesDir.pathname, name), 'utf8');
      return (
        content.includes(`'${TARGET_PATH}'`) || content.includes(`"${TARGET_PATH}"`)
      );
    });
    expect(pathMatches).toEqual([`${TARGET_PATH}.js`]);
    expect(routeEntries[0].path).toBe(TARGET_PATH);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with one h1, honest disclaimers, and freshness/conflict badges', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RuralEmploymentReconciliationPortal />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('NOT affiliated');
    expect(html).toContain('No Live Government Status');
    expect(html).toContain('Conflicting Disclosures');
    expect(html).toContain('synthetic / illustrative disclosures');
  });
});
