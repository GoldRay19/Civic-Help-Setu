import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicOfficeAppointmentTokenQueueNavigator from './PublicOfficeAppointmentTokenQueueNavigator.jsx';

describe('PublicOfficeAppointmentTokenQueueNavigator SSR safety', () => {
  it('renders cleanly without browser APIs, with single h1, disclaimer, and live warning', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicOfficeAppointmentTokenQueueNavigator />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Office Appointment, Token');
    expect(html).toContain('independent informational platform');
    expect(html).toContain('UNCONFIRMED');
    expect(html).toContain('[VERIFIED]');
  });

  it('renders loading, empty, and error states safely under SSR', () => {
    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicOfficeAppointmentTokenQueueNavigator initialViewState="loading" />
        </MemoryRouter>
      )
    ).toContain('Loading public office navigator');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicOfficeAppointmentTokenQueueNavigator initialViewState="empty" />
        </MemoryRouter>
      )
    ).toContain('No matching source records');

    expect(
      renderToStaticMarkup(
        <MemoryRouter>
          <PublicOfficeAppointmentTokenQueueNavigator initialViewState="error" />
        </MemoryRouter>
      )
    ).toContain('Unable to display navigator view safely');
  });
});
