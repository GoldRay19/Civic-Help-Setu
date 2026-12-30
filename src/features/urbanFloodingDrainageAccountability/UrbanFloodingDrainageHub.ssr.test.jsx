import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import UrbanFloodingDrainageHub from './UrbanFloodingDrainageHub.jsx';

describe('UrbanFloodingDrainageHub SSR safety (#6915)', () => {
  it('renders valid static HTML without browser globals', () => {
    const html = renderToStaticMarkup(<UrbanFloodingDrainageHub storage={null} />);
    expect(html).toContain('Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard');
    expect(html).toContain('information and navigation aid only');
    expect(html).toContain('portal.mcgm.gov.in');
    expect(html).toContain('role="tablist"');
  });
});
