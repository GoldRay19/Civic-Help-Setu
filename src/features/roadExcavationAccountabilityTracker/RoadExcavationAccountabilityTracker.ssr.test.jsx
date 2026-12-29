import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RoadExcavationAccountabilityTracker from './RoadExcavationAccountabilityTracker.jsx';

describe('RoadExcavationAccountabilityTracker SSR', () => {
  it('renders safely on the server with one h1 and disclaimer banner', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RoadExcavationAccountabilityTracker />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain(
      'Road Excavation Permit &amp; Utility Restoration Accountability Tracker',
    );
    expect(html).toContain('Not an official permit portal or determination');
    expect(html).toContain('Explainable Routing Result');
  });
});
