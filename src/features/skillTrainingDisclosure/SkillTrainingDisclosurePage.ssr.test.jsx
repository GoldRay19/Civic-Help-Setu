import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import route from '../../learn/routes/skill-training-accessibility-cancellation-disclosure.js';
import SkillTrainingDisclosurePage from './SkillTrainingDisclosurePage.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('SkillTrainingDisclosurePage SSR & route registration (#6099)', () => {
  it('registers a unique learn route and renders safe static HTML without browser globals', () => {
    const allPaths = Object.values(allRouteModules).flatMap((m) =>
      (m.default || []).map((entry) => entry.path)
    );
    expect(
      allPaths.filter((p) => p === 'skill-training-accessibility-cancellation-disclosure')
    ).toHaveLength(1);
    expect(new Set(allPaths).size).toBe(allPaths.length);
    expect(route).toHaveLength(1);
    expect(route[0].path.startsWith('/')).toBe(false);

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <SkillTrainingDisclosurePage />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('Independent civic-information platform');
    expect(html).toContain('India (National)');
    expect(html).not.toContain('href="javascript:');
  });
});
