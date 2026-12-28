import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import InternationalLanguageAccessGuide from './InternationalLanguageAccessGuide';

describe('InternationalLanguageAccessGuide page', () => {
  it('renders public service filters for government, health, education and courts', () => {
    const html = renderToStaticMarkup(<InternationalLanguageAccessGuide />);
    expect(html).toContain('International Public Service Language Access');
    expect(html).toContain('Jurisdiction');
    expect(html).toContain('Service type');
    expect(html).toContain('New York City');
    expect(html).toContain('New York State');
  });

  it('shows the official agency interpreter request route and complaint path', () => {
    const html = renderToStaticMarkup(<InternationalLanguageAccessGuide />);
    expect(html).toContain('NYC Mayor');
    expect(html).toContain('What the official source says');
    expect(html).toContain('Request checklist');
  });

  it('provides a request builder for language, dialect and interpretation mode', () => {
    const html = renderToStaticMarkup(<InternationalLanguageAccessGuide />);
    expect(html).toContain('Preferred language');
    expect(html).toContain('Dialect (optional)');
    expect(html).toContain('Preferred interpretation mode');
    expect(html).toContain('Prepare request wording');
  });

  it('communicates privacy and jurisdiction limitations', () => {
    const html = renderToStaticMarkup(<InternationalLanguageAccessGuide />);
    expect(html).toContain('passport number');
    expect(html).toContain('does not need your name');
    expect(html).toContain('New York City and New York State');
  });

  it('registers the feature through the auto-discovered Learn route', () => {
    const route = readFileSync(new URL('../../learn/routes/international-language-access-guide.js', import.meta.url), 'utf8');
    expect(route).toContain("path: 'international-language-access-guide'");
    expect(route).toContain("import('../../features/international-language-access-guide/InternationalLanguageAccessGuide.jsx')");
  });
});
