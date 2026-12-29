import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import WomenSupportJurisdictionNavigator from './WomenSupportJurisdictionNavigator.jsx';

describe('WomenSupportJurisdictionNavigator SSR smoke test', () => {
  it('renders valid static markup without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WomenSupportJurisdictionNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Women Support Service Jurisdiction');
    expect(html).toContain('[INFO ONLY]');
    expect(html).toContain('112');
    expect(html).toContain('181');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
