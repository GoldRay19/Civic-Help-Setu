import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import UrbanTreeCensusRegisterPage from './UrbanTreeCensusRegisterPage.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { setCurrentActor } from '../services/accessControl.js';

function renderHtml(props = {}, withLanguageProvider = false) {
  const page = (
    <UrbanTreeCensusRegisterPage
      referenceDate={new Date('2026-12-27T00:00:00Z')}
      {...props}
    />
  );
  return renderToStaticMarkup(
    <MemoryRouter>
      {withLanguageProvider ? <LanguageProvider>{page}</LanguageProvider> : page}
    </MemoryRouter>
  );
}

beforeEach(() => {
  setCurrentActor(null);
});

afterEach(() => {
  setCurrentActor(null);
});

describe('UrbanTreeCensusRegisterPage', () => {
  it('renders independent disclaimer, jurisdiction groupings, status badges, and related links', () => {
    const html = renderHtml();

    expect(html).toContain('Urban Tree Census, Pruning Permission &amp; Citizen Objection Register');
    expect(html).toContain('independent civic-information platform');
    expect(html).toContain('National / Central');
    expect(html).toContain('State / UT');
    expect(html).toContain('District');
    expect(html).toContain('Municipal / ULB');
    expect(html).toContain('Agency / Board');
    expect(html).toContain('Verified source');
    expect(html).toContain('Stale — re-verify');
    expect(html).toContain('Conflicting info');
    expect(html).toContain('Source unavailable');
    expect(html).toContain('Superseded');
    expect(html).toContain('General guidance');
    expect(html).toContain('Related existing Civic Help Setu workspaces');
    expect(html).toContain('/tree-health');
    expect(html).toContain('/tree-plantation-survival');
    expect(html).toContain('/services/tree-permission-guide');
    expect(html).toContain('/public-tree-permission-guide');
  });

  it('renders accessible skip link, live region, tablist, tabpanel, and low-bandwidth toggle', () => {
    const html = renderHtml();

    expect(html).toContain('chs-utc-skip-link');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-controls="utc-panel-register"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-labelledby="utc-tab-register"');
    expect(html).toContain('Low-bandwidth mode');
  });

  it('renders loading, error/retry, and empty states cleanly', () => {
    const loadingHtml = renderHtml({ initialViewState: 'loading' });
    expect(loadingHtml).toContain('Loading tree census');

    const errorHtml = renderHtml({ initialViewState: 'error' });
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Could not refresh register data');
    expect(errorHtml).toContain('Retry loading register');

    const emptyHtml = renderHtml({ initialRecords: [] });
    expect(emptyHtml).toContain('No records match your filters');
  });

  it('renders Guided Objection Journey tab with steps and required-vs-optional checklist', () => {
    const html = renderHtml({ initialTab: 'journey' });

    expect(html).toContain('Guided citizen objection');
    expect(html).toContain('Required vs optional evidence checklist');
    expect(html).toContain('Required check');
    expect(html).toContain('Optional check');
    expect(html).toContain('<progress');
    expect(html).toContain('Required: 0/5 (0%)');
  });

  it('renders Private Notes tab separating user-entered notes from official status', () => {
    const html = renderHtml({ initialTab: 'notes' });

    expect(html).toContain('USER-ENTERED NOTE — NOT OFFICIAL STATUS');
    expect(html).toContain('Allow local draft saving on this device');
    expect(html).toContain('Clear draft');
    expect(html).toContain('Sensitive values are blocked automatically');
    expect(html).toContain('No personal reminders recorded yet');
  });

  it('renders Glossary & Print Summary tab with plain-language terms and print/export buttons', () => {
    const html = renderHtml({ initialTab: 'summary' });

    expect(html).toContain('Plain-language glossary');
    expect(html).toContain('Printable preparation summary');
    expect(html).toContain('Export redacted JSON');
    expect(html).toContain('Designated Tree Officer');
    expect(html).toContain('Compensatory Plantation');
  });

  it('gates review and audit controls for non-admin actors and shows them for admins', () => {
    const lockedHtml = renderHtml({ initialTab: 'review' });
    expect(lockedHtml).toContain('require admin reviewer permissions');
    expect(lockedHtml).not.toContain('Validate &amp; add record');

    setCurrentActor({ id: 'admin-1', role: 'admin' });
    const adminHtml = renderHtml({ initialTab: 'review' });
    expect(adminHtml).toContain('Validate &amp; add record');
    expect(adminHtml).toContain('Auditable change log');
    expect(adminHtml).toContain('Chain integrity: Valid');
  });

  it('renders cleanly inside LanguageProvider', () => {
    const html = renderHtml({}, true);
    expect(html).toContain('Urban Tree Census');
  });
});
