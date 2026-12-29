import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import PublicHospitalDischargeRecordAccessGuide from './PublicHospitalDischargeRecordAccessGuide.jsx';

describe('PublicHospitalDischargeRecordAccessGuide SSR', () => {
  it('renders cleanly without window or localStorage and exposes core disclaimers', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicHospitalDischargeRecordAccessGuide referenceDateOverride="2026-12-29" />
      </MemoryRouter>,
    );
    expect(html).toContain('Public Hospital Patient Discharge Summary');
    expect(html).toContain('Emergency notice');
    expect(html).toContain('does not submit applications');
    expect(html).toContain('Do not enter clinical records');
    expect((html.match(/<h1/g) || []).length).toBe(1);
  });
});
