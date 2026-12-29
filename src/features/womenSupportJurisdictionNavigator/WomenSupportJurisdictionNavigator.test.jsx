// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import WomenSupportJurisdictionNavigator from './WomenSupportJurisdictionNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

function setValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  window.localStorage.clear();
});

async function renderApp() {
  await act(async () => {
    root.render(
      <MemoryRouter>
        <WomenSupportJurisdictionNavigator />
      </MemoryRouter>,
    );
  });
}

describe('WomenSupportJurisdictionNavigator UI', () => {
  it('renders single h1, non-decision banner, emergency helplines, and zero file/password inputs', async () => {
    await renderApp();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('[INFO ONLY]');
    expect(host.textContent).toContain('112');
    expect(host.textContent).toContain('181');
    expect(host.textContent).toContain('15100');
    expect(host.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(host.querySelectorAll('input[type="password"]').length).toBe(0);
  });

  it('shows outdated, conflicting, and incomplete badges across jurisdiction switches', async () => {
    await renderApp();
    const select = host.querySelector('#wsn-jurisdiction');

    await act(async () => setValue(select, 'delhi'));
    expect(host.textContent).toContain('[OUTDATED]');

    await act(async () => setValue(select, 'uttar_pradesh'));
    expect(host.textContent).toContain('[CONFLICT]');

    await act(async () => setValue(select, 'other_state_ut'));
    expect(host.textContent).toContain('[INCOMPLETE]');
  });

  it('supports keyboard tab navigation and switches language to Hindi', async () => {
    await renderApp();
    const langSelect = host.querySelector('#wsn-lang');
    await act(async () => setValue(langSelect, 'hi'));
    expect(host.querySelector('h1').textContent).toContain('महिला सहायता');

    const firstTab = host.querySelector('#wsn-tab-navigator');
    await act(async () => {
      firstTab.focus();
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#wsn-panel-confidentiality')).not.toBeNull();
    expect(host.textContent).toContain('Confidentiality Expectations');
  });

  it('blocks sensitive ambiguity input, enforces reviewer role guard, and transitions as reviewer', async () => {
    await renderApp();
    await act(async () => {
      host.querySelector('#wsn-tab-ambiguity').click();
    });

    const summary = host.querySelector('#wsn-amb-summary');
    await act(async () => setValue(summary, 'Phone 9876543210 password=secret'));
    await act(async () => {
      host.querySelector('#wsn-panel-ambiguity form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Summary rejected for privacy');
    expect(host.querySelector('[role="alert"]').textContent).not.toContain('9876543210');

    await act(async () => setValue(summary, 'Two district portals list different Protection Officer hours.'));
    await act(async () => {
      host.querySelector('#wsn-panel-ambiguity form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.textContent).toContain('Two district portals list different Protection Officer hours.');

    const moveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Needs Authority Confirmation'),
    );
    await act(async () => moveBtn.click());
    expect(host.textContent).toContain('cannot record reviewer triage updates');

    await act(async () => setValue(host.querySelector('#wsn-role'), 'reviewer_triage'));
    await act(async () => moveBtn.click());
    expect(host.textContent).toContain('official decision effect: none');
  });

  it('gates localStorage writes behind consent and purges via Quick Clear', async () => {
    await renderApp();
    const saveBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Locally'),
    );
    await act(async () => saveBtn.click());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const checkbox = host.querySelector('input[type="checkbox"]');
    await act(async () => checkbox.click());
    await act(async () => saveBtn.click());
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    const quickClear = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Quick Clear'),
    );
    await act(async () => quickClear.click());
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('shows unavailable demo fixture in Sources panel and generates redacted export preview', async () => {
    await renderApp();
    await act(async () => host.querySelector('#wsn-tab-sources').click());
    expect(host.textContent).toContain('[UNAVAILABLE]');
    expect(host.textContent).toContain('[DEMO]');

    await act(async () => host.querySelector('#wsn-tab-readiness').click());
    const txtBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Download Redacted .txt Guide'),
    );
    await act(async () => txtBtn.click());
    expect(host.querySelector('pre').textContent).toContain('Official Decision Effect: NONE');
  });
});
