import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import StreetFoodHygieneDirectoryPage from './StreetFoodHygieneDirectoryPage.jsx';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { setCurrentActor } from '../services/accessControl.js';

function renderHtml(props = {}, withLanguageProvider = false) {
  const page = <StreetFoodHygieneDirectoryPage {...props} />;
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

describe('StreetFoodHygieneDirectoryPage', () => {
  it('renders clear independent disclaimer, jurisdiction groupings, status badges, and related links', () => {
    const html = renderHtml();

    expect(html).toContain('Street Food Vendor Hygiene Training &amp; Municipal Support Directory');
    expect(html).toContain('not a government authority');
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
    expect(html).toContain('/street-vendor-certificate');
    expect(html).toContain('/street-vendor-workspace');
    expect(html).toContain('/food-safety-workspace');
  });

  it('renders accessible skip link, live region, tablist, and tabpanel semantics', () => {
    const html = renderHtml();

    expect(html).toContain('chs-sfh-skip-link');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-controls="sfh-panel-directory"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('aria-labelledby="sfh-tab-directory"');
    expect(html).toContain('Low-bandwidth mode');
  });

  it('renders loading and error/retry states cleanly', () => {
    const loadingHtml = renderHtml({ initialViewState: 'loading' });
    expect(loadingHtml).toContain('Loading directory sources');

    const errorHtml = renderHtml({ initialViewState: 'error' });
    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain('Could not refresh directory data');
    expect(errorHtml).toContain('Retry loading catalog');
  });

  it('renders Guided Journey tab with plain-language steps and required-vs-optional evidence checklist', () => {
    const html = renderHtml({ initialTab: 'journey' });

    expect(html).toContain('Guided vendor readiness journey');
    expect(html).toContain('Required vs optional preparation checklist');
    expect(html).toContain('Required check');
    expect(html).toContain('Optional check');
    expect(html).toContain('<progress');
    expect(html).toContain('Required: 0/5 (0%)');
  });

  it('renders Private Notes tab separating user-entered notes from official status with consent controls', () => {
    const html = renderHtml({ initialTab: 'notes' });

    expect(html).toContain('USER-ENTERED NOTE — NOT OFFICIAL STATUS');
    expect(html).toContain('Allow local draft saving');
    expect(html).toContain('Clear draft');
    expect(html).toContain('Sensitive values are blocked automatically');
    expect(html).toContain('No personal reminders recorded yet');
  });

  it('renders Glossary & Print Summary tab with plain-language official terms and print/export controls', () => {
    const html = renderHtml({ initialTab: 'summary' });

    expect(html).toContain('Printable preparation summary');
    expect(html).toContain('Export redacted JSON');
    expect(html).toContain('FoSTaC');
    expect(html).toContain('FoSCoS');
    expect(html).toContain('Clean Street Food Hub');
    expect(html).toContain('Potability (IS 10500)');
    expect(html).toContain('Certificate of Vending');
  });

  it('renders Record Review & Audit tab with read-only citizen badge and admin reviewer view', () => {
    const citizenHtml = renderHtml({ initialTab: 'review' });
    expect(citizenHtml).toContain('Read-only citizen view');
    expect(citizenHtml).toContain('Auditable change history');
    expect(citizenHtml).toContain('Restricted to admin audit role');

    setCurrentActor({ id: 'admin-1', role: 'admin', username: 'Reviewer' });
    const adminHtml = renderHtml({ initialTab: 'review' });
    expect(adminHtml).toContain('Admin reviewer active');
    expect(adminHtml).toContain('Authorized');
  });

  it('renders localized strings when wrapped in LanguageProvider', () => {
    const html = renderHtml({}, true);
    expect(html).toContain('1. Directory &amp; Sources');
    expect(html).toContain('5. Record Review &amp; Audit');
  });
});
