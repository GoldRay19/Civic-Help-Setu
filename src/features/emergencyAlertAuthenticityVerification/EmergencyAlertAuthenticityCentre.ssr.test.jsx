import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyAlertAuthenticityCentre from './EmergencyAlertAuthenticityCentre.jsx';

describe('EmergencyAlertAuthenticityCentre SSR (#8031)', () => {
  it('renders safely on the server without window or localStorage crashes', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/emergency-alert-authenticity-verification']}>
        <EmergencyAlertAuthenticityCentre />
      </MemoryRouter>
    );

    expect(html).toContain(
      'Emergency Public Alert Authenticity &amp; Misinformation Verification Centre'
    );
    expect(html).toContain('Not an Official Government Alert Feed');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('Never trust a screenshot alone');
    expect(html).not.toContain('<script');
  });
});
