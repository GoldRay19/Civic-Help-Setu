// @vitest-environment jsdom
import { act } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JunctionSafetyCoordinator from './JunctionSafetyCoordinator.jsx';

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

describe('Traffic Signal Failure & Junction Safety Coordinator UI & Accessibility (#4300)', () => {
  beforeEach(() => {
    authMock.user = null;
    authMock.getSessionToken = null;
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('meets WCAG landmarks, paired labels, keyboard tablist navigation, and separated 5-tier authorities', () => {
    const { container } = render(
      <MemoryRouter>
        <JunctionSafetyCoordinator skipLiveFetch />
      </MemoryRouter>
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);

    for (const el of container.querySelectorAll('input, select, textarea')) {
      expect(el.labels?.length || (el.getAttribute('aria-label') ? 1 : 0)).toBeGreaterThan(0);
    }

    expect(container.textContent).toContain('MUNICIPAL');
    expect(container.textContent).toContain('DISTRICT');
    expect(container.textContent).toContain('STATE');
    expect(container.textContent).toContain('CENTRAL');
    expect(container.textContent).toContain('INSTITUTIONAL');

    const tab1 = screen.getByRole('tab', { name: /1\. Junction Faults/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    const tab2 = screen.getByRole('tab', { name: /2\. Official Sources/i });
    expect(document.activeElement).toBe(tab2);
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab2, { key: 'End' });
    const tab4 = screen.getByRole('tab', { name: /4\. Editable Summary/i });
    expect(document.activeElement).toBe(tab4);
    expect(tab4.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tab4, { key: 'Home' });
    expect(document.activeElement).toBe(tab1);
  });

  it('detects conflicting signal directions, enforces evidence rejection, gates summary export, and isolates user drafts', async () => {
    authMock.user = { id: 'resident-a', role: 'citizen' };
    const { container, rerender } = render(
      <MemoryRouter>
        <JunctionSafetyCoordinator skipLiveFetch />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/Signal or junction safety category/i), {
      target: { value: 'conflicting_signal_phases' },
    });
    fireEvent.change(screen.getByLabelText(/^North approach arm \(N\)$/i), {
      target: { value: 'Showing green simultaneously' },
    });
    fireEvent.change(screen.getByLabelText(/^East approach arm \(E\)$/i), {
      target: { value: 'Showing green simultaneously' },
    });
    fireEvent.change(screen.getByLabelText(/Observation date/i), {
      target: { value: '2026-12-26' },
    });

    expect(container.querySelector('.tsj-junction-box svg').getAttribute('aria-label')).toContain(
      'Conflicting directions reported'
    );
    expect(screen.getByText(/Emergency 112 \/ Traffic Police/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Private Evidence/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Private draft saved locally/i).length).toBeGreaterThan(0);

    const fileInput = screen.getByLabelText(/Add redacted intersection photo or reference PDF/i);
    const exeFile = new File(['MZ\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'], 'bad.exe', {
      type: 'application/x-msdownload',
    });
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [exeFile] } });
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Unsupported file type/i);

    fireEvent.click(screen.getByRole('tab', { name: /4\. Editable Summary/i }));
    const downloadBtn = screen.getByRole('button', { name: /Download summary/i });
    expect(downloadBtn.disabled).toBe(true);

    const summaryTextarea = screen.getByLabelText(/Editable observation summary/i);
    fireEvent.change(summaryTextarea, {
      target: { value: `${summaryTextarea.value}\nVerified edited junction conflict note.` },
    });
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/i));
    expect(downloadBtn.disabled).toBe(false);

    authMock.user = { id: 'resident-b', role: 'citizen' };
    rerender(
      <MemoryRouter>
        <JunctionSafetyCoordinator skipLiveFetch />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/^North approach arm \(N\)$/i).value).toBe('Unchecked');
  });

  it('handles 503 recovery, configurable freshness thresholds, deterministic search/reset, stale warnings, and zero-PII appeals', async () => {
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
          receiptCode: 'TSJ-COR-1234-ABCD',
          message: 'Classification/escalation appeal queued for maintainer review.',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <MemoryRouter>
          <JunctionSafetyCoordinator initialTab="sources" />
        </MemoryRouter>
      );
    });

    expect(screen.getByRole('alert').textContent).toContain('Server error (503)');
    expect(screen.getByRole('button', { name: /Retry live sync/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Freshness policy \(days\)/i }));
    expect(screen.getByLabelText(/Active signal repair & traffic diversion advisories/i)).toBeTruthy();

    expect(screen.getAllByText(/Stale record warning:/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Search phrase, authority, location, or ID/i), {
      target: { value: '1913' },
    });
    expect(screen.getAllByText(/TSJ-TN-GCCP-012/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Ordered deterministically/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    fireEvent.change(screen.getByLabelText(/Request type/i), {
      target: { value: 'classification_appeal' },
    });
    fireEvent.change(screen.getByLabelText(/Non-personal explanation/i), {
      target: { value: 'This junction sits inside a cantonment estate rather than a city street.' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Send to maintainer queue/i }));
    });
    expect(screen.getAllByText(/TSJ-COR-1234-ABCD/i).length).toBeGreaterThan(0);
  });

  it('flags out-of-window >14d observations, protects copy before review, and loads maintainer queue for admin tokens', async () => {
    authMock.user = { id: 'admin-1', role: 'admin' };
    authMock.getSessionToken = vi.fn().mockResolvedValue('mock-jwt-token');

    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith('/reviews')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            records: [
              {
                id: 'TSJ-MH-MCGM-009',
                verificationStatus: 'verified',
                reviewMeta: { revision: 0 },
              },
            ],
            pendingCorrections: [],
          }),
        };
      }
      if (String(url).endsWith('/audit')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            entries: [
              {
                id: 'aud-1',
                recordId: 'TSJ-MH-MCGM-009',
                action: 'approve',
                previousStatus: 'unverified',
                nextStatus: 'verified',
                revision: 1,
                reviewer: 'admin-1',
                at: '2026-12-27T10:00:00Z',
                reason: 'Verified MCGM portal header.',
                changes: [{ field: 'verificationStatus', before: 'unverified', after: 'verified' }],
              },
            ],
          }),
        };
      }
      return { ok: false, status: 503, json: async () => ({ error: 'offline' }) };
    });
    vi.stubGlobal('fetch', fetchMock);

    await act(async () => {
      render(
        <MemoryRouter>
          <JunctionSafetyCoordinator skipLiveFetch />
        </MemoryRouter>
      );
    });

    fireEvent.change(screen.getByLabelText(/Observation date/i), {
      target: { value: '2025-12-01' },
    });
    expect(screen.getByText(/Time-bound check:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Editable Summary/i }));
    const summaryBox = screen.getByLabelText(/Editable observation summary/i);
    const copyEv = new Event('copy', { bubbles: true, cancelable: true });
    summaryBox.dispatchEvent(copyEv);
    expect(copyEv.defaultPrevented).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /2\. Official Sources/i }));
    });
    expect(await screen.findByText(/Verified MCGM portal header/i)).toBeTruthy();
  });
});
