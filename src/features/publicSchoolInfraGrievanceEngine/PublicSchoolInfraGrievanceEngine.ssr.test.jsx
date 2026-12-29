import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import PublicSchoolInfraGrievanceEngine from './PublicSchoolInfraGrievanceEngine.jsx';

describe('PublicSchoolInfraGrievanceEngine SSR', () => {
  it('renders cleanly without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PublicSchoolInfraGrievanceEngine />
      </MemoryRouter>,
    );
    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Public School Infrastructure Grievance &amp; Authority Mapping Engine');
    expect(html).toContain('NOT affiliated with the Ministry of Education');
    expect(html).toContain('112 / 108');
  });
});
