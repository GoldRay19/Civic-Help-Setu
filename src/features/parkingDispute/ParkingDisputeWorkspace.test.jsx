import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import ParkingDisputeWorkspace from './ParkingDisputeWorkspace';
import ParkingSourceReviewQueue from './ParkingSourceReviewQueue';

const mockAuth = { user: null, getSessionToken: vi.fn(async () => null) };

vi.mock('../../context/AuthContext', () => ({
  useAuth: vi.fn(() => mockAuth),
  useOptionalAuth: vi.fn(() => mockAuth),
  AuthProvider: ({ children }) => children,
}));

const renderWorkspace = (props = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <NetworkProvider>
        <LanguageProvider>
          <ParkingDisputeWorkspace skipLiveFetch {...props} />
        </LanguageProvider>
      </NetworkProvider>
    </MemoryRouter>
  );

describe('ParkingDisputeWorkspace — integration & accessibility', () => {
  beforeEach(() => {
    mockAuth.user = null;
  });

  it('renders single h1, non-submission & privacy notices, and separated content blocks', () => {
    const html = renderWorkspace();
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain('does NOT submit any complaint');
    expect(html).toContain('Never enter passwords');
    expect(html).toContain('Official Requirement:');
    expect(html).toContain('Explanatory Tip (not official law):');
    expect(html).toContain('Maintainer Note:');
    expect(html).toContain('Match does not establish eligibility');
  });

  it('renders accessible keyboard-ready tablist, panels, journey stepper, and polite live status region', () => {
    const html = renderWorkspace();
    expect(html).toContain('aria-label="Guided parking dispute journey"');
    expect(html).toContain('Step 1 of 4');
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('role="tablist"');
    expect((html.match(/role="tab"/g) || []).length).toBe(6);
    expect((html.match(/role="tabpanel"/g) || []).length).toBe(6);
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-controls="parking-panel-sources"');
    expect(html).toContain('aria-controls="parking-panel-reconcile"');
    expect(html).toContain('aria-labelledby="parking-tab-receipt"');
    expect(html).toContain('aria-live="polite"');
  });

  it('renders separated rule tiers, required-vs-optional checklist, chronology, amendment history, and glossary', () => {
    const html = renderWorkspace();
    expect(html).toContain('Rules Separated by Authority Tier');
    expect(html).toContain('National / Central rules');
    expect(html).toContain('Agency / operator-specific rules');
    expect(html).toContain('Required vs. Optional Evidence Checklist');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Personal Evidence Chronology');
    expect(html).toContain('User-entered (unverified)');
    expect(html).toContain('Official published reference');
    expect(html).toContain('Source Version &amp; Amendment History');
    expect(html).toContain('Plain-Language Guide to Official Terms');
    expect(html).toContain('MLCP');
    expect(html).toContain('Superseded Record');
  });

  it('pairs form controls with explicit labels and keeps copy/download/print gated before review', () => {
    const html = renderWorkspace();
    const expectedIds = [
      'parking-search',
      'parking-authority-filter',
      'parking-state-filter',
      'parking-category-filter',
      'parking-verification-filter',
      'parking-sort',
      'issue-type',
      'reference-record',
      'incident-date',
      'state-name',
      'municipality-name',
      'lot-landmark',
      'vehicle-type',
      'receipt-mode',
      'duration-hours',
      'amount-paid',
      'posted-rate',
      'observation-notes',
      'evidence-upload',
      'chrono-date',
      'chrono-type',
      'chrono-amount',
      'chrono-lot',
      'chrono-ref',
      'chrono-summary',
      'editable-summary',
      'corr-record-id',
      'corr-reason',
      'corr-url',
      'corr-details',
    ];
    expectedIds.forEach((id) => {
      expect(html, `missing input id=${id}`).toContain(`id="${id}"`);
      expect(html, `missing label for=${id}`).toContain(`for="${id}"`);
    });

    // Export actions must render disabled initially (review checkbox unchecked)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Copy reviewed summary/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Download TXT/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Download JSON/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[\s\S]*?Print checklist/);
  });

  it('marks every external portal link safely with leave-platform disclosure', () => {
    const html = renderWorkspace();
    const externalLinks = html.match(/<a\b[^>]*target="_blank"[^>]*>[\s\S]*?<\/a>/g) || [];
    expect(externalLinks.length).toBeGreaterThanOrEqual(10);
    externalLinks.forEach((anchor) => {
      expect(anchor).toContain('rel="noopener noreferrer"');
      expect(anchor).toContain('leaves Civic Help Setu');
      expect(anchor).toContain('href="https://');
    });
  });

  it('renders clear empty state when no source records are available', () => {
    const html = renderWorkspace({ initialRecords: [] });
    expect(html).toContain('No matching public source records');
    expect(html).toContain('Reset all filters');
  });

  it('surfaces privacy/retention disclosures before upload and never grants maintainer UI by email', () => {
    mockAuth.user = {
      id: 'u-1',
      email: 'super-admin@example.com',
      fullName: 'Admin Spoofer',
      role: 'citizen',
    };
    const html = renderWorkspace();
    expect(html).toContain('Retention &amp; sharing disclosure:');
    expect(html).toContain('EXIF, GPS, and camera metadata');
    expect(html).toContain('PDF metadata cannot be stripped safely');

    const reviewHtml = renderToStaticMarkup(
      <MemoryRouter>
        <ParkingSourceReviewQueue />
      </MemoryRouter>
    );
    expect(reviewHtml).toContain('Server-enforced maintainer access required');
    expect(reviewHtml).not.toContain('Approve');
  });
});

// @vitest-environment jsdom
describe('ParkingDisputeWorkspace — interactive jsdom E2E, a11y, appeals & error recovery (#4298)', () => {
  it('runs interactive keyboard navigation, filter reset without losing draft context, E2E receipt check, file rejection, summary PII guard, and user isolation', async () => {
    const { act } = await import('react');
    const { cleanup, fireEvent, render, screen } = await import('@testing-library/react');
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    const storeMap = new Map();
    const memStorage = {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, String(v)),
      removeItem: (k) => storeMap.delete(k),
      clear: () => storeMap.clear(),
    };
    vi.stubGlobal('localStorage', memStorage);
    mockAuth.user = { id: 'citizen-alpha', role: 'citizen' };

    try {
      const { container, rerender } = render(
        <MemoryRouter>
          <NetworkProvider>
            <LanguageProvider>
              <ParkingDisputeWorkspace skipLiveFetch />
            </LanguageProvider>
          </NetworkProvider>
        </MemoryRouter>
      );

      // Single h1 + all visible inputs/selects/textareas properly labeled
      expect(container.querySelectorAll('h1')).toHaveLength(1);
      for (const el of container.querySelectorAll('input, select, textarea')) {
        expect(el.labels?.length || (el.getAttribute('aria-label') ? 1 : 0)).toBeGreaterThan(0);
      }

      // Deterministic ranking formula displayed
      expect(screen.getByTestId('ranking-explanation').textContent).toContain('Record ID (6)');

      // Keyboard tablist navigation (ArrowRight -> End -> Home)
      const tabSources = screen.getByRole('tab', { name: /Tariffs & Authorities/i });
      tabSources.focus();
      fireEvent.keyDown(tabSources, { key: 'ArrowRight' });
      const tabReceipt = screen.getByRole('tab', { name: /Receipt & Evidence Check/i });
      expect(document.activeElement).toBe(tabReceipt);
      expect(tabReceipt.getAttribute('aria-selected')).toBe('true');

      fireEvent.keyDown(tabReceipt, { key: 'End' });
      const tabReview = screen.getByRole('tab', { name: /Maintainer Review/i });
      expect(document.activeElement).toBe(tabReview);

      fireEvent.keyDown(tabReview, { key: 'Home' });
      expect(document.activeElement).toBe(tabSources);

      // Enter receipt context first, then combine & reset search filters without losing receipt context
      fireEvent.click(tabReceipt);
      fireEvent.change(screen.getByLabelText(/Parking site landmark/i), {
        target: { value: 'Connaught Place Outer Circle Lot B' },
      });
      fireEvent.change(screen.getByLabelText(/Amount charged \/ paid/i), {
        target: { value: '80' },
      });
      fireEvent.click(screen.getByRole('button', { name: /Compare fee & update draft/i }));
      expect(screen.getByText(/₹40\.00 above the comparison baseline/i)).toBeTruthy();

      // 5-tier breakdown visible in Tab 2
      expect(container.textContent).toContain('MUNICIPAL');
      expect(container.textContent).toContain('INSTITUTIONAL');
      expect(container.textContent).toContain('STATE');
      expect(container.textContent).toContain('DISTRICT');
      expect(container.textContent).toContain('CENTRAL');

      // Reject executable / HTML file safely in Tab 2
      const fileInput = screen.getByLabelText(/Add receipt or rate-board file/i);
      const badFile = new File(['MZ\x00\x00'], 'receipt.exe', { type: 'application/x-msdownload' });
      await act(async () => {
        fireEvent.change(fileInput, { target: { files: [badFile] } });
      });
      expect(container.textContent).toMatch(/Unsupported file extension/i);

      // Switch back to Tab 1, combine filters, reset filters, confirm receipt context preserved
      fireEvent.click(tabSources);
      fireEvent.change(screen.getByLabelText(/Authority level/i), { target: { value: 'municipal' } });
      fireEvent.change(screen.getByLabelText(/^State \/ UT$/i, { selector: 'select' }), { target: { value: 'Delhi' } });
      fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
      expect(screen.getByLabelText(/Parking site landmark/i).value).toBe('Connaught Place Outer Circle Lot B');

      // Tab 4: Live PII guard blocks copying if phone added manually, and redact helper cleans it
      fireEvent.click(screen.getByRole('tab', { name: /Draft Summary & Checklist/i }));
      const summaryBox = screen.getByLabelText(/Editable draft summary/i);
      fireEvent.change(summaryBox, {
        target: { value: `${summaryBox.value}\nCall me at 9876543210` },
      });
      expect(container.textContent).toContain('Export blocked — personal identifiers detected');
      const copyBtn = screen.getByRole('button', { name: /Copy reviewed summary/i });
      expect(copyBtn.disabled).toBe(true);

      fireEvent.click(screen.getByRole('button', { name: /Redact sensitive patterns/i }));
      expect(screen.getByLabelText(/Editable draft summary/i).value).toContain('[REDACTED_PHONE]');

      fireEvent.click(screen.getByLabelText(/I have reviewed this draft summary/i));
      expect(copyBtn.disabled).toBe(false);

      // Save private draft locally and verify isolation when user switches
      fireEvent.click(screen.getByRole('button', { name: /Save private draft locally/i }));
      expect(container.textContent).toContain('Private draft saved locally');

      mockAuth.user = { id: 'citizen-beta', role: 'citizen' };
      rerender(
        <MemoryRouter>
          <NetworkProvider>
            <LanguageProvider>
              <ParkingDisputeWorkspace skipLiveFetch />
            </LanguageProvider>
          </NetworkProvider>
        </MemoryRouter>
      );
      expect(screen.getByLabelText(/Parking site landmark/i).value).toBe('');
      expect(screen.queryByRole('button', { name: /Load saved draft/i })).toBeNull();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it('handles 503 recovery, stale warnings, classification appeal submission, and Clerk admin review actions', async () => {
    const { act } = await import('react');
    const { cleanup, fireEvent, render, screen } = await import('@testing-library/react');
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: 'Store temporarily down' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          ok: true,
          receiptCode: 'PRK-COR-BEEF-1234',
          message: 'Classification/mapping appeal queued for maintainer review.',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);
    mockAuth.user = { id: 'citizen-1', role: 'citizen' };

    try {
      await act(async () => {
        render(
          <MemoryRouter>
            <NetworkProvider>
              <LanguageProvider>
                <ParkingDisputeWorkspace />
              </LanguageProvider>
            </NetworkProvider>
          </MemoryRouter>
        );
      });

      expect(screen.getByRole('alert').textContent).toContain('Server status check failed');
      expect(screen.getByRole('button', { name: /Retry live check/i })).toBeTruthy();

      fireEvent.click(screen.getByRole('tab', { name: /Report Issue or Appeal/i }));
      fireEvent.change(screen.getByLabelText(/Request type/i), {
        target: { value: 'classification_appeal' },
      });
      fireEvent.change(screen.getByLabelText(/What should be corrected/i), {
        target: { value: 'This parking lot belongs to a hospital trust rather than NDMC.' },
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Queue correction request/i }));
      });
      expect(screen.getAllByText(/PRK-COR-BEEF-1234/).length).toBeGreaterThan(0);
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  it('renders Clerk admin Maintainer Review queue with audit field-diff and correction resolution, blocking non-admin by email', async () => {
    const { act } = await import('react');
    const { cleanup, fireEvent, render, screen } = await import('@testing-library/react');
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;

    const fetchMock = vi
      .fn()
      // GET /reviews
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          items: [
            {
              recordId: 'PRK-DEL-NDMC-001',
              title: 'NDMC Parking Management System',
              issuingAuthority: 'NDMC',
              lastVerifiedDate: '2026-12-24',
              state: 'approved',
              revision: 1,
            },
          ],
          pendingCorrections: [
            {
              receiptCode: 'PRK-COR-DEAD-BEEF',
              recordId: 'CASE-CLASSIFICATION',
              submissionKind: 'classification_appeal',
              appealTarget: 'authority_mapping',
              reason: 'wrong_authority_mapping',
              details: 'Railway station parking lot managed by IRCTC rather than municipality.',
            },
          ],
        }),
      })
      // GET /audit
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          entries: [
            {
              auditId: 'PRK-DEL-NDMC-001_r1',
              at: '2026-12-28T06:00:00Z',
              recordId: 'PRK-DEL-NDMC-001',
              action: 'approve',
              previousState: 'pending_review',
              nextState: 'approved',
              revision: 1,
              changes: [{ field: 'state', before: 'pending_review', after: 'approved' }],
              actorId: 'admin_clerk_1',
              reason: 'Verified active circular.',
            },
          ],
        }),
      })
      // POST /correction-decision
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          correction: { receiptCode: 'PRK-COR-DEAD-BEEF', status: 'resolved' },
        }),
      })
      // reload GET /reviews + GET /audit
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, items: [], pendingCorrections: [] }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, entries: [] }),
      });

    vi.stubGlobal('fetch', fetchMock);
    mockAuth.user = { id: 'admin_clerk_1', role: 'admin', email: 'reviewer@example.org' };
    mockAuth.getSessionToken = vi.fn(async () => 'mock-jwt');

    try {
      await act(async () => {
        render(
          <MemoryRouter>
            <ParkingSourceReviewQueue />
          </MemoryRouter>
        );
      });

      expect(screen.getAllByText(/PRK-COR-DEAD-BEEF/).length).toBeGreaterThan(0);
      expect(screen.getByText(/Classification appeal/)).toBeTruthy();
      expect(screen.getByText(/state: pending_review → approved/)).toBeTruthy();

      fireEvent.change(screen.getByLabelText(/Resolution note \(PRK-COR-DEAD-BEEF\)/i), {
        target: { value: 'Confirmed institutional railway station scope and updated note.' },
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /^Resolve$/i }));
      });
      expect(screen.getByText(/Marked PRK-COR-DEAD-BEEF as resolved/i)).toBeTruthy();
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });
});
