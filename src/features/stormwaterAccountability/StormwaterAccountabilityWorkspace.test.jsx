import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../context/LanguageContext';
import StormwaterAccountabilityWorkspace from './StormwaterAccountabilityWorkspace';
import StormwaterSourceReviewQueue from './StormwaterSourceReviewQueue';

const mockAuth = { user: null, getSessionToken: vi.fn(async () => null) };

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(() => mockAuth),
  useOptionalAuth: vi.fn(() => mockAuth),
  AuthProvider: ({ children }) => children,
}));

function renderWorkspace() {
  return renderToStaticMarkup(
    <MemoryRouter>
      <LanguageProvider>
        <StormwaterAccountabilityWorkspace />
      </LanguageProvider>
    </MemoryRouter>
  );
}

describe('StormwaterAccountabilityWorkspace — integration & accessibility (#4306)', () => {
  beforeEach(() => {
    mockAuth.user = null;
  });

  it('renders a single h1, safety & non-submission notices, and language boundary note', () => {
    const html = renderWorkspace();
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('does NOT submit complaints to any government portal');
    expect(html).toContain('Safety first:');
    expect(html).toContain('not presented as authoritative machine translations');
    expect(html).toContain('NEVER implies eligibility');
  });

  it('renders accessible tablist, tabpanels, aria-selected, and polite live status region', () => {
    const html = renderWorkspace();
    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) || []).length).toBe(5);
    expect((html.match(/role="tabpanel"/g) || []).length).toBe(5);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('id="sw-tabpanel-sources"');
    expect(html).toContain('id="sw-tabpanel-incident"');
    expect(html).toContain('id="sw-tabpanel-summary"');
    expect(html).toContain('id="sw-tabpanel-correction"');
    expect(html).toContain('id="sw-tabpanel-review"');
  });

  it('associates form labels cleanly and marks external official links as leaving platform', () => {
    const html = renderWorkspace();
    expect(html).toContain('for="sw-search"');
    expect(html).toContain('id="sw-search"');
    expect(html).toContain('for="sw-filter-authority"');
    expect(html).toContain('for="sw-filter-state"');
    expect(html).toContain('for="sw-filter-category"');
    expect(html).toContain('for="sw-evidence-file"');
    expect(html).toContain('Official site (leaves platform)');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('cross-links existing flood and stormwater routes without replacing them', () => {
    const html = renderWorkspace();
    expect(html).toContain('href="/flood-board"');
    expect(html).toContain('href="/flood-depth-reports"');
    expect(html).toContain('href="/municipal-stormwater-reporting"');
    expect(html).toContain('href="/municipal-desilting-schedule"');
  });

  it('gates maintainer review console strictly by resolved role, never by email/display name', () => {
    mockAuth.user = {
      id: 'user-spoof',
      email: 'admin@gov.in',
      displayName: 'System Admin',
      role: 'citizen',
    };
    const citizenHtml = renderToStaticMarkup(<StormwaterSourceReviewQueue />);
    expect(citizenHtml).toContain('Server-enforced maintainer access required');
    expect(citizenHtml).not.toContain('Maintainer Source Review Queue');

    mockAuth.user = {
      id: 'user-admin',
      email: 'reviewer@example.org',
      role: 'admin',
    };
    const adminHtml = renderToStaticMarkup(<StormwaterSourceReviewQueue />);
    expect(adminHtml).toContain('Maintainer Source Review Queue');
  });
});
