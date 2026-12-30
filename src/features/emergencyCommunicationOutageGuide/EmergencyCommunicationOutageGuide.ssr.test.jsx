import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/emergency-communication-outage-guide.js';
import EmergencyCommunicationOutageGuide from './EmergencyCommunicationOutageGuide.jsx';

describe('emergencyCommunicationOutageGuide SSR & route registration', () => {
  it('registers an auto-discovered /learn route with metadata and loader', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('emergency-communication-outage-guide');
    expect(routeDefs[0].title).toContain('Emergency Communication Outage');
    expect(routeDefs[0].summary.length).toBeGreaterThan(20);
    expect(typeof routeDefs[0].load).toBe('function');
  });

  it('renders safely to static markup without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyCommunicationOutageGuide />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Communication Outage');
    expect(html).toContain('never provides speculative restoration times');
    expect(html).toContain('https://balasore.nic.in/disaster-management/');
    expect(html).toContain('https://www.osdma.org/emergency-contacts/');
  });
});
