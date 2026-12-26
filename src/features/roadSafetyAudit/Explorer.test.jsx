// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import routeDefs from '../../learn/routes/road-safety-audit.js';
import Explorer from './Explorer.jsx';
import { records } from './catalog.js';

function makeReviewsPayload(state = 'approved') {
  return Object.fromEntries(
    records.map((r) => [r.id, { state, revision: 0, reason: null }]),
  );
}

describe('District Road Safety Audit Explorer UI (#5460)', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('registers a valid /learn route entry', () => {
    expect(routeDefs).toHaveLength(1);
    expect(routeDefs[0].path).toBe('road-safety-audit');
    expect(typeof routeDefs[0].load).toBe('function');
    expect(routeDefs[0].title).toBeTruthy();
  });

  it('shows loading state then loaded records with stale-source warnings when referenceDate is past threshold', async () => {
    let resolveFetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );

    render(
      <MemoryRouter>
        <Explorer referenceDate="2027-02-15" />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Checking live source review status/i)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();

    resolveFetch({
      ok: true,
      status: 200,
      json: async () => makeReviewsPayload('approved'),
    });

    await waitFor(() => {
      expect(screen.getByText(/Live source review status loaded/i)).toBeTruthy();
    });

    const staleWarnings = screen.getAllByText(/Stale source warning:/i);
    expect(staleWarnings.length).toBeGreaterThan(0);
  });

  it('renders unavailable-source state honestly on HTTP 503', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({ error: 'unavailable' }),
      })),
    );

    render(
      <MemoryRouter>
        <Explorer referenceDate="2026-12-25" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Live review service unavailable/i)).toBeTruthy();
    });
  });

  it('renders error state with retry action on network failure', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => makeReviewsPayload('approved'),
      });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <Explorer referenceDate="2026-12-25" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Live review status could not be loaded/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry review status/i }));

    await waitFor(() => {
      expect(screen.getByText(/Live source review status loaded/i)).toBeTruthy();
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('handles unsupported jurisdiction, empty search state, and filter reset', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => makeReviewsPayload('approved'),
      })),
    );

    render(
      <MemoryRouter>
        <Explorer referenceDate="2026-12-25" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Live source review status loaded/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Jurisdiction/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByText(/No jurisdiction-specific portal listed yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Jurisdiction/i), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText(/Search titles/i), {
      target: { value: 'xyznomatchquery' },
    });
    expect(screen.getByText(/No matching official records found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset all filters/i }));
    expect(screen.getByText(/MoRTH Road Safety Audit Guidelines/i)).toBeTruthy();
  });

  it('separates official records, community observations, and private notes and enforces review gate + PII guard', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => makeReviewsPayload('approved'),
      })),
    );

    render(
      <MemoryRouter>
        <Explorer referenceDate="2026-12-25" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Live source review status loaded/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Jurisdiction/i), { target: { value: 'MH' } });
    expect(screen.getByText(/Enquiry & corrective-work follow-up planner/i)).toBeTruthy();
    expect(screen.getByText(/Status history · Official public records/i)).toBeTruthy();
    expect(screen.getByText(/Community observations · Unverified/i)).toBeTruthy();
    expect(screen.getByText(/Private user note · Local only/i)).toBeTruthy();

    // Reject sensitive OTP/phone in private note
    fireEvent.change(screen.getByLabelText(/Personal preparation reminder/i), {
      target: { value: 'My OTP is 123456' },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/personal identifiers|OTPs/i);

    const downloadBtn = screen.getByRole('button', { name: /Download summary/i });
    expect(downloadBtn.disabled).toBe(true);

    // Clear sensitive value -> valid again, still gated until review checkbox
    fireEvent.change(screen.getByLabelText(/Personal preparation reminder/i), {
      target: { value: 'Check district committee minutes next week' },
    });
    expect(downloadBtn.disabled).toBe(true);

    // Add an unverified community observation
    fireEvent.change(screen.getByLabelText(/Neutral note/i), {
      target: { value: 'Junction sign missing after repair' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add timeline entry/i }));
    expect(screen.getByText(/Junction sign missing after repair/i)).toBeTruthy();

    // Review confirmation enables exports
    fireEvent.click(screen.getByLabelText(/I reviewed this checklist/i));
    expect(downloadBtn.disabled).toBe(false);
    expect(screen.getByRole('button', { name: /Export checklist/i }).disabled).toBe(false);
    expect(screen.getByRole('button', { name: /Print checklist/i }).disabled).toBe(false);

    // Private note excluded by default in export preview
    const preview = screen.getByLabelText(/Checklist export preview/i);
    expect(preview.textContent).not.toContain('Check district committee minutes next week');
  });

  it('submits a source correction report using fixed categories only', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => makeReviewsPayload('approved'),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => makeReviewsPayload('approved'),
      });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <Explorer referenceDate="2026-12-25" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Live source review status loaded/i)).toBeTruthy();
    });

    const summaries = screen.getAllByText(/Report a source error/i);
    fireEvent.click(summaries[0]);
    const submitBtn = screen.getAllByRole('button', { name: /Request correction/i })[0];
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Correction report recorded/i)).toBeTruthy();
    });

    const postCall = fetchMock.mock.calls.find((c) => c[1]?.method === 'POST');
    expect(postCall[0]).toBe('/api/road-safety-audit-review');
    const payload = JSON.parse(postCall[1].body);
    expect(payload.action).toBe('report');
    expect(payload.reason).toBe('Broken link');
  });
});
