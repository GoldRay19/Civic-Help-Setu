import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicTransportAccessibilityBarrierPortal from './PublicTransportAccessibilityBarrierPortal.jsx';

describe('PublicTransportAccessibilityBarrierPortal SSR', () => {
  it('renders cleanly on the server without window or localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicTransportAccessibilityBarrierPortal />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Transport Accessibility Audit and Barrier Resolution Portal');
    expect(html).toContain('Information and navigation aid only');
    expect(html).toContain('Step 1: Guided decision points');
    expect(html).toContain('Open official source');
  });
});
