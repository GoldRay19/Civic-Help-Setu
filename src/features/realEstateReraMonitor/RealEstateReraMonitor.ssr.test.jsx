import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RealEstateReraMonitor from './RealEstateReraMonitor.jsx';

describe('RealEstateReraMonitor SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RealEstateReraMonitor />
      </MemoryRouter>
    );
    expect(html).toContain('Real Estate Project Registration');
    expect(html).toContain('Independent Informational Platform');
    expect(html).toContain('RERA Registry');
  });
});
