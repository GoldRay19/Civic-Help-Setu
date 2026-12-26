import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ServiceCentreReceiptRecoveryWorkspace from './ServiceCentreReceiptRecoveryWorkspace.jsx';

describe('ServiceCentreReceiptRecoveryWorkspace SSR', () => {
  it('renders independent-platform notice, privacy notice, and guided journey', () => {
    const html = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace initialTab="journey" now="2026-12-01" />,
    );

    expect(html).toContain(
      'Government Service Centre Transaction Receipt &amp; Failed Application Recovery',
    );
    expect(html).toContain('Independent guidance — not a government authority');
    expect(html).toContain('Do not enter sensitive data');
    expect(html).toContain('Not live official status');
    expect(html).toContain('Required vs. Optional Evidence Checklist');
    expect(html).toContain('role="progressbar"');
  });

  it('renders separated jurisdiction groups and stale/conflicting/unavailable/superseded labels', () => {
    const html = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace initialTab="rules" now="2026-12-01" />,
    );

    expect(html).toContain('National (2)');
    expect(html).toContain('State / UT (4)');
    expect(html).toContain('District (1)');
    expect(html).toContain('Municipal / Local Body (2)');
    expect(html).toContain('Agency-Specific (2)');
    expect(html).toContain('Stale — review overdue');
    expect(html).toContain('Conflicting sources — flagged');
    expect(html).toContain('Source temporarily unavailable');
    expect(html).toContain('Superseded historical version');
    expect(html).toContain('https://pgportal.gov.in/');
  });

  it('renders receipts tab with empty state, user-entered separation, and official source chronology', () => {
    const html = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace
        initialTab="receipts"
        initialDrafts={[]}
        now="2026-12-01"
      />,
    );

    expect(html).toContain('No receipt drafts saved yet');
    expect(html).toContain('Separated Evidence Chronology');
    expect(html).toContain('Published source guidance (official reference)');
    expect(html).toContain('Print / Export Summary');
  });

  it('renders user-entered drafts distinctly from official source references', () => {
    const html = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace
        initialTab="receipts"
        initialDrafts={[
          {
            id: 'd1',
            serviceName: 'Income Certificate',
            centreName: 'Ward Facilitation Desk',
            jurisdictionLevel: 'state',
            attemptDate: '2026-12-10',
            transactionRefMasked: 'ACK***4418',
            userNote: 'Waiting for confirmation',
          },
        ]}
        now="2026-12-01"
      />,
    );

    expect(html).toContain('User-entered (unofficial)');
    expect(html).toContain('User-entered update (unofficial)');
    expect(html).toContain('ACK***4418');
    expect(html).toContain('Waiting for confirmation');
  });

  it('renders plain-language glossary, review controls, and offline/loading/error states', () => {
    const glossaryHtml = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace initialTab="glossary" now="2026-12-01" />,
    );
    expect(glossaryHtml).toContain('Verified source context');
    expect(glossaryHtml).toContain('General guidance');

    const reviewHtml = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace initialTab="review" now="2026-12-01" />,
    );
    expect(reviewHtml).toContain('Citizen (read-only)');
    expect(reviewHtml).toContain('Auditable Change History (0)');

    const loadingHtml = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace initialState="loading" initialOffline />,
    );
    expect(loadingHtml).toContain('Loading recovery records');
    expect(loadingHtml).toContain('Offline mode active');

    const errorHtml = renderToStaticMarkup(
      <ServiceCentreReceiptRecoveryWorkspace initialState="error" />,
    );
    expect(errorHtml).toContain('Unable to load recovery records');
    expect(errorHtml).toContain('Retry loading');
  });
});
