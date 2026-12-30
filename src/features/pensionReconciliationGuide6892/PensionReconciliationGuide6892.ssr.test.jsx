import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import PensionReconciliationGuide6892 from './PensionReconciliationGuide6892.jsx';

describe('PensionReconciliationGuide6892 SSR', () => {
  it('renders cleanly without window or localStorage and emits single h1 plus non-government notice', () => {
    const html = renderToStaticMarkup(<PensionReconciliationGuide6892 asOfDate="2026-12-30" />);
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('not a government service');
    expect(html).toContain('Issue #6892');
    expect(html).toContain('memory-only');
  });
});
