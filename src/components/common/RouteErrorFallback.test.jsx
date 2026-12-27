import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RouteErrorFallbackView } from './RouteErrorFallback';

describe('RouteErrorFallback', () => {
  it('announces a route problem and offers Services, home and reload recovery', () => {
    const html = renderToStaticMarkup(<RouteErrorFallbackView />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Something went wrong');
    expect(html).toContain('href="/services"');
    expect(html).toContain('href="/"');
    expect(html).toContain('Reload page');
    expect(html).not.toContain('Unexpected Application Error');
  });

  it('explains when a lazy page bundle needs a refresh', () => {
    const html = renderToStaticMarkup(<RouteErrorFallbackView error={new Error('Failed to fetch dynamically imported module')} />);
    expect(html).toContain('A page update needs to be reloaded');
    expect(html).toContain('Reload the latest version');
  });
});
