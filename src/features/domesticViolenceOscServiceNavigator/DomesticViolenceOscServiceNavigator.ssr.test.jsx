import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DomesticViolenceOscServiceNavigator from './DomesticViolenceOscServiceNavigator.jsx';

describe('DomesticViolenceOscServiceNavigator SSR', () => {
  it('renders cleanly on the server without window/localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DomesticViolenceOscServiceNavigator />
      </MemoryRouter>,
    );
    expect(html).toContain('Domestic Violence Protection and One-Stop Centre Service Navigator');
    expect(html.toLowerCase()).toContain('independent informational platform');
    expect(html).toContain('112');
    expect(html).toContain('181');
  });
});
