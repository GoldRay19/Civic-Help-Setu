import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import AnganwadiCentreServiceNavigator from './AnganwadiCentreServiceNavigator.jsx';

describe('AnganwadiCentreServiceNavigator SSR', () => {
  it('renders cleanly without browser globals and includes single h1 and official links', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <AnganwadiCentreServiceNavigator />
      </MemoryRouter>
    );
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('Anganwadi Centre Service Information and Grievance Navigator');
    expect(html).toContain('not a government portal');
    expect(html).toContain('https://wcd.gov.in/');
    expect(html).toContain('https://bhuvan-app1.nrsc.gov.in/anganwadi/');
    expect(html).toContain('Last verified:');
    expect(html).toContain('1515');
    expect(html).toContain('[UNAVAILABLE]');
  });
});
