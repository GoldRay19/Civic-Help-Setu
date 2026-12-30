import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PdsPortabilityDisputeAssistant6914 from './PdsPortabilityDisputeAssistant6914.jsx';

describe('PdsPortabilityDisputeAssistant6914 SSR (#6914)', () => {
  it('renders cleanly to static markup without window or browser-only globals', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PdsPortabilityDisputeAssistant6914 />
      </MemoryRouter>
    );
    expect(html).toContain('Public Distribution System Portability');
    expect(html).toContain('Independent information and navigation aid only');
    expect(html).toContain('https://impds.nic.in/');
  });
});
