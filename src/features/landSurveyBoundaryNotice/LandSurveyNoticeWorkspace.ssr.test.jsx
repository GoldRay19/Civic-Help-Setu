import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/land-survey-boundary-notice-workspace.js';
import LandSurveyNoticeWorkspace from './LandSurveyNoticeWorkspace.jsx';
import { SAMPLE_SURVEY_NOTICES } from './catalog.js';

describe('LandSurveyNoticeWorkspace SSR & route registry (#5492)', () => {
  it('registers a valid auto-discovered Learn route without a leading slash', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('land-survey-boundary-notice-workspace');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders cleanly on the server with non-determination, hearing warning, state provenance, and masked identifiers', () => {
    const customNotice = {
      ...SAMPLE_SURVEY_NOTICES[0],
      rawParcelRef: 'Gat No. 999/8Z',
      rawSurveyRef: 'TILR/MOJNI/2026/7777',
      notes: 'Secret Aadhaar 1234 5678 9012',
    };

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LandSurveyNoticeWorkspace initialNotices={[customNotice]} />
      </MemoryRouter>,
    );

    expect(html).toContain('Government Land Survey Boundary Notice &amp; Objection Preparation Workspace');
    expect(html).toContain('Does not determine ownership, boundaries, or legal rights');
    expect(html).toContain('Verify hearing &amp; measurement dates directly');
    expect(html).toContain('State-Specific Terminology &amp; Source Provenance');
    expect(html).toContain('https://mahabhumi.gov.in/');
    expect(html).toContain('official portal link reviewed');
    expect(html).toContain('Synthetic sample:');
    expect(html).toContain('Difference Between Cadastral Maps, Ownership, Possession &amp; Survey Records');
    expect(html).toContain('Gat No. ***/8Z');
    expect(html).toContain('TILR/***/***/***77');
    expect(html).not.toContain('1234 5678 9012');
  });
});
