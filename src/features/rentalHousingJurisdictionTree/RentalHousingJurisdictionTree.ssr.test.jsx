import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import RentalHousingJurisdictionTree from './RentalHousingJurisdictionTree.jsx';

describe('RentalHousingJurisdictionTree SSR', () => {
  it('renders cleanly on the server without window or localStorage errors', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RentalHousingJurisdictionTree />
      </MemoryRouter>
    );
    expect(html).toContain('Rental Housing Public Authority Jurisdiction');
    expect(html).toContain('Not an official determination or application portal');
    expect(html).toContain('Explainable Decision Tree Trace');
  });
});
