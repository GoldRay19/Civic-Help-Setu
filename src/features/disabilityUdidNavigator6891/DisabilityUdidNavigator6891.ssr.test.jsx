/**
 * @file DisabilityUdidNavigator6891.ssr.test.jsx
 * @description Server-side rendering smoke test ensuring browser globals are guarded cleanly.
 */

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DisabilityUdidNavigator6891 from './DisabilityUdidNavigator6891.jsx';

describe('DisabilityUdidNavigator6891 SSR safety', () => {
  it('renders without touching window or localStorage', () => {
    const html = renderToStaticMarkup(<DisabilityUdidNavigator6891 asOfDate="2026-12-30" />);
    expect(html).toContain('Disability Certificate');
    expect(html).toContain('Not a Government Service');
    expect(html).toContain('Official Sources');
  });
});
