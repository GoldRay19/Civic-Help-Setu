import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PedestrianCrossingSignalFaultHub from './PedestrianCrossingSignalFaultHub.jsx';

describe('PedestrianCrossingSignalFaultHub SSR safety (#6110)', () => {
  it('renders cleanly on the server with a single h1 and core civic disclaimers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PedestrianCrossingSignalFaultHub />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Pedestrian Crossing Signal Fault &amp; Accessible Detour Hub');
    expect(html).toContain('Not a government authority');
    expect(html).toContain('Illustrative demonstration dataset');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('href="/signal-outage-reports"');
    expect(html).toContain('href="/pedestrian-barrier-map"');
  });
});
