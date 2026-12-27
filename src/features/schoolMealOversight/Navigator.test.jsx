// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../context/LanguageContext';
import { NetworkProvider } from '../../context/NetworkContext';
import { buildJsonChecklistExport } from '../../services/schoolMealEvidenceService';
import routes from '../../learn/routes/school-meal-oversight';

const authMock = vi.hoisted(() => ({
  user: null,
  getSessionToken: null,
}));

vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: () => authMock,
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

beforeEach(() => {
  authMock.user = null;
  authMock.getSessionToken = null;
  localStorage.clear();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountPortal({ fetchImpl, props = {} } = {}) {
  vi.stubGlobal(
    'fetch',
    fetchImpl ||
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ liveReviewStatus: 'connected', items: [] }),
      }))
  );
  const { default: Navigator } = await routes[0].load();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <NetworkProvider>
          <LanguageProvider>
            <Navigator {...props} />
          </LanguageProvider>
        </NetworkProvider>
      </MemoryRouter>
    );
  });
  return host;
}

function setField(el, value) {
  act(() => {
    const proto = Object.getPrototypeOf(el);
    const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
    if (descriptor?.set) descriptor.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('School Midday Meal Oversight Portal UI, accessibility & workflow integration (#4289)', () => {
  it('meets semantic heading, paired label, and keyboard tablist accessibility requirements', async () => {
    await mountPortal({ props: { skipLiveFetch: true } });

    const h1s = host.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toContain('School Midday Meal');

    for (const control of host.querySelectorAll('input, select, textarea')) {
      expect(control.labels?.length || 0, control.id || control.name).toBeGreaterThan(0);
    }

    const tabs = [...host.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(4);
    tabs[0].focus();
    expect(document.activeElement).toBe(tabs[0]);

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[3]);
  });

  it('recovers gracefully from 503 server error and preserves bundled catalog + retry', async () => {
    const fetcher = vi.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({ error: 'Service unavailable' }),
    }));
    await mountPortal({ fetchImpl: fetcher });

    expect(host.textContent).toContain('Server error (503)');
    expect(fetcher).toHaveBeenCalledTimes(1);

    const sourcesTab = host.querySelector('#smm-tab-sources');
    act(() => sourcesTab.click());
    expect(host.querySelectorAll('.smm-source-card').length).toBeGreaterThan(15);
  });

  it('surfaces conflicting accounts, unavailable state fallback, context-preserving filter reset, and review-gated exports', async () => {
    await mountPortal({ props: { skipLiveFetch: true } });

    setField(host.querySelector('#smm-state'), 'Other / Unlisted State or UT');
    expect(host.textContent).toContain('No verified state-specific portal');

    setField(host.querySelector('#smm-state'), 'Uttar Pradesh');
    setField(host.querySelector('#smm-issue-type'), 'meal_not_served');
    setField(host.querySelector('#smm-obs-date'), '2026-12-20');
    setField(host.querySelector('#smm-cal-day'), 'scheduled_meal_day');
    setField(host.querySelector('#smm-observed-status'), 'notServed');
    setField(host.querySelector('#smm-school-account'), 'served');
    expect(host.textContent).toContain('Conflicting accounts');

    // Filter sources & reset without losing current form state
    act(() => host.querySelector('#smm-tab-sources').click());
    setField(host.querySelector('#smm-filter-query'), 'zzzznonexistent999');
    expect(host.textContent).toContain('No matching public sources');
    const resetBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Reset filters')
    );
    act(() => resetBtn.click());
    expect(host.querySelectorAll('.smm-source-card').length).toBeGreaterThan(15);
    expect(host.querySelector('#smm-state').value).toBe('Uttar Pradesh');

    // Summary tab gates export/copy until review confirmation
    act(() => host.querySelector('#smm-tab-summary').click());
    const copyBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Copy Summary')
    );
    expect(copyBtn.disabled).toBe(true);

    const textarea = host.querySelector('#smm-summary-textarea');
    const copyEvt = new Event('copy', { bubbles: true, cancelable: true });
    act(() => textarea.dispatchEvent(copyEvt));
    expect(copyEvt.defaultPrevented).toBe(true);

    act(() => host.querySelector('#smm-review-confirm').click());
    expect(copyBtn.disabled).toBe(false);

    // Restoring JSON checklist discards old references and resets review confirmation
    const jsonFile = {
      name: 'checklist.json',
      size: 600,
      text: async () =>
        buildJsonChecklistExport({
          caseForm: { state: 'Delhi', issueType: 'hygiene_or_water_utensils' },
          checkedIds: { 'chk-calendar-day': true },
          checklistItems: [{ id: 'chk-calendar-day', title: 'Cal', tier: 'institutional' }],
        }),
    };
    const importInput = host.querySelector('#smm-import-json');
    Object.defineProperty(importInput, 'files', { value: [jsonFile], configurable: true });
    await act(async () => {
      importInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.querySelector('#smm-state').value).toBe('Delhi');
    expect(copyBtn.disabled).toBe(true);
  });

  it('isolates saved drafts across users and submits zero-PII correction appeals', async () => {
    const fetcher = vi.fn(async (url) => {
      if (String(url).includes('/corrections')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            receiptCode: 'MDM-COR-1234-ABCD',
            message: 'Classification/routing appeal queued for maintainer review.',
          }),
        };
      }
      return { ok: true, json: async () => ({ liveReviewStatus: 'connected', items: [] }) };
    });

    authMock.user = { id: 'user-one', role: 'citizen' };
    await mountPortal({ fetchImpl: fetcher, props: { skipLiveFetch: true } });

    setField(host.querySelector('#smm-notes'), 'Checked Monday school notice board.');
    const saveBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Save draft locally')
    );
    act(() => saveBtn.click());

    // Switch to another user -> isolated blank draft
    act(() => root.unmount());
    authMock.user = { id: 'user-two', role: 'citizen' };
    const { default: Navigator } = await routes[0].load();
    await act(async () => {
      root = createRoot(host);
      root.render(
        <MemoryRouter>
          <NetworkProvider>
            <LanguageProvider>
              <Navigator skipLiveFetch />
            </LanguageProvider>
          </NetworkProvider>
        </MemoryRouter>
      );
    });
    expect(host.querySelector('#smm-notes').value).toBe('');

    // Submit non-identifying appeal
    act(() => host.querySelector('#smm-tab-sources').click());
    setField(host.querySelector('#smm-sub-kind'), 'classification_appeal');
    setField(
      host.querySelector('#smm-cor-note'),
      'Authority mapping needs clarification for aided school committees.'
    );
    const submitBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Submit Non-Identifying Review Request')
    );
    await act(async () => {
      submitBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('MDM-COR-1234-ABCD');
  });

  it('loads maintainer review queue and audit history only when signed in as verified admin', async () => {
    const fetcher = vi.fn(async (url) => {
      const target = String(url);
      if (target.includes('/reviews')) {
        return {
          ok: true,
          json: async () => ({
            records: [
              {
                id: 'MDM-HP-PORTAL-001',
                title: 'Himachal Pradesh — PM POSHAN Grievance Registration Portal',
                verificationStatus: 'partial',
                reviewMeta: { revision: 0 },
              },
            ],
            pendingCorrections: [],
          }),
        };
      }
      if (target.includes('/audit')) {
        return {
          ok: true,
          json: async () => ({
            entries: [
              {
                id: 'aud-1',
                recordId: 'MDM-HP-PORTAL-001',
                action: 'correct',
                previousStatus: 'partial',
                nextStatus: 'verified',
                reviewer: 'admin-clerk-1',
                at: '2026-12-26T10:00:00Z',
                reason: 'Confirmed official link',
                changes: [{ field: 'statusOverride', from: 'partial', to: 'verified' }],
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({ liveReviewStatus: 'connected', items: [] }) };
    });

    authMock.user = { id: 'admin-1', role: 'admin' };
    authMock.getSessionToken = async () => 'signed-admin-token';
    await mountPortal({ fetchImpl: fetcher, props: { skipLiveFetch: true, initialTab: 'sources' } });

    expect(host.textContent).toContain('Review, Correct, or Retire Source Records');
    expect(host.textContent).toContain('admin-clerk-1');
    expect(host.textContent).toContain('Confirmed official link');
  });
});
