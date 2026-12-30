import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PdsPortabilityDisputeAssistant from './PdsPortabilityDisputeAssistant.jsx';

describe('PdsPortabilityDisputeAssistant SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PdsPortabilityDisputeAssistant />
      </MemoryRouter>
    );
    expect(html).toContain('PDS Portability');
    expect(html).toContain('Information and navigation aid only');
    expect(html).toContain('4-Tier Jurisdiction Breakdown');
    expect(html).toContain('https://impds.nic.in/');
  });
});
