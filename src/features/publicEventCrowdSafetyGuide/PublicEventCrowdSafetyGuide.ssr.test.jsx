import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicEventCrowdSafetyGuide from './PublicEventCrowdSafetyGuide.jsx';

describe('PublicEventCrowdSafetyGuide SSR', () => {
  it('renders cleanly to static markup with a single h1 and emergency numbers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicEventCrowdSafetyGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Event Crowd Safety Permission and Complaint Guide');
    expect(html).toContain('Call 112');
    expect(html).toContain('Source Provenance');
  });
});
