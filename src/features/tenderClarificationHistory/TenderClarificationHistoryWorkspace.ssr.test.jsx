import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import routes from '../../learn/routes/tender-clarification-amendment-history.js';
import TenderClarificationHistoryWorkspace from './TenderClarificationHistoryWorkspace.jsx';

describe('TenderClarificationHistoryWorkspace SSR & route registry (#5454)', () => {
  it('registers a valid, unique auto-discovered Learn route without leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('tender-clarification-amendment-history');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');

    const modules = import.meta.glob('../../learn/routes/*.js', { eager: true });
    const allPaths = Object.values(modules).flatMap((m) => (m.default || []).map((d) => d.path));
    const occurrences = allPaths.filter((p) => p === routes[0].path);
    expect(occurrences).toHaveLength(1);
  });

  it('renders cleanly on the server with source metadata and disclaimers', () => {
    const html = renderToStaticMarkup(<TenderClarificationHistoryWorkspace />);

    expect(html).toContain('Public Procurement Tender Clarification');
    expect(html).toContain('does not replace any procuring entity');
    expect(html).toContain('https://gem.gov.in/');
    expect(html).toContain('https://kppp.karnataka.gov.in/');
    expect(html).toContain('https://mahatenders.gov.in/nicgep/app');
    expect(html).toContain('https://tntenders.gov.in/nicgep/app');
    expect(html).toContain('Status Terminology Glossary');
  });

  it('renders loading, error, and empty states cleanly on the server', () => {
    const loadingHtml = renderToStaticMarkup(<TenderClarificationHistoryWorkspace loading />);
    expect(loadingHtml).toContain('data-testid="tch-loading-state"');

    const errorHtml = renderToStaticMarkup(
      <TenderClarificationHistoryWorkspace error="Source temporarily unavailable." />,
    );
    expect(errorHtml).toContain('data-testid="tch-error-state"');
    expect(errorHtml).toContain('Source temporarily unavailable.');

    const emptyHtml = renderToStaticMarkup(
      <TenderClarificationHistoryWorkspace initialRecords={[]} />,
    );
    expect(emptyHtml).toContain('data-testid="tch-empty-state"');
  });
});
