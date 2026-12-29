/**
 * @file PdsPortabilityRationDisputeAssistant.ssr.test.jsx
 * @description SSR rendering check verifying safe execution without browser
 * `window` or `localStorage` globals for Issue #6874.
 */

import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PdsPortabilityRationDisputeAssistant from './PdsPortabilityRationDisputeAssistant.jsx';

describe('PdsPortabilityRationDisputeAssistant SSR safety', () => {
  it('renders cleanly to static HTML without window/localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PdsPortabilityRationDisputeAssistant />
      </MemoryRouter>,
    );
    expect(html).toContain('PDS Portability');
    expect(html).toContain('Not a government service');
    expect(html).toContain('https://nfsa.gov.in/');
  });
});
