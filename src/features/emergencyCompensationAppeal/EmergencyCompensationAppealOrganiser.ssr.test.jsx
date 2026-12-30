import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyCompensationAppealOrganiser from './EmergencyCompensationAppealOrganiser.jsx';

describe('EmergencyCompensationAppealOrganiser SSR', () => {
  it('renders cleanly without browser globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyCompensationAppealOrganiser referenceDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect(html).toContain('Emergency compensation appeal and delayed relief grievance organiser');
    expect(html).toContain('NOT a government portal');
    expect(html).toContain('role="tablist"');
  });
});
