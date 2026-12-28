// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PensionFamilyTransitionWorkspace from './PensionFamilyTransitionWorkspace.jsx';
import { STALE_SOURCE_RECORD } from './fixtures.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

async function mount(props = {}) {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <PensionFamilyTransitionWorkspace skipLiveFetch {...props} />
      </MemoryRouter>
    );
  });
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  localStorage.clear();
  vi.restoreAllMocks();
});

function setInput(el, value) {
  const proto = el.tagName === 'TEXTAREA'
    ? window.HTMLTextAreaElement.prototype
    : el.tagName === 'SELECT'
      ? window.HTMLSelectElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

describe('PensionFamilyTransitionWorkspace UI, Accessibility & Journey (#5233)', () => {
  it('renders single h1, accessible labels on all controls, keyboard tabs, and search/empty/reset flow', async () => {
    await mount();

    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('does NOT determine legal heirship');

    for (const control of host.querySelectorAll('input, select, textarea')) {
      expect(control.labels.length, `Missing label for ${control.name || control.type}`).toBeGreaterThan(0);
    }

    // Keyboard navigation across tabs
    const finderTab = host.querySelector('#pft-tab-finder');
    act(() => {
      finderTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#pft-panel-workflows')).toBeTruthy();

    // Switch back to Finder and test empty state + reset
    act(() => {
      host.querySelector('#pft-tab-finder').click();
    });
    const searchInput = host.querySelector('input[type="search"]');
    act(() => setInput(searchInput, 'xyznonexistentterm999'));
    expect(host.textContent).toContain('No pension transition pathways match');

    const clearBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Clear search & filters')
    );
    act(() => clearBtn.click());
    expect(host.textContent).toContain('Central Civil Pensioner Death Notification');
  });

  it('handles loading, network error + retry, and stale-source disclosures', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ records: [STALE_SOURCE_RECORD] }),
      });

    await mount({ skipLiveFetch: false });
    expect(host.querySelector('[role="alert"]').textContent).toContain('Network down');

    const retryBtn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes('Retry'));
    await act(async () => retryBtn.click());

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain('Stale Source');
  });

  it('separates family benefit vs account closure steps and blocks sensitive notes & unreviewed exports', async () => {
    await mount({ initialTab: 'workflows' });
    expect(host.textContent).toContain('1. Death Notification & Pension Stoppage');
    expect(host.textContent).toContain('2. Family Pension / Survivor Benefit Claim');
    expect(host.textContent).toContain('3. Bank Account Closure / Joint Conversion');
    expect(host.textContent).toContain('4. Lifetime Arrears & Payment Follow-Up');

    const heirshipInput = host.querySelector('input[placeholder*="legal heir"]');
    act(() => setInput(heirshipInput, 'Who is the legal heir eligible?'));
    expect(host.textContent).toContain('NALSA');

    // Tab 3: private note PII rejection + reminder
    act(() => host.querySelector('#pft-tab-readiness').click());
    const noteArea = host.querySelector('textarea');
    act(() => setInput(noteArea, 'Aadhaar 1234 5678 9012'));
    expect(host.querySelector('#pft-note-error').textContent).toContain('Blocked for privacy');

    // Tab 5: export button gated by review checkbox
    act(() => host.querySelector('#pft-tab-handoff').click());
    const downloadBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Download Redacted Summary')
    );
    expect(downloadBtn.disabled).toBe(true);
    const reviewCheckbox = [...host.querySelectorAll('input[type="checkbox"]')].at(-1);
    act(() => reviewCheckbox.click());
    expect(downloadBtn.disabled).toBe(false);
  });
});
