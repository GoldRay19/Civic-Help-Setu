import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/district-legal-aid-intake-workspace.js';
import DistrictLegalAidIntakeWorkspace from './DistrictLegalAidIntakeWorkspace.jsx';
import { SAMPLE_INTAKE_CASES } from './catalog.js';

describe('DistrictLegalAidIntakeWorkspace SSR & route registry (#5449)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('district-legal-aid-intake-workspace');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with non-determination, privacy warning, and masked reference', () => {
    const customCase = {
      ...SAMPLE_INTAKE_CASES[0],
      rawReference: 'DLSA/MUM/2026/9876',
    };

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <DistrictLegalAidIntakeWorkspace initialCases={[customCase]} storageKey="ssr-test" />
      </MemoryRouter>,
    );

    expect(html).toContain('District Public Legal Aid Case Intake Readiness');
    expect(html).toContain('Non-determination notice');
    expect(html).toContain('Privacy &amp; safety reminder');
    expect(html).toContain('DLSA/***/***/***76');
    expect(html).not.toContain('9876');
    expect(html).toContain('Initial Enquiry &amp; Authority Identification');
  });
});
