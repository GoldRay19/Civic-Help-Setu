import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DisabilityUdidNavigator6911 from './DisabilityUdidNavigator6911.jsx';

describe('DisabilityUdidNavigator6911 SSR safety', () => {
  it('renders cleanly without browser globals', () => {
    const html = renderToStaticMarkup(<DisabilityUdidNavigator6911 asOfDate="2026-12-30" />);
    expect(html).toContain('Disability Certificate &amp; UDID Cross-Department Service Navigator');
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('Issue #6911');
  });
});
