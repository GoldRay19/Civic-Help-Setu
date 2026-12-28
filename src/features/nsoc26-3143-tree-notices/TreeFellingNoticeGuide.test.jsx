import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import TreeFellingNoticeGuide from './TreeFellingNoticeGuide';

describe('TreeFellingNoticeGuide page', () => {
  it('renders the State / UT selector and Delhi-specific permission profile', () => {
    const html = renderToStaticMarkup(<TreeFellingNoticeGuide />);
    expect(html).toContain('State / UT law and local authority');
    expect(html).toContain('Delhi Preservation of Trees Act, 1994');
    expect(html).toContain('Delhi e-Forest portal');
  });

  it('shows separate objection and appeal rules for multiple States', () => {
    const html = renderToStaticMarkup(<TreeFellingNoticeGuide />);
    expect(html).toContain('50+ trees');
    expect(html).toContain('minimum seven-day objection');
    expect(html).toContain('30 days');
    expect(html).toContain('two months');
  });

  it('marks the Tamil Nadu law as limited to scheduled hill areas', () => {
    const html = renderToStaticMarkup(<TreeFellingNoticeGuide />);
    expect(html).toContain('scheduled hill areas');
    expect(html).toContain('not a statewide urban tree-felling statute');
  });

  it('keeps unverified jurisdictions distinct from source-backed State profiles', () => {
    const html = renderToStaticMarkup(<TreeFellingNoticeGuide />);
    expect(html).toContain('Only selected State profiles are source-backed below');
    expect(html).toContain('other State / UT routes remain unverified');
  });

  it('sanitizes image metadata by re-encoding bounded raster files in the browser', () => {
    const source = readFileSync(new URL('./TreeFellingNoticeGuide.jsx', import.meta.url), 'utf8');
    expect(source).toContain('createImageBitmap(file)');
    expect(source).toContain("canvas.toBlob");
    expect(source).toContain("'image/png'");
    expect(source).toContain('metadata is not retained');
  });

  it('keeps objection drafts factual and does not collect personal names or exact home addresses', () => {
    const html = renderToStaticMarkup(<TreeFellingNoticeGuide />);
    expect(html).toContain('Describe only what you personally observed');
    expect(html).toContain('Do not enter private resident names or exact home addresses');
    expect(html).not.toContain('Resident full name</label>');
    expect(html).not.toContain('Phone number</label>');
  });

  it('registers the feature in the auto-discovered Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/urban-tree-felling-notice-objection-guide.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'urban-tree-felling-notice-objection-guide'");
    expect(registry).toContain("import('../../features/nsoc26-3143-tree-notices/TreeFellingNoticeGuide.jsx')");
  });
});
