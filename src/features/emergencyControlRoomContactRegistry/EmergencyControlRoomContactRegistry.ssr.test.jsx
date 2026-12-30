import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyControlRoomContactRegistry from './EmergencyControlRoomContactRegistry.jsx';

describe('EmergencyControlRoomContactRegistry SSR', () => {
  it('renders cleanly without window or localStorage and includes fallback channels', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyControlRoomContactRegistry />
      </MemoryRouter>,
    );
    expect(html).toContain('Emergency Control Room Contact Registry');
    expect(html).toContain('Recognised Official Emergency Fallback Channels');
    expect(html).toContain('tel:112');
    expect(html).toContain('Do not test-call emergency numbers');
  });
});
