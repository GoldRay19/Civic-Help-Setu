import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PrisonVisitorLegalCommunicationGuide from './PrisonVisitorLegalCommunicationGuide.jsx';
import routes from '../../learn/routes/prison-visitor-legal-communication-guide.js';

describe('PrisonVisitorLegalCommunicationGuide SSR & route registry (#7808)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', async () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('prison-visitor-legal-communication-guide');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
    const loaded = await routes[0].load();
    expect(loaded.default).toBe(PrisonVisitorLegalCommunicationGuide);
  });

  it('renders semantic HTML, update date, non-approval disclaimer, checklist, and excluded details', () => {
    const html = renderToStaticMarkup(
      <PrisonVisitorLegalCommunicationGuide asOfDate="2026-12-30" />
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Prison Visitor Procedure &amp; Legal Communication Guide');
    expect(html).toContain('Catalog last reviewed: 2026-12-30');
    expect(html).toContain('No Visit Request Approval &amp; No Restricted Facility Details');
    expect(html).toContain('Pre-Visit Readiness Checklist');
    expect(html).toContain('What This Guide Intentionally Excludes');
    expect(html).toContain('href="#pvlg-notices"');
    expect(html).toContain('href="#pvlg-directory"');
    expect(html).toContain('href="#pvlg-checklist"');
    expect(html).toContain('href="#pvlg-excluded"');
  });
});
