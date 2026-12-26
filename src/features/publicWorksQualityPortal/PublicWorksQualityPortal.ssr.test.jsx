import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeEntries from '../../learn/routes/public-works-quality-portal.js';
import PublicWorksQualityPortal from './PublicWorksQualityPortal.jsx';

describe('PublicWorksQualityPortal SSR & route registry (#6228)', () => {
  it('registers a valid unique route entry with lazy loader', () => {
    expect(Array.isArray(routeEntries)).toBe(true);
    expect(routeEntries).toHaveLength(1);
    const entry = routeEntries[0];
    expect(entry.path).toBe('public-works-quality-portal');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.title).toBe('string');
    expect(typeof entry.load).toBe('function');
  });

  it('renders cleanly via SSR with one h1, disclaimer, and separated origin sections', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicWorksQualityPortal />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Works Quality Test Report');
    expect(html).toContain('do NOT replace certified civil engineering inspection');
    expect(html).toContain('Contractor-Submitted Quality Test Records');
    expect(html).toContain('Independent Inspection Findings');
    expect(html).toContain('Synthetic demonstration snapshot');
  });
});
