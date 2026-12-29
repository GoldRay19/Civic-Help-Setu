import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import HigherEduFeeRefundPathway from './HigherEduFeeRefundPathway.jsx';

describe('HigherEduFeeRefundPathway SSR', () => {
  it('renders cleanly on the server with one h1 and informational banners', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/learn/higher-education-fee-refund-grievance-pathway']}>
        <HigherEduFeeRefundPathway />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Higher Education Fee Refund');
    expect(html).toContain('Informational Guidance Only');
    expect(html).toContain('Privacy-by-Design');
  });

  it('renders unverified community reports tab safely on the server', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HigherEduFeeRefundPathway initialTab="community" />
      </MemoryRouter>,
    );
    expect(html).toContain('UNVERIFIED — NOT OFFICIAL');
    expect(html).toContain('Strictly separated from official guidance');
  });
});
