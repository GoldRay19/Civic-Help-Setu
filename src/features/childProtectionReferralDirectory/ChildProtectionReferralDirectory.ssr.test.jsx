import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routeEntries from '../../learn/routes/child-protection-referral-directory.js';
import ChildProtectionReferralDirectory from './ChildProtectionReferralDirectory.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('ChildProtectionReferralDirectory SSR & LearnRoutes auto-discovery (#6899)', () => {
  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((mod) =>
      (mod.default || []).map((entry) => entry.path),
    );
    const matching = allPaths.filter((p) => p === 'child-protection-referral-directory');
    expect(matching).toHaveLength(1);
    expect(routeEntries[0].path.startsWith('/')).toBe(false);
    expect(typeof routeEntries[0].load).toBe('function');
  });

  it('renders cleanly via SSR with single H1, emergency routing, Section 74 notice, and freshness metadata', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ChildProtectionReferralDirectory />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Not a government service');
    expect(html).toContain('112');
    expect(html).toContain('1098');
    expect(html).toContain('Section 74');
    expect(html).toContain('Point-of-Use Official Sources');
    expect(html).toContain('Verified &amp; Current');
  });
});
