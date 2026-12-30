import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CriticalInfrastructureOutageEscalation from './CriticalInfrastructureOutageEscalation.jsx';

describe('CriticalInfrastructureOutageEscalation SSR', () => {
  it('renders cleanly without browser globals with single h1, official links, and scope disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CriticalInfrastructureOutageEscalation />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Critical Public Infrastructure Emergency Outage Escalation Planner');
    expect(html).toContain('https://ndma.gov.in/');
    expect(html).toContain('https://powermin.gov.in/');
    expect(html).toContain('https://pgportal.gov.in/');
    expect(html).toContain('does not submit reports to government authorities');
  });
});
