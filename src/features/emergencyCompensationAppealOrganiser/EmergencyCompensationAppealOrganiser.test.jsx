// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EmergencyCompensationAppealOrganiser from './EmergencyCompensationAppealOrganiser.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function setInputValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

describe('EmergencyCompensationAppealOrganiser UI (#8060)', () => {
  let host;
  let root;

  beforeEach(() => {
    window.localStorage.clear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  const renderComponent = async (props = {}) => {
    const mountKey = props.initialViewState || 'ready';
    await act(async () => {
      root.render(
        <MemoryRouter>
          <EmergencyCompensationAppealOrganiser key={mountKey} referenceDate="2026-12-30" {...props} />
        </MemoryRouter>,
      );
    });
  };

  it('keeps localStorage empty by default and only writes redacted drafts after opt-in', async () => {
    await renderComponent();
    expect(host.querySelector('h1').textContent).toContain(
      'Emergency Compensation Appeal',
    );
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const optIn = host.querySelector('#ecao-save-consent');
    await act(async () => {
      optIn.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    const clearBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Clear all local draft data'),
    );
    await act(async () => {
      clearBtn.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', async () => {
    await renderComponent();
    const tabs = Array.from(host.querySelectorAll('[role="tab"]'));
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    await act(async () => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[tabs.length - 1].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      );
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');
  });

  it('shows conflicting, stale, unavailable, and All-India fallback banners across state selections', async () => {
    await renderComponent();
    const stateSelect = host.querySelector('#ecao-state');

    await act(async () => {
      setInputValue(stateSelect, 'up');
    });
    expect(host.textContent).toContain('Conflicting official guidance');
    expect(host.textContent).toContain('rahat.up.gov.in');
    expect(host.textContent).toContain('rahat.up.nic.in');

    await act(async () => {
      setInputValue(stateSelect, 'dl');
    });
    expect(host.textContent).toContain('Stale source guidance detected');

    await act(async () => {
      setInputValue(stateSelect, 'as');
    });
    expect(host.textContent).toContain('Unavailable or unconfirmed source reference');

    await act(async () => {
      setInputValue(stateSelect, 'other');
    });
    expect(host.textContent).toContain('Showing All-India fallback guidance');
  });

  it('renders deadline errors on invalid dates and adds missing-reference checklist items', async () => {
    await renderComponent();
    const eventInput = host.querySelector('#ecao-date-event');
    await act(async () => {
      setInputValue(eventInput, '2026-02-30');
    });
    expect(host.textContent).toContain('not a valid calendar date');

    const missingToggle = host.querySelector('#ecao-missing-ref-toggle');
    await act(async () => {
      missingToggle.click();
    });

    const checklistTab = host.querySelector('#ecao-tab-checklist');
    await act(async () => {
      checklistTab.click();
    });
    expect(host.textContent).toContain('Missing-reference recovery items are included');
    expect(host.textContent).toContain('inward/diary number');
  });

  it('blocks raw sensitive reference IDs and tracks blank (missing) entries cleanly', async () => {
    await renderComponent();
    await act(async () => {
      host.querySelector('#ecao-tab-references').click();
    });

    const refInput = host.querySelector('#ecao-ref-hint');
    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Add tracking entry'),
    );

    await act(async () => {
      setInputValue(refInput, '9876543210');
    });
    await act(async () => {
      submitBtn.click();
    });
    expect(host.textContent).toContain('Unmasked sensitive identifier detected');

    await act(async () => {
      setInputValue(refInput, '');
    });
    await act(async () => {
      submitBtn.click();
    });
    expect(host.textContent).toContain('[MISSING REFERENCE]');
    expect(host.textContent).toContain('user_entered');
  });

  it('gates summary download behind explicit review confirmation and triggers Blob download', async () => {
    const createUrl = vi.fn(() => 'blob:mock');
    const revokeUrl = vi.fn();
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = revokeUrl;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      await renderComponent();
      await act(async () => {
        host.querySelector('#ecao-tab-summary').click();
      });

      const downloadBtn = Array.from(host.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Download redacted .txt summary'),
      );
      expect(downloadBtn.disabled).toBe(true);

      await act(async () => {
        host.querySelector('#ecao-export-confirm').click();
      });
      expect(downloadBtn.disabled).toBe(false);

      await act(async () => {
        downloadBtn.click();
      });
      expect(createUrl).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeUrl).toHaveBeenCalledTimes(1);
      expect(host.textContent).toContain('emergency-compensation-appeal-summary.txt');
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('handles loading, empty, error+retry, source filter reset, Hindi, and low-bandwidth mode', async () => {
    await renderComponent({ initialViewState: 'loading' });
    expect(host.textContent).toContain('Loading appeal guidance');

    await renderComponent({ initialViewState: 'empty' });
    expect(host.textContent).toContain('No case guidance selected');

    await renderComponent({ initialViewState: 'error' });
    expect(host.textContent).toContain('SOURCE_UNAVAILABLE');
    const retryBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Use bundled reference snapshot'),
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(host.querySelector('#ecao-controls-heading')).not.toBeNull();

    // Hindi toggle & low-bandwidth toggle
    const hindiBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('हिन्दी'),
    );
    await act(async () => {
      hindiBtn.click();
    });
    expect(host.querySelector('h1').textContent).toContain('आपातकालीन मुआवज़ा अपील');

    const lbBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('कम-बैंडविड्थ') || b.textContent.includes('Low-bandwidth'),
    );
    await act(async () => {
      lbBtn.click();
    });
    expect(host.querySelector('main').getAttribute('data-low-bandwidth')).toBe('true');

    // Sources tab empty filter + reset
    await act(async () => {
      host.querySelector('#ecao-tab-sources').click();
    });
    const search = host.querySelector('#ecao-src-search');
    await act(async () => {
      setInputValue(search, 'zzzz-no-match');
    });
    expect(host.textContent).toContain('No official sources match your filters');
    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset source filters'),
    );
    await act(async () => {
      resetBtn.click();
    });
    expect(host.textContent).toContain('https://ndmindia.mha.gov.in/');
  });
});
