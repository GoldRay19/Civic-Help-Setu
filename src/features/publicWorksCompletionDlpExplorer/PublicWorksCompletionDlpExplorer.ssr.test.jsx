import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PublicWorksCompletionDlpExplorer from './PublicWorksCompletionDlpExplorer.jsx';

describe('PublicWorksCompletionDlpExplorer SSR safety', () => {
  it('renders cleanly to static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <PublicWorksCompletionDlpExplorer initialAsOf="2026-12-26T12:00:00Z" />
    );
    expect(html).toContain(
      'Public Works Completion Certificate &amp; Defect Liability Period Disclosure Explorer'
    );
    expect(html).toContain('Out of Scope &amp; Non-Certification Notice'.replace('Certification', 'Determination'));
    expect(html).toContain('no automatic government submissions');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
