// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import RtiFeeExemptionFirstAppeal from './RtiFeeExemptionFirstAppeal.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
});

async function renderApp(props = {}) {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <RtiFeeExemptionFirstAppeal {...props} />
      </MemoryRouter>,
    );
  });
}

describe('RtiFeeExemptionFirstAppeal UI', () => {
  it('renders independent disclaimer, single H1, tabs, and provenance strip', async () => {
    await renderApp();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('independent informational platform');
    expect(host.textContent).toContain('No live portal integration');
    expect(host.querySelectorAll('[role="tab"]').length).toBe(5);
    expect(host.textContent).toContain('Last verified:');
  });

  it('supports keyboard ArrowRight navigation across tabs', async () => {
    await renderApp();
    const firstTab = host.querySelector('#rti-tab-request');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const feesTab = host.querySelector('#rti-tab-fees');
    expect(feesTab.getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Application Fee & Exemption Estimator');
  });

  it('renders loading, empty, error, and offline states cleanly', async () => {
    await renderApp({ initialViewState: 'loading', initialOffline: true });
    expect(host.textContent).toContain('Loading RTI rules catalog');
    expect(host.textContent).toContain('Offline mode');

    act(() => root.unmount());
    root = createRoot(host);
    await renderApp({ initialViewState: 'empty' });
    expect(host.textContent).toContain('No RTI data loaded');

    act(() => root.unmount());
    root = createRoot(host);
    await renderApp({ initialViewState: 'error' });
    expect(host.textContent).toContain('Unable to display RTI workspace');
  });

  it('keeps localStorage untouched until explicit consent is enabled', async () => {
    await renderApp();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const consentBox = host.querySelector('#rti-storage-consent');
    await act(async () => {
      consentBox.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await act(async () => {
      consentBox.click();
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports admin source maintenance mode with validation feedback', async () => {
    await renderApp({ initialMode: 'admin' });
    expect(host.textContent).toContain('Administrator Source Maintenance');
    expect(host.textContent).toContain('local browser preview only');

    const submitBtn = host.querySelector('button[type="submit"]');
    await act(async () => {
      submitBtn.click();
    });
    expect(host.textContent).toContain('Cannot apply update');
    expect(host.textContent).toContain('at least 12 characters');
  });
});
