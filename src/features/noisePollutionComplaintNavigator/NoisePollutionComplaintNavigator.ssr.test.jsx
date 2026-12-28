import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import NoisePollutionComplaintNavigator from './NoisePollutionComplaintNavigator.jsx';

describe('NoisePollutionComplaintNavigator SSR', () => {
  it('renders statically without window/localStorage and includes single h1 and disclaimer', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <NoisePollutionComplaintNavigator />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Noise Pollution Permission');
    expect(html).toContain('NOT a government portal');
  });
});
