import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import routes from '../../learn/routes/electricity-row-tree-trimming-guide';
import { LearnIndex } from '../../learn/LearnRoutes';
import TreeTrimmingGuide from './TreeTrimmingGuide';

describe('TreeTrimmingGuide SSR smoke and route contract (#5501)', () => {
  it('registers a valid unique route entry with title, summary, and loader', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('electricity-row-tree-trimming-guide');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(typeof routes[0].load).toBe('function');

    const indexHtml = renderToStaticMarkup(
      <MemoryRouter>
        <LearnIndex items={routes} />
      </MemoryRouter>,
    );
    expect(indexHtml).toContain('href="/learn/electricity-row-tree-trimming-guide"');
  });

  it('renders accessible markup, safety directive, complaint channels, source metadata, checklist, and separate trackers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TreeTrimmingGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('lang="en"');
    expect(html).toContain('Never Obstruct Emergency or Hazardous Utility Work');
    expect(html).toContain('Jurisdiction');
    expect(html).toContain('Effective date');
    expect(html).toContain('Verification status');
    expect(html).toContain('How to locate Tree Authority permissions &amp; public consultation records');
    expect(html).toContain('Official Complaint &amp; Grievance Channels by Issue Type');
    expect(html).toContain('https://www.indiacode.nic.in/handle/123456789/15362');
    expect(html).toContain('https://powermin.gov.in/en/content/transmission');
    expect(html).toContain('https://cea.nic.in/wp-content/uploads/notification/2023/06/CEA_Safety_Regulations_2023.pdf');
    expect(html).toContain('https://forest.delhi.gov.in/');
    expect(html).toContain('Right-of-Way (RoW) Compensation Query Guide');
    expect(html).toContain('Documents to request');
    expect(html).toContain('Utility / Discom / Transmission Licensee Responses');
    expect(html).toContain('Competent Local / Tree Authority Responses');
    expect((html.match(/<table\b/g) || []).length).toBe(2);
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
