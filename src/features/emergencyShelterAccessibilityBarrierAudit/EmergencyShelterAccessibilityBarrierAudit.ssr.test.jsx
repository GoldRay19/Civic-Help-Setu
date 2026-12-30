import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyShelterAccessibilityBarrierAudit from './EmergencyShelterAccessibilityBarrierAudit.jsx';

describe('EmergencyShelterAccessibilityBarrierAudit SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyShelterAccessibilityBarrierAudit />
      </MemoryRouter>,
    );
    expect(html).toContain('Emergency Shelter Accessibility Barrier Audit');
    expect(html).toContain('Unverified reports');
    expect(html).toContain('Confirmed official records');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
