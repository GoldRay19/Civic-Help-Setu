import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import OlderAdultWelfareCheckNavigator from './OlderAdultWelfareCheckNavigator.jsx';

describe('OlderAdultWelfareCheckNavigator SSR', () => {
  it('renders cleanly without browser globals and exposes core safety guidance', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <OlderAdultWelfareCheckNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Older Adult Emergency Welfare Check');
    expect(html).toContain('112');
    expect(html).toContain('14567');
    expect(html).toContain('promise a welfare visit');
  });
});
