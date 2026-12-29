// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import CivicContentOwnershipWorkflow from './CivicContentOwnershipWorkflow.jsx';
import { clearWorkflowState, resetMemoryFallbackForTests } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

beforeEach(() => {
  resetMemoryFallbackForTests();
  clearWorkflowState();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  clearWorkflowState();
});

async function renderApp(props = {}) {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <CivicContentOwnershipWorkflow {...props} />
      </MemoryRouter>,
    );
  });
}

describe('CivicContentOwnershipWorkflow interactive UI (#7509)', () => {
  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, End, Home)', async () => {
    await renderApp();
    const queueTab = host.querySelector('#ccow-tab-queue');
    expect(queueTab.getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      queueTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#ccow-tab-workbench').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      host
        .querySelector('#ccow-tab-workbench')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(host.querySelector('#ccow-tab-intake').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      host
        .querySelector('#ccow-tab-intake')
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(host.querySelector('#ccow-tab-queue').getAttribute('aria-selected')).toBe('true');
  });

  it('switches language to Hindi and toggles compact print mode', async () => {
    await renderApp();
    const select = host.querySelector('header select');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(select, 'hi');
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.querySelector('h1').textContent).toContain('नागरिक सेवा सामग्री स्वामित्व');

    const printBtn = [...host.querySelectorAll('header button')].find((btn) =>
      btn.textContent.includes('प्रिंट'),
    );
    expect(printBtn).toBeTruthy();
    await act(async () => {
      printBtn.click();
    });
    expect(printBtn.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('main').className).toContain('ccow-shell--compact');
  });

  it('filters records in the workflow queue and opens workbench details', async () => {
    await renderApp();
    const search = host.querySelector('#ccow-search');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(search, 'NFSA');
      search.dispatchEvent(new Event('input', { bubbles: true }));
      search.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const grid = host.querySelector('.ccow-card-grid');
    expect(grid.textContent).toContain('CEN-NFS-307');
    expect(grid.textContent).not.toContain('MUN-CRS-512');

    const openBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Open in Review Workbench'),
    );
    await act(async () => {
      openBtn.click();
    });
    expect(host.querySelector('#ccow-tab-workbench').getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Multi-Review Gate Sign-Offs');
    expect(host.textContent).toContain('Ambiguity & Conflict Handling');
  });

  it('recovers from simulated error state when retry is clicked', async () => {
    await renderApp({ simulateLoadError: true });
    expect(host.textContent).toContain('Could not load content ownership workflow');
    const retryBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Retry'),
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(host.querySelector('#ccow-tab-queue')).toBeTruthy();
  });

  it('displays redacted preview outputs in Versions & Audit tab', async () => {
    await renderApp({ initialTab: 'history' });
    expect(host.textContent).toContain('Version History & Diff');
    const jsonBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Preview Redacted JSON'),
    );
    await act(async () => {
      jsonBtn.click();
    });
    expect(host.querySelector('pre').textContent).toContain('"transmitted": false');

    const csvBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Preview Safe CSV Audit Log'),
    );
    await act(async () => {
      csvBtn.click();
    });
    expect(host.querySelector('pre').textContent).toContain('"ServiceCode"');
  });

  it('displays validation errors for empty or unsafe draft submissions', async () => {
    await renderApp({ initialTab: 'intake' });
    const submitBtn = [...host.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Save Local Draft'),
    );
    await act(async () => {
      submitBtn.click();
    });
    expect(host.textContent).toContain('URL is required.');
    expect(host.textContent).toContain('Title must be at least 5 characters.');
  });
});
