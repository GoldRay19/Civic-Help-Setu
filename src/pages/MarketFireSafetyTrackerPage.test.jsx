// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MarketFireSafetyTrackerPage from './MarketFireSafetyTrackerPage.jsx';

describe('MarketFireSafetyTrackerPage (#4335)', () => {
  it('renders the integrated Market Fire Safety Tracker page cleanly', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MarketFireSafetyTrackerPage />
      </MemoryRouter>
    );
    expect(html).toContain('Local Market Fire Safety Inspection');
    expect(html).toContain('Immediate Life-Safety Hazard? Call 112 or 101 Now.');
    expect(html).toContain('Plain-Language Market Fire Safety Glossary');
  });
});
