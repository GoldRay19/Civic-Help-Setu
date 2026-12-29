// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Workspace from './Workspace.jsx';
import { illustrativeDemoBundle, sourceCatalog } from './catalog.js';
import route from '../../learn/routes/procurement-milestone-payment-explorer.js';
import * as AuthContextModule from '../../context/AuthContext';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockApi({ reviews = [], submissions = [] } = {}) {
  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).includes('procurement-milestone-sources')) {
      return { ok: true, json: async () => ({ reviews }) };
    }
    return { ok: true, json: async () => ({ submissions }) };
  });
}

describe('procurement milestone & payment certificate linkage explorer UI', () => {
  it('registers a unique learn route and starts with zero fabricated contract records', () => {
    expect(route).toHaveLength(1);
    expect(route[0].path).toBe('procurement-milestone-payment-explorer');
    expect(route[0].path.startsWith('/')).toBe(false);
    mockApi({
      reviews: sourceCatalog.map((r) => ({
        id: r.id,
        version: r.version,
        revision: 0,
        publication: 'listed',
        checked: r.source.checked,
        pending: [],
      })),
    });

    render(<Workspace />);
    expect(screen.getByRole('heading', { name: /Government procurement delivery milestones and payment certificates/i })).toBeTruthy();
    expect(screen.getByText(/No automatic approval, certification, payment processing, or legal determination/i)).toBeTruthy();
    expect(screen.getByText(/No live government contract award or payment records are bundled/i)).toBeTruthy();
  });

  it('loads the synthetic demo bundle, exposes inferred joins, missing stages, filters, and low-bandwidth mode', async () => {
    mockApi();
    const user = userEvent.setup();
    render(<Workspace />);

    await user.click(screen.getByRole('button', { name: /Load illustrative demonstration bundle/i }));
    expect(screen.getByText(/2 contract series · 10 document version\(s\)/i)).toBeTruthy();
    expect(screen.getAllByText(/Inferred join · unverified/i).length).toBeGreaterThan(0);
    await user.selectOptions(screen.getByLabelText('Inspect contract'), 'DEMO-MUNI-PUMP-2025-01');
    expect(screen.getAllByText(/Not publicly recorded/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: 'Procurement lifecycle records table' })).toBeTruthy();

    // Toggle low-bandwidth mode
    await user.click(screen.getByLabelText(/Low-bandwidth mode/i));
    expect(screen.getByText(/Low-bandwidth mode active/i)).toBeTruthy();

    // Filter by stale source health and reset
    await user.selectOptions(screen.getByLabelText(/Source health/i), 'stale');
    expect(screen.getByText(/1 contract series · 1 document version\(s\)/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/2 contract series · 10 document version\(s\)/i)).toBeTruthy();
  });

  it('quarantines conflicting duplicate imports locally without uploading to any endpoint', async () => {
    mockApi();
    const user = userEvent.setup();
    render(<Workspace />);

    const conflictingBundle = structuredClone(illustrativeDemoBundle);
    conflictingBundle.documents.push({
      ...structuredClone(conflictingBundle.documents[0]),
      amountInr: 4200000,
    });
    const file = new File([JSON.stringify(conflictingBundle)], 'bundle.json', { type: 'application/json' });
    await user.upload(screen.getByLabelText(/Import normalized lifecycle JSON/i), file);

    await waitFor(() => expect(screen.getByRole('heading', { name: /Conflicting or invalid records held for review/i })).toBeTruthy());
    expect(screen.getByText(/conflicting-duplicate/i)).toBeTruthy();
    expect(globalThis.fetch.mock.calls.every(([url]) => String(url).startsWith('/api/procurement-milestone-'))).toBe(true);
  });

  it('enforces public submission consent & separation and hides admin moderation queue from non-admins', async () => {
    const fetchMock = vi.fn(async (url, options = {}) => {
      if (options.method === 'POST') {
        return { ok: true, json: async () => ({ id: 'a'.repeat(64), status: 'pending_review', duplicate: false }) };
      }
      if (String(url).includes('procurement-milestone-sources')) {
        return { ok: true, json: async () => ({ reviews: [] }) };
      }
      return { ok: true, json: async () => ({ submissions: [] }) };
    });
    globalThis.fetch = fetchMock;

    const user = userEvent.setup();
    render(<Workspace />);

    expect(screen.queryByRole('heading', { name: /Editorial moderation queue/i })).toBeNull();
    expect(screen.getByText(/Editorial moderation controls require a server-verified administrator role/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Submission state / UT'), 'Maharashtra');
    await user.type(screen.getByLabelText('Submission district'), 'Pune');
    await user.type(screen.getByLabelText('Public contract or tender reference'), 'WO/DEMO/2025/104');
    await user.clear(screen.getByLabelText(/Official HTTPS source URL/i));
    await user.type(screen.getByLabelText(/Official HTTPS source URL/i), 'https://eprocure.gov.in/eprocure/app');
    fireEvent.change(screen.getByLabelText('Date checked'), { target: { value: '2026-12-28' } });
    await user.click(screen.getByLabelText(/I confirm this submission contains no personal data/i));
    await user.click(screen.getByRole('button', { name: /Submit discrepancy for review/i }));

    expect(await screen.findByText(/Queued for editorial review \(pending_review\)/i)).toBeTruthy();
    const postCall = fetchMock.mock.calls.find(([, opts]) => opts?.method === 'POST');
    expect(Object.keys(JSON.parse(postCall[1].body)).sort()).toEqual([
      'category',
      'consent',
      'contractReference',
      'district',
      'observedOn',
      'sourceUrl',
      'stage',
      'state',
    ]);
  });

  it('keeps official source links visible even if the source review API fails', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error('offline');
    });
    render(<Workspace />);
    await waitFor(() => expect(screen.getByText(/Source-review service unavailable/i)).toBeTruthy());
    expect(screen.getByRole('heading', { name: /Central Public Procurement Portal/i })).toBeTruthy();
  });

  it('validates reversed date ranges, exports provenance-preserving files, and exposes admin moderation when authorized', async () => {
    const fetchMock = vi.fn(async (url, options = {}) => {
      if (String(url).includes('view=queue')) {
        return {
          ok: true,
          json: async () => ({
            submissions: [
              {
                id: 'b'.repeat(64),
                state: 'Maharashtra',
                district: 'Pune',
                contractReference: 'WO/DEMO/2025/104',
                stage: 'payment',
                category: 'missing_payment_certificate',
                sourceUrl: 'https://eprocure.gov.in/eprocure/app',
                observedOn: '2026-12-28',
                status: 'pending_review',
              },
            ],
          }),
        };
      }
      if (options.method === 'PATCH') {
        return { ok: true, json: async () => ({ submission: { id: 'b'.repeat(64), status: 'approved' } }) };
      }
      if (String(url).includes('procurement-milestone-sources')) {
        return { ok: true, json: async () => ({ reviews: [] }) };
      }
      return { ok: true, json: async () => ({ submissions: [] }) };
    });
    globalThis.fetch = fetchMock;

    vi.spyOn(AuthContextModule, 'useOptionalAuth').mockReturnValue({
      user: { id: 'admin-1', role: 'admin', isClerk: true },
      getSessionToken: async () => 'signed-admin-token',
    });

    const blobs = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      blobs.push(blob);
      return 'blob:mock-export';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const user = userEvent.setup();
    render(<Workspace />);

    // Admin moderation queue & editorial controls appear only for verified Clerk admin
    expect(await screen.findByRole('heading', { name: /Editorial moderation queue/i })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Confirm source record/i }).length).toBe(sourceCatalog.length);
    await user.click(screen.getByRole('button', { name: /Approve public note/i }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, opts]) => opts?.method === 'PATCH')).toBe(true));

    // Reversed date range alert & public export trigger
    await user.click(screen.getByRole('button', { name: /Load illustrative demonstration bundle/i }));
    await user.click(screen.getByRole('button', { name: /Export public JSON/i }));
    await user.click(screen.getByRole('button', { name: /Export public CSV/i }));
    expect(blobs).toHaveLength(2);
    const jsonText = await blobs[0].text();
    expect(jsonText).toContain('sourceReferences');
    expect(jsonText).toContain('No automatic approval');
    const csvText = await blobs[1].text();
    expect(csvText).toContain('SourceURL');

    fireEvent.change(screen.getByLabelText('Event date from'), { target: { value: '2026-12-25' } });
    fireEvent.change(screen.getByLabelText('Event date to'), { target: { value: '2026-12-01' } });
    expect(screen.getByRole('alert').textContent).toContain('End date precedes start date');
  });
});
