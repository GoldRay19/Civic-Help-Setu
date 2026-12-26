import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/drainage-catchment-desilting-explorer.js';
import DrainageCatchmentExplorer from './DrainageCatchmentExplorer.jsx';

describe('DrainageCatchmentExplorer SSR & route registry (#5450)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('drainage-catchment-desilting-explorer');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with safety, non-determination, and provenance notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DrainageCatchmentExplorer />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Drainage Catchment Maintenance Plan');
    expect(html).toContain('Non-determination notice');
    expect(html).toContain('Never enter passwords, OTPs');
    expect(html).toContain('Illustrative sample records notice');
    expect(html).toContain('https://portal.mcgm.gov.in');
    expect(html).toContain('Official Data');
    expect(html).toContain('Resident Observation');
    expect(html).toContain('Private Note');
  });
});
