import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import DistrictRegistrarMarriageWorkflow from './DistrictRegistrarMarriageWorkflow.jsx';

function renderSsr(props = {}) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <DistrictRegistrarMarriageWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('DistrictRegistrarMarriageWorkflow SSR (#6474)', () => {
  it('renders planner tab with non-impersonation notice, dates, and official HTTPS URLs', () => {
    const html = renderSsr();
    expect(html).toContain('District Registrar Marriage Certificate Correction');
    expect(html).toContain('Not a Government Filing Portal');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Last verified');
    expect(html).toContain('https://edistrict.delhigovt.nic.in/');
  });

  it('renders sources, documents, tracker, and glossary tabs cleanly on the server', () => {
    expect(renderSsr({ initialTab: 'sources' })).toContain('e-Nagar Gujarat');
    expect(renderSsr({ initialTab: 'sources' })).toContain('IGRSUP');
    expect(renderSsr({ initialTab: 'documents' })).toContain('Document Checklist');
    expect(renderSsr({ initialTab: 'tracker' })).toContain('Privacy-conscious local storage');
    expect(renderSsr({ initialTab: 'glossary' })).toContain('District Court Appeal');
  });

  it('renders loading and error states cleanly on the server', () => {
    expect(renderSsr({ initialLoadState: 'loading' })).toContain('Loading marriage registrar workflow');
    expect(renderSsr({ simulateLoadError: true })).toContain('SOURCE_SNAPSHOT_UNAVAILABLE');
  });
});
