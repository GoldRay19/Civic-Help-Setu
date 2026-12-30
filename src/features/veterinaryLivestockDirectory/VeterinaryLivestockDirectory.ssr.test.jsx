import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import VeterinaryLivestockDirectory from './VeterinaryLivestockDirectory.jsx';

describe('VeterinaryLivestockDirectory SSR smoke test (#7817)', () => {
  it('renders cleanly to HTML without browser globals', () => {
    const html = renderToString(
      <MemoryRouter>
        <VeterinaryLivestockDirectory />
      </MemoryRouter>,
    );
    expect(html).toContain('Veterinary Hospital Access');
    expect(html).toContain('Emergency Disease Reporting');
    expect(html).toContain('1962');
  });
});
