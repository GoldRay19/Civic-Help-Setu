// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import PdsRationPortabilityAssistant from './PdsRationPortabilityAssistant.jsx';
import { clearAssistantState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let host = null;

async function renderAssistant(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <PdsRationPortabilityAssistant {...props} />
      </MemoryRouter>
    );
  });
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    root = null;
  }
  if (host) {
    host.remove();
    host = null;
  }
  clearAssistantState();
});

describe('PdsRationPortabilityAssistant UI', () => {
  it('renders safeguard banner, single h1, and supports keyboard tab navigation', async () => {
    await renderAssistant();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('not a government portal');

    const tabs = host.querySelectorAll('[role="tab"]');
    expect(tabs.length).toBe(8);

    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(host.textContent).toContain('Entitlement Verification');
  });

  it('switches to inter-state ONORC route and shows biometric fallback when chosen', async () => {
    await renderAssistant();
    const issueSelect = host.querySelector('#pds-issue-select');
    const homeSelect = host.querySelector('#pds-home-state');
    const destSelect = host.querySelector('#pds-dest-state');

    await act(async () => {
      issueSelect.value = 'biometric_failure';
      issueSelect.dispatchEvent(new Event('change', { bubbles: true }));
      homeSelect.value = 'br';
      homeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      destSelect.value = 'mh';
      destSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(host.textContent).toContain('Inter-State Portability (ONORC) Active');
    expect(host.textContent).toContain('Biometric / e-PoS Failure Fallback Protocol');
  });

  it('enforces entitlement safeguard for unconfirmed cards and computes AAY baseline', async () => {
    await renderAssistant({ initialTab: 'entitlement' });
    expect(host.textContent).toContain('Not calculated (unverified / non-NFSA category)');

    const cardSelect = host.querySelector('#pds-ent-card');
    await act(async () => {
      cardSelect.value = 'aay';
      cardSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('35 kg/month');
    expect(host.textContent).toContain('Official Sources Behind This Baseline');
    expect(host.textContent).toContain('Last verified:');
  });

  it('gates draft export buttons behind review checkbox and redacts pasted Aadhaar/OTP', async () => {
    await renderAssistant({ initialTab: 'checklist' });
    const copyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Copy Draft')
    );
    expect(copyBtn.disabled).toBe(true);

    const notes = host.querySelector('#pds-draft-notes');
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    await act(async () => {
      setter.call(notes, 'Denied with OTP 554433 and Aadhaar 1234 5678 9012');
      notes.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain('Privacy Shield Redaction Active');
    expect(host.querySelector('#pds-draft-output').value).not.toContain('554433');

    const reviewCheckbox = Array.from(host.querySelectorAll('input[type="checkbox"]')).find((cb) =>
      cb.parentElement.textContent.includes('NOT submitted to any government authority')
    );
    await act(async () => {
      reviewCheckbox.click();
    });
    expect(copyBtn.disabled).toBe(false);
  });

  it('supports bilingual Hindi toggle and preserves English legal note', async () => {
    await renderAssistant();
    const langSelect = host.querySelector('.pds-header-controls select');
    await act(async () => {
      langSelect.value = 'hi';
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('पीडीएस राशन पोर्टेबिलिटी');
    expect(host.textContent).toContain('अंग्रेज़ी में रखी गई हैं');
  });

  it('renders loading, error with retry/fallback, and empty follow-up states', async () => {
    await renderAssistant({ initialViewState: 'loading' });
    expect(host.textContent).toContain('Loading PDS reference data');

    act(() => root.unmount());
    host.remove();

    await renderAssistant({ initialViewState: 'error' });
    expect(host.textContent).toContain('Could not refresh live portal metadata');
    const continueBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Continue with bundled offline data')
    );
    await act(async () => {
      continueBtn.click();
    });
    expect(host.querySelector('[role="tablist"]')).toBeTruthy();

    act(() => root.unmount());
    host.remove();

    await renderAssistant({ initialTab: 'followup' });
    expect(host.textContent).toContain('No local follow-up records yet');
  });

  it('shows transparent source directory filtering and empty reset state', async () => {
    await renderAssistant({ initialTab: 'sources' });
    expect(host.textContent).toContain('Conflicting / varies by state');
    expect(host.textContent).toContain('Out of scope');

    const searchInput = host.querySelector('#pds-src-search');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(searchInput, 'zzz-no-match-999');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain('No matching sources');

    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset filters')
    );
    await act(async () => {
      resetBtn.click();
    });
    expect(host.textContent).toContain('National Food Security Act, 2013');
  });
});
