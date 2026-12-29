import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/public-grievance-redressal-escalation-mapping.js';
import PublicGrievanceRedressalMapping from './PublicGrievanceRedressalMapping.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('PublicGrievanceRedressalMapping SSR & route registration (#7307)', () => {
  it('renders cleanly on the server without window globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicGrievanceRedressalMapping />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Grievance Redressal Escalation');
    expect(html).toContain('not affiliated with any government ministry');
    expect(html).toContain('href="tel:112"');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });

  it('registers a unique slash-free route in src/learn/routes', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path),
    );
    const targetPath = routeDefs[0].path;
    expect(targetPath.startsWith('/')).toBe(false);
    expect(allPaths.filter((p) => p === targetPath)).toHaveLength(1);
  });
});
