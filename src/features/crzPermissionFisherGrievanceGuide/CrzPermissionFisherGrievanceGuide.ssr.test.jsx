import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import CrzPermissionFisherGrievanceGuide from './CrzPermissionFisherGrievanceGuide.jsx';

describe('CrzPermissionFisherGrievanceGuide SSR smoke test', () => {
  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CrzPermissionFisherGrievanceGuide />
      </MemoryRouter>
    );
    expect(html).toContain('CRZ Permission');
    expect(html).toContain('Information &amp; Navigation Aid Only');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('https://mczma.gov.in/');
  });
});
