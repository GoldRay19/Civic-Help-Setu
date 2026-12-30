import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import EmergencyHelplineReporting from './EmergencyHelplineReporting.jsx';

describe('EmergencyHelplineReporting SSR', () => {
  it('renders safely on the server with urgent fallback guidance, source metadata, and no auto-dial tel links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <EmergencyHelplineReporting referenceDate="2026-12-30" />
      </MemoryRouter>
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Emergency Helpline Wrong-Number');
    expect(html).toContain('Immediate emergency? Do not wait for this reporting form');
    expect(html).toContain('https://112.gov.in/');
    expect(html).toContain('https://cybercrime.gov.in/');
    expect(html).toContain('https://sachet.ndma.gov.in/');
    expect(html).toContain('Conflicting / needs check');
    expect(html).toContain('Stale — re-check needed');
    expect(html).toContain('Source unavailable');
    expect(html).not.toContain('href="tel:');
    expect(html).not.toContain('dangerouslySetInnerHTML');
  });
});
