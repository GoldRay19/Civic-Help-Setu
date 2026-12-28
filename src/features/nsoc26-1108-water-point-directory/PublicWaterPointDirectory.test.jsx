import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../../context/AuthContext';
import PublicWaterPointDirectory from './PublicWaterPointDirectory';

describe('public drinking-water point directory page', () => {
  it('renders the directory and clearly marks demonstration data', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <PublicWaterPointDirectory />
      </AuthProvider>,
    );
    expect(html).toContain('Public Drinking-Water Point Accessibility and Functionality Directory');
    expect(html).toContain('Fictional demonstration record');
    expect(html).toContain('Water-quality safety is unknown');
    expect(html).toContain('Public water points');
  });

  it('separates operational status from laboratory quality provenance', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <PublicWaterPointDirectory />
      </AuthProvider>,
    );
    expect(html).toContain('Operation unknown');
    expect(html).toContain('Water-quality safety unknown');
    expect(html).toContain('No linked test');
    expect(html).toContain('Testing authority');
  });

  it('offers location search, accessibility filters and report / correction routes', () => {
    const html = renderToStaticMarkup(
      <AuthProvider>
        <PublicWaterPointDirectory />
      </AuthProvider>,
    );
    expect(html).toContain('Sort by my location');
    expect(html).toContain('Accessibility feature');
    expect(html).toContain('Report a maintenance issue');
    expect(html).toContain('Suggest a directory correction');
  });

  it('registers the feature in the Learn route registry', () => {
    const registry = readFileSync(new URL('../../learn/routes/public-drinking-water-point-directory.js', import.meta.url), 'utf8');
    expect(registry).toContain("path: 'public-drinking-water-point-directory'");
    expect(registry).toContain("import('../../features/nsoc26-1108-water-point-directory/PublicWaterPointDirectory.jsx')");
  });
});
