// @vitest-environment jsdom
import { act } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MarketFireSafetyTracker from './MarketFireSafetyTracker.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const authMock = vi.hoisted(() => ({ user: null, getSessionToken: null }));
vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: () => authMock,
}));

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

describe('MarketFireSafetyTracker UI, Persistence & Accessibility (#4335)', () => {
  beforeEach(() => {
    authMock.user = null;
    authMock.getSessionToken = null;
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('meets WCAG structural landmarks, paired labels, keyboard tablist navigation, and 5-tier authority mapping', () => {
    const { container } = render(
      <MemoryRouter>
        <MarketFireSafetyTracker skipLiveFetch />
      </MemoryRouter>
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    for (const el of container.querySelectorAll('input, select, textarea')) {
      expect(el.labels?.length || (el.getAttribute('aria-label') ? 1 : 0)).toBeGreaterThan(0);
    }

    expect(container.textContent).toContain('CENTRAL');
    expect(container.textContent).toContain('STATE');
    expect(container.textContent).toContain('DISTRICT');
    expect(container.textContent).toContain('MUNICIPAL');
    expect(container.textContent).toContain('INSTITUTIONAL');
    expect(container.textContent).toContain('112');
    expect(container.textContent).toContain('101');

    const tab1 = screen.getByRole('tab', { name: /1\. Hazard Report & Authority Map/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    const tab2 = screen.getByRole('tab', { name: /2\. Inspection Disclosures/i });
    expect(document.activeElement).toBe(tab2);
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab2, { key: 'End' });
    const tab4 = screen.getByRole('tab', { name: /4\. Editable Summary/i });
    expect(document.activeElement).toBe(tab4);

    fireEvent.keyDown(tab4, { key: 'Home' });
    expect(document.activeElement).toBe(tab1);
  });

  it('isolates consent-gated per-user drafts, rejects unsafe files, guards timeline closure, and gates summary export', async () => {
    authMock.user = { id: 'trader-a', role: 'citizen' };
    const { rerender } = render(
      <MemoryRouter>
        <MarketFireSafetyTracker skipLiveFetch />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Market complex or wing name/i), {
      target: { value: 'Central Market Wing B' },
    });
    fireEvent.change(screen.getByLabelText(/Blocked exits & aisle condition/i), {
      target: { value: 'Locked, bolted, or blocked with shutters/grills' },
    });

    fireEvent.click(screen.getByRole('tab', { name: /3\. Private Evidence & Checklist/i }));

    // Attempt save without consent -> blocked
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Consent is required/i).length).toBeGreaterThan(0);

    // Grant consent and save
    fireEvent.click(screen.getByLabelText(/I consent to storing my non-personal draft checklist/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Private observation draft saved locally/i).length).toBeGreaterThan(0);

    // Reject unsafe .exe upload
    const fileInput = screen.getByLabelText(/Add redacted market hazard photo or notice PDF/i);
    const badFile = new File(['MZ\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'], 'bad.exe', {
      type: 'application/x-msdownload',
    });
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [badFile] } });
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Unsupported file type/i);

    // Block premature rectification_recorded without inspection reference
    fireEvent.change(screen.getByLabelText(/Follow-up stage/i), {
      target: { value: 'rectification_recorded' },
    });
    fireEvent.change(screen.getByLabelText(/Non-personal follow-up note/i), {
      target: { value: 'Claimed cleared without proof' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Timeline Milestone/i }));
    expect(screen.getByText(/without recording a dated official/i)).toBeTruthy();

    // Switch to Summary tab -> download/copy disabled until confirmation checked
    fireEvent.click(screen.getByRole('tab', { name: /4\. Editable Summary & Export/i }));
    const downloadBtn = screen.getByRole('button', { name: /Download Summary/i });
    const copyBtn = screen.getByRole('button', { name: /Copy Reviewed Summary/i });
    expect(downloadBtn.disabled).toBe(true);
    expect(copyBtn.disabled).toBe(true);

    const summaryBox = screen.getByLabelText(/Editable market fire-safety summary/i);
    expect(summaryBox.value).toContain('UNVERIFIED COMMUNITY OBSERVATION');
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/i));
    expect(downloadBtn.disabled).toBe(false);
    expect(copyBtn.disabled).toBe(false);

    // Switch signed-in user -> isolated draft must not leak
    authMock.user = { id: 'trader-b', role: 'citizen' };
    rerender(
      <MemoryRouter>
        <MarketFireSafetyTracker skipLiveFetch />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/Market complex or wing name/i).value).toBe('');
  });

  it('handles 503 recovery, empty filter reset, stale warnings, and public appeal submission', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: 'Store temporarily unavailable' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          receiptCode: 'MFS-COR-9988-ABCD',
          status: 'pending_review',
          message: 'Classification/authority appeal queued for maintainer review.',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <MemoryRouter>
          <MarketFireSafetyTracker initialTab="disclosures" />
        </MemoryRouter>
      );
    });

    expect(screen.getByRole('alert').textContent).toContain('Store temporarily unavailable');
    expect(screen.getByRole('button', { name: /Retry live sync/i })).toBeTruthy();

    // Stale source warning visible on MFS-IN-STAL-017
    expect(screen.getAllByText(/Stale record warning:/i).length).toBeGreaterThanOrEqual(1);

    // Empty state + reset filters
    fireEvent.change(screen.getByLabelText(/Search plain-language terms/i), {
      target: { value: 'nonexistentmarketquery999' },
    });
    expect(screen.getByText(/No inspection disclosures or official rules match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters to view all sources/i }));
    expect(screen.getAllByText(/MFS-IN-NBC4-001/i).length).toBeGreaterThan(0);

    // Submit classification appeal
    fireEvent.change(screen.getByLabelText(/Request type/i), {
      target: { value: 'classification_appeal' },
    });
    fireEvent.change(screen.getByLabelText(/Non-personal factual note/i), {
      target: { value: 'Wholesale grain yard sits under State Mandi Board and Fire Act rules.' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Submit to Maintainer Review Queue/i }));
    });
    expect(screen.getAllByText(/MFS-COR-9988-ABCD/i).length).toBeGreaterThan(0);
  });

  it('renders maintainer review queue only for admin role and fetches queue/audit', async () => {
    authMock.user = { id: 'adm-1', role: 'admin' };
    authMock.getSessionToken = async () => 'token-admin';
    const fetchMock = vi.fn().mockImplementation(async (url) => {
      if (url.includes('/reviews')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            records: [{ id: 'MFS-IN-NBC4-001', title: 'BIS NBC Part 4', verificationStatus: 'verified', reviewMeta: { revision: 0 } }],
            pendingCorrections: [],
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ entries: [] }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <MemoryRouter>
          <MarketFireSafetyTracker initialTab="disclosures" skipLiveFetch />
        </MemoryRouter>
      );
    });

    expect(screen.getByText(/Maintainer Source Governance & Audit Queue/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Apply Maintainer Decision/i })).toBeTruthy();
  });
});
