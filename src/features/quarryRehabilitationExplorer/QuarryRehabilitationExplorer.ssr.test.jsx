import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeEntries from '../../learn/routes/quarry-rehabilitation-explorer.js';
import QuarryRehabilitationExplorer from './QuarryRehabilitationExplorer.jsx';

describe('QuarryRehabilitationExplorer SSR & route registry (#6224)', () => {
  it('registers a valid unique route entry with lazy loader', () => {
    expect(Array.isArray(routeEntries)).toBe(true);
    expect(routeEntries).toHaveLength(1);
    const entry = routeEntries[0];
    expect(entry.path).toBe('quarry-rehabilitation-explorer');
    expect(entry.path.startsWith('/')).toBe(false);
    expect(typeof entry.title).toBe('string');
    expect(typeof entry.load).toBe('function');
  });

  it('renders cleanly via SSR with one h1, safety disclaimer, and illustrative snapshot notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <QuarryRehabilitationExplorer />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Quarry Rehabilitation Plan Milestone');
    expect(html).toContain('Illustrative demonstration snapshot');
    expect(html).toContain('does NOT establish legal compliance');
    expect(html).toContain('DEMO/MQ/A-2019/0412');
    expect(html).not.toContain('9988#INTERNAL');
    expect(html).not.toContain('9876543210');
  });
});
