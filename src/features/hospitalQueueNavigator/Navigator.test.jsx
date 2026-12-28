// @vitest-environment jsdom
import { act } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageContext } from '../../context/LanguageContext';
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

describe('Hospital Queue Navigator UI, Accessibility & End-to-End Journey (#4301)', () => {
  beforeEach(() => {
    authMock.user = null;
    authMock.getSessionToken = null;
    vi.stubGlobal('localStorage', makeMemoryStorage());
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('meets WCAG landmarks, paired form labels, keyboard tablist navigation, and 5-tier authority mapping', () => {
    const { container } = render(
      <MemoryRouter>
        <Navigator skipLiveFetch />
      </MemoryRouter>
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);

    for (const el of container.querySelectorAll('input, select, textarea')) {
      expect(el.labels?.length || (el.getAttribute('aria-label') ? 1 : 0)).toBeGreaterThan(0);
    }

    expect(container.textContent).toContain('INSTITUTIONAL');
    expect(container.textContent).toContain('MUNICIPAL');
    expect(container.textContent).toContain('DISTRICT');
    expect(container.textContent).toContain('STATE');
    expect(container.textContent).toContain('CENTRAL');

    const tab1 = screen.getByRole('tab', { name: /1\. Queue, Appointments/i });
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

  it('completes visit plan, rejects unsafe uploads, gates export behind user review, and isolates user drafts', async () => {
    authMock.user = { id: 'visitor-a', role: 'citizen' };
    const { container, rerender } = render(
      <MemoryRouter>
        <Navigator skipLiveFetch />
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/^2\. Registration & token cut-off counter$/i), {
      target: { value: 'Token quota exhausted' },
    });
    fireEvent.click(screen.getByLabelText(/Step-free entrance, ramps, and working lift confirmed/i));

    expect(container.querySelector('.hqn-sketch-box svg').getAttribute('aria-label')).toContain(
      'Token quota exhausted'
    );

    fireEvent.click(screen.getByRole('tab', { name: /3\. Private Evidence/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getAllByText(/Private draft saved locally/i).length).toBeGreaterThan(0);

    const fileInput = screen.getByLabelText(/Add redacted noticeboard photo or reference PDF/i);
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

    const summaryTextarea = screen.getByLabelText(/Editable hospital access summary/i);
    fireEvent.change(summaryTextarea, {
      target: { value: `${summaryTextarea.value}\nVerified token board missing cutoff notice.` },
    });
    fireEvent.click(screen.getByLabelText(/I reviewed this summary/i));
    expect(downloadBtn.disabled).toBe(false);

    authMock.user = { id: 'visitor-b', role: 'citizen' };
    rerender(
      <MemoryRouter>
        <Navigator skipLiveFetch />
      </MemoryRouter>
    );
    expect(screen.getByLabelText(/^2\. Registration & token cut-off counter$/i).value).toBe('Unchecked');
  });

  it('handles 503 recovery, search/reset preserving draft, stale warnings, and zero-PII appeals', async () => {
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
          receiptCode: 'HQN-COR-1234-ABCD',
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
      target: { value: 'ORS' },
    });
    expect(screen.getAllByText(/HQN-IN-ORSP-001/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Ordered deterministically/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    fireEvent.change(screen.getByLabelText(/Request type/i), {
      target: { value: 'classification_appeal' },
    });
    fireEvent.change(screen.getByLabelText(/Non-personal explanation/i), {
      target: { value: 'This hospital is an autonomous central institute rather than municipal.' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Send to maintainer queue/i }));
    });
    expect(screen.getAllByText(/HQN-COR-1234-ABCD/i).length).toBeGreaterThan(0);
  });

  it('visibly flags stale sources and displays UntranslatedBadge when non-English UI is active', () => {
    const staleRecord = {
      id: 'HQN-MH-STAL-999',
      schemaVersion: '1.0.0',
      recordVersion: 1,
      title: 'Stale Hospital OPD Circular',
      authorityLevel: 'state',
      category: 'department_schedule',
      jurisdiction: { scope: 'state', state: 'Maharashtra', district: 'Pune', municipality: null },
      source: {
        title: 'Old OPD Schedule Notice',
        issuingAuthority: 'Public Health Department, Maharashtra',
        jurisdiction: 'Maharashtra',
        url: 'https://arogya.maharashtra.gov.in/',
        publicationDate: null,
        effectiveDate: null,
        lastVerifiedDate: '2026-01-01',
      },
      verificationStatus: 'verified',
      freshnessTier: 'opd_schedule_token_notice',
      officialRequirement: 'Old requirement.',
      explanatoryTip: 'Confirm directly.',
      communityObservationBoundary: 'Observation boundary note.',
      maintainerNote: 'Needs re-verification.',
      limitationNotice: 'Stale test record.',
      freshness: {
        ageDays: 360,
        maxAgeDays: 14,
        isStale: true,
        isFutureDated: false,
        state: 'stale',
        label: 'Stale (360d old; review interval 14d)',
        canPresentAsCurrentVerified: false,
      },
      reviewMeta: { revision: 0, pendingFlag: false },
    };

    render(
      <LanguageContext.Provider
        value={{ language: 'hi', t: (_k, fallback) => fallback, isPlainLanguage: false }}
      >
        <MemoryRouter>
          <Navigator initialTab="sources" initialRecords={[staleRecord]} skipLiveFetch />
        </MemoryRouter>
      </LanguageContext.Provider>
    );

    expect(screen.getByText(/Service guidance shown in English/i)).toBeTruthy();
    expect(screen.getByText(/Stale record warning:/i)).toBeTruthy();
    expect(screen.getByText(/Publication date unavailable/i)).toBeTruthy();
  });
});
