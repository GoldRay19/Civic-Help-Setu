import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyRailwayStationAssistanceGuide from './EmergencyRailwayStationAssistanceGuide.jsx';

describe('EmergencyRailwayStationAssistanceGuide SSR', () => {
  it('renders cleanly on the server with a single h1 and key safety notices', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyRailwayStationAssistanceGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Railway Station Accessibility');
    expect(html).toContain('NOT show live staff availability');
    expect(html).toContain('NDLS');
  });
});
