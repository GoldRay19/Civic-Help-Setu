import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import WaterConnectionPlanner from './WaterConnectionPlanner.jsx';
import { SAMPLE_SCENARIOS } from './catalog.js';
import routes from '../../learn/routes/water-connection-restoration-planner.js';

describe('WaterConnectionPlanner SSR smoke test', () => {
  it('renders static markup for all 5 synthetic scenarios without browser APIs', () => {
    for (const scenario of SAMPLE_SCENARIOS) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <WaterConnectionPlanner initialCase={scenario.data} referenceDate="2026-12-25" />
        </MemoryRouter>
      );
      expect(html).toContain('Public Water Connection Rejection');
      expect(html).toContain('Feasibility: Not Assessed');
      expect(html).toContain('Approval: Not Guaranteed');
      expect(html).toContain('Redaction: ON (Default)');
      expect(html).toContain('Local rules &amp; source verification dates');
      expect(html).toContain('Source checked 2026-12-25');
      // Never leak raw synthetic household identifiers in default SSR output
      if (scenario.data.applicationRef) {
        expect(html).not.toContain(scenario.data.applicationRef);
      }
      if (scenario.data.householdRef) {
        expect(html).not.toContain(scenario.data.householdRef);
      }
    }
  });

  it('registers a valid unique learn route entry', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('water-connection-restoration-planner');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });
});
