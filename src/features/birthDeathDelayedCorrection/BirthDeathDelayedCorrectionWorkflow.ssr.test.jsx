// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BirthDeathDelayedCorrectionWorkflow from './BirthDeathDelayedCorrectionWorkflow.jsx';

describe('BirthDeathDelayedCorrectionWorkflow SSR', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BirthDeathDelayedCorrectionWorkflow />
      </MemoryRouter>,
    );
    expect(html).toContain('Birth &amp; Death Registration');
    expect(html).toContain('not a government service');
    expect(html).toContain('role="tablist"');
  });

  it('renders cleanly with Hindi language and offline/error modes', () => {
    const hiHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BirthDeathDelayedCorrectionWorkflow initialLanguage="hi" simulateOffline />
      </MemoryRouter>,
    );
    expect(hiHtml).toContain('lang="hi"');
    expect(hiHtml).toContain('ऑफ़लाइन मोड सक्रिय');

    const errHtml = renderToStaticMarkup(
      <MemoryRouter>
        <BirthDeathDelayedCorrectionWorkflow simulateLoadError />
      </MemoryRouter>,
    );
    expect(errHtml).toContain('Unable to load registration guidance');
  });
});
