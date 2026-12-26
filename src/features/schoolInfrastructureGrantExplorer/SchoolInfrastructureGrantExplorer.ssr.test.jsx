import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SchoolInfrastructureGrantExplorer from './SchoolInfrastructureGrantExplorer.jsx';

describe('SchoolInfrastructureGrantExplorer SSR safety', () => {
  it('renders semantic markup without relying on window or document', () => {
    const html = renderToStaticMarkup(
      <SchoolInfrastructureGrantExplorer referenceDate="2026-12-26" />
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('School Infrastructure Grant Utilization');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Loading school infrastructure grant disclosures');
  });
});
