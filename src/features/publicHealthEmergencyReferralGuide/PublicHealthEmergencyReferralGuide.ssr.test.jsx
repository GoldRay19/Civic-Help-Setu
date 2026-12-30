import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicHealthEmergencyReferralGuide from './PublicHealthEmergencyReferralGuide.jsx';

describe('PublicHealthEmergencyReferralGuide SSR', () => {
  it('renders cleanly on the server with one heading and non-diagnosis notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicHealthEmergencyReferralGuide />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public Health Emergency Essential Service Referral Guide');
    expect(html).toContain('Not medical advice or diagnosis');
    expect(html).toContain('Do not enter symptoms or test results');
  });
});
