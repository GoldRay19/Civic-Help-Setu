import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import FAQPage from './FAQPage';

describe('FAQ page direct route rendering', () => {
  it('renders a searchable public FAQ catalogue', () => {
    const html = renderToStaticMarkup(<MemoryRouter><FAQPage /></MemoryRouter>);
    expect(html).toContain('Frequently Asked Questions');
    expect(html).toContain('faq-page-search');
    expect(html).toContain('questions shown');
  });
});
