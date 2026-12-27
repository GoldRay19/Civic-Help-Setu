import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import LabourInspectionGuide from './LabourInspectionGuide.jsx';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

describe('LabourInspectionGuide SSR & LearnRoutes registration', () => {
  it('registers cleanly in LearnRoutes auto-discovery with a unique path', () => {
    const defs = Object.values(allRouteModules).flatMap((m) => m.default || []);
    const matches = defs.filter(
      (d) => d.path === 'labour-inspection-complaint-confidentiality-guide',
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].title).toContain(
      'Labour-Inspection Complaint Confidentiality and Follow-Up Guide',
    );
    expect(typeof matches[0].load).toBe('function');
  });

  it('renders cleanly on the server without window or localStorage', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LabourInspectionGuide />
      </MemoryRouter>,
    );

    expect((html.match(/<h1/g) || []).length).toBe(1);
    expect(html).toContain('Labour-Inspection Complaint Confidentiality and Follow-Up Guide');
    expect(html).toContain('NO PROMISE OF ANONYMITY OR ENFORCEMENT OUTCOME');
    expect(html).toContain('https://samadhan.labour.gov.in/');
    expect(html).toContain('https://nalsa.gov.in/');
  });
});
