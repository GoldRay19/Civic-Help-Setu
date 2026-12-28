import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import TrafficChallanReviewPage from './TrafficChallanReviewPage.jsx';

describe('TrafficChallanReviewPage (#4299)', () => {
  it('renders cleanly inside a router with a single heading and non-submission notice', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TrafficChallanReviewPage />
      </MemoryRouter>
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Traffic E-Challan Evidence Review');
    expect(html).toContain('does NOT submit any e-challan grievance');
  });
});
