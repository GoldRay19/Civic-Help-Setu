import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PdsRationPortabilityAssistant from './PdsRationPortabilityAssistant.jsx';

describe('PdsRationPortabilityAssistant SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PdsRationPortabilityAssistant />
      </MemoryRouter>
    );
    expect(html).toContain('PDS Ration Portability');
    expect(html).toContain('Civic Safeguard Notice');
    expect(html).toContain('State-Aware Authority');
  });
});
