import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import PdsEposCaseBuilderWorkspace from './PdsEposCaseBuilderWorkspace';
import PdsEposSourceReviewQueue from './PdsEposSourceReviewQueue';

const mockAuth = { user: null, getSessionToken: vi.fn(async () => null) };

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(() => mockAuth),
  useOptionalAuth: vi.fn(() => mockAuth),
  AuthProvider: ({ children }) => children,
}));

function renderWorkspace(props = {}) {
  return renderToStaticMarkup(
    <LanguageProvider>
      <NetworkProvider>
        <PdsEposCaseBuilderWorkspace skipLiveFetch {...props} />
      </NetworkProvider>
    </LanguageProvider>
  );
}

describe('PdsEposCaseBuilderWorkspace — integration & accessibility', () => {
  beforeEach(() => {
    mockAuth.user = null;
  });

  it('renders single h1, non-submission & privacy notices, external link labels, and keyboard tablist', () => {
    const html = renderWorkspace({ initialTab: 'builder' });
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('PDS Entitlement Exception &amp; Dealer Grievance Evidence Workspace');
    expect(html).toContain('does NOT submit grievances');
    expect(html).toContain('Do not enter Aadhaar numbers');
    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) || []).length).toBe(4);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="tabpanel"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('leaves Civic Help Setu');
    expect(html).toContain('Select an issue category');
    expect(html).not.toContain('no fallback method');
    expect(html).not.toContain('no ePoS slip or receipt was issued');
  });

  it('renders paired form labels on Case Builder intake fields and neutral observation framing', () => {
    const html = renderWorkspace({ initialTab: 'builder' });
    const requiredIds = [
      'pds-issue-type',
      'pds-state',
      'pds-portability',
      'pds-auth-mode',
      'pds-fallback',
      'pds-card-category',
      'pds-receipt-issued',
      'pds-incident-date',
      'pds-error-msg',
    ];
    for (const id of requiredIds) {
      expect(html, `for="${id}"`).toContain(`for="${id}"`);
      expect(html, `id="${id}"`).toContain(`id="${id}"`);
    }
    expect(html).toContain('Reported observation (not a verified finding)');
  });

  it('separates official requirement, explanatory tip, and maintainer note on Sources tab', () => {
    const html = renderWorkspace({ initialTab: 'sources' });
    expect(html).toContain('Official requirement:');
    expect(html).toContain('Explanatory tip:');
    expect(html).toContain('Maintainer note:');
    expect(html).toContain('Match explanation:');
    expect(html).toContain('does NOT imply');
    expect(html).toContain('Report a Record Error or Outdated Link');
    expect(html).toContain('PDS-IN-NCH-010');
    expect(html).toContain('Outside scope / unsupported');
  });

  it('explains retention, EXIF stripping, and remaining exposure on Evidence tab', () => {
    const html = renderWorkspace({ initialTab: 'evidence' });
    expect(html).toContain('Retention &amp; Sharing Policy:');
    expect(html).toContain('Raw file bytes are never uploaded');
    expect(html).toContain('Visible pixels');
    expect(html).toContain('PDF internal metadata');
    expect(html).toContain('Preparation Checklist');
    expect(html).toContain('Save draft locally');
    expect(html).toContain('User-entered process and acknowledgement history');
    expect(html).toContain('Related earlier event (optional)');
    expect(html).toContain('not verified authority actions');
    expect(html).toContain('type="date"');
  });

  it('gates Copy, TXT, JSON, and Print behind review checkbox and restricts Maintainer Review for guests', () => {
    const html = renderWorkspace({ initialTab: 'summary' });
    expect(html).toContain('Editable Case Summary');
    expect(html).toContain('I have reviewed this summary');
    expect(html).toContain('Maintainer Review Restricted');
    expect((html.match(/disabled=""/g) || []).length).toBeGreaterThanOrEqual(4);
  });

  it('denies Maintainer Review UI to citizens even with an admin-like email address', () => {
    mockAuth.user = { id: 'citizen-1', email: 'admin@civic.gov.in', role: 'citizen' };
    const html = renderToStaticMarkup(<PdsEposSourceReviewQueue />);
    expect(html).toContain('Maintainer Review Restricted');
    expect(html).not.toContain('Record review decision');
  });
});
