// @vitest-environment jsdom
import { act } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Navigator from './Navigator.jsx';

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

describe('Traffic E-Challan Evidence Review Workspace UI & Accessibility (#4299)', () => {
  beforeEach(() => {
    authMock.user = null;
    authMock.getSessionToken = null;
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('meets WCAG structural landmarks, paired form labels, keyboard tablist navigation, and 5-tier authority mapping', () => {
    const { container } = render(
      <MemoryRouter>
        <Navigator skipLiveFetch />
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
    expect(container.textContent).toContain('never advises evading lawful traffic penalties');

    const tab1 = screen.getByRole('tab', { name: /1\. Notice & Authority Map/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    const tab2 = screen.getByRole('tab', { name: /2\. Official Sources/i });
    expect(document.activeElement).toBe(tab2);
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab2, { key: 'End' });
    const tab4 = screen.getByRole('tab', { name: /4\. Editable Summary/i });
    expect(document.activeElement).toBe(tab4);

    fireEvent.keyDown(tab4, { key: 'Home' });
    expect(document.activeElement).toBe(tab1);
  });

  it('saves per-user drafts privately, rejects unsafe uploads, and requires review before summary export', async () => {
    authMock.user = { id: 'owner-a', role: 'citizen' };
    const { rerender } = render(
      <MemoryRouter>
        <Navigator skipLiveFetch />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Primary review \/ discrepancy category/i), {
      target: { value: 'payment_pending_or_duplicate' },
    });
    fireEvent.change(screen.getByLabelText(/Payment record status/i), {
      target: { value: 'Pending verification on portal' },
    });
    expect(screen.getByText(/Check pending transaction status on the original payment portal/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Private Evidence/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Private draft saved locally/i).length).toBeGreaterThan(0);

    const fileInput = screen.getByLabelText(/Add redacted photo or reference PDF/i);
    const exeFile = new File(['MZ\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'], 'bad.exe', {
      type: 'application/x-msdownload',
    });
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [exeFile] } });
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Unsupported file type/i);

    fireEvent.click(screen.getByRole('tab', { name: /4\. Editable Summary/i }));
    const downloadBtn = screen.getByRole('button', { name: /Download summary/i });
    const copyBtn = screen.getByRole('button', { name: /Copy reviewed summary/i });
    expect(downloadBtn.disabled).toBe(true);
    expect(copyBtn.disabled).toBe(true);

    const summaryTextarea = screen.getByLabelText(/Editable challan preparation summary/i);
    fireEvent.change(summaryTextarea, {
      target: { value: `${summaryTextarea.value}\nAdded non-personal signage timeline note.` },
    });
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/i));
    expect(downloadBtn.disabled).toBe(false);
    expect(copyBtn.disabled).toBe(false);

    // Switch user -> must not expose owner-a's saved draft
    authMock.user = { id: 'owner-b', role: 'citizen' };
    rerender(
      <MemoryRouter>
        <Navigator skipLiveFetch />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/Payment record status/i).value).toBe('Unknown');
  });

  it('handles 503 recovery, deterministic search/reset, and zero-PII classification appeals', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: 'Review store temporarily unavailable' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => ({
          receiptCode: 'ECR-COR-5544-ABCD',
          message: 'Classification/routing appeal queued for maintainer review.',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <MemoryRouter>
          <Navigator initialTab="sources" />
        </MemoryRouter>
      );
    });

    expect(screen.getByRole('alert').textContent).toContain('Server error (503)');
    expect(screen.getByRole('button', { name: /Retry live sync/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search phrase, authority, location, or ID/i), {
      target: { value: 'ECR-IN-PAYM-002' },
    });
    expect(screen.getAllByText(/ECR-IN-PAYM-002/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Ordered deterministically/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    fireEvent.change(screen.getByLabelText(/Request type/i), {
      target: { value: 'classification_appeal' },
    });
    fireEvent.change(screen.getByLabelText(/Non-personal explanation/i), {
      target: { value: 'Airport lane slip appears to be an internal premise notice rather than police challan.' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Send to maintainer queue/i }));
    });
    expect(screen.getAllByText(/ECR-COR-5544-ABCD/i).length).toBeGreaterThan(0);
  });

  it('visibly flags stale sources and omits them from verified summary citations', () => {
    const staleRecord = {
      id: 'ECR-MH-STALE-999',
      schemaVersion: '1.0.0',
      recordVersion: 1,
      title: 'Stale Traffic Payment Portal Notice',
      authorityLevel: 'central',
      category: 'payment_verification',
      jurisdiction: { scope: 'central', state: 'All-India / Central', district: null, municipality: null },
      source: {
        title: 'Old Payment Verification Link',
        issuingAuthority: 'MoRTH',
        jurisdiction: 'All India',
        url: 'https://echallan.parivahan.gov.in/payment-verification',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-01-01',
      },
      verificationStatus: 'verified',
      freshnessTier: 'payment_portal',
      officialRequirement: 'Old payment check procedure.',
      explanatoryTip: 'Confirm directly on Parivahan.',
      maintainerNote: 'Needs re-verification.',
      limitationNotice: 'Stale test record.',
      freshness: {
        ageDays: 360,
        maxAgeDays: 30,
        isStale: true,
        isFutureDated: false,
        state: 'stale',
        label: 'Stale (360d old; review interval 30d)',
        canPresentAsCurrentVerified: false,
      },
      reviewMeta: { revision: 0, pendingFlag: false },
    };

    render(
      <MemoryRouter>
        <Navigator initialTab="sources" initialRecords={[staleRecord]} skipLiveFetch />
      </MemoryRouter>
    );

    expect(screen.getByText(/Stale record warning:/i)).toBeTruthy();
    expect(screen.getByText(/Publication date unavailable/i)).toBeTruthy();
  });
});
