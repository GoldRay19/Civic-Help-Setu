// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MunicipalBuildingSafetyReferralWorkflow from './MunicipalBuildingSafetyReferralWorkflow.jsx';

describe('MunicipalBuildingSafetyReferralWorkflow SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalBuildingSafetyReferralWorkflow />
      </MemoryRouter>,
    );
    expect(html).toContain('Municipal Building Safety Complaint');
    expect(html).toContain('not a government service');
    expect(html).toContain('role="tablist"');
  });

  it('renders cleanly with Hindi language, offline banner, and error mode', () => {
    const hiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalBuildingSafetyReferralWorkflow initialLanguage="hi" simulateOffline />
      </MemoryRouter>,
    );
    expect(hiHtml).toContain('lang="hi"');
    expect(hiHtml).toContain('ऑफ़लाइन मोड सक्रिय');

    const errHtml = renderToStaticMarkup(
      <MemoryRouter>
        <MunicipalBuildingSafetyReferralWorkflow simulateLoadError />
      </MemoryRouter>,
    );
    expect(errHtml).toContain('Unable to load building safety guidance');
  });
});
