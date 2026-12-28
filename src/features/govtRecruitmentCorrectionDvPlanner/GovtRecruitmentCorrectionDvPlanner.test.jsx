// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import GovtRecruitmentCorrectionDvPlanner from './GovtRecruitmentCorrectionDvPlanner.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

function renderPlanner(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <GovtRecruitmentCorrectionDvPlanner {...props} />
      </MemoryRouter>
    );
  });
  return host;
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) host.remove();
  window.localStorage.clear();
  root = null;
  host = null;
});

describe('GovtRecruitmentCorrectionDvPlanner UI & accessibility', () => {
  it('renders single h1, non-delivery disclaimer, and point-of-use official source metadata', () => {
    const el = renderPlanner();
    expect(el.querySelectorAll('h1')).toHaveLength(1);
    expect(el.textContent).toContain('Information & Navigation Aid Only');
    expect(el.textContent).toContain('Rule version:');
    expect(el.textContent).toContain('Last verified:');
    expect(el.querySelector('a[href="https://ssc.gov.in/"]')).not.toBeNull();
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    const el = renderPlanner();
    const tabs = Array.from(el.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(7);

    act(() => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('#panel-authority')).not.toBeNull();

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('#panel-correction')).not.toBeNull();

    act(() => {
      tabs[6].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('supports loading, error with retry, offline indicator, and empty source filter state', () => {
    const loadingEl = renderPlanner({ initialStatus: 'loading' });
    expect(loadingEl.textContent).toContain('Preparing guided planner');
    act(() => root.unmount());
    host.remove();

    const errorEl = renderPlanner({ initialStatus: 'error', initialError: 'Simulated failure' });
    expect(errorEl.textContent).toContain('Unable to display planner');
    const retryBtn = Array.from(errorEl.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => retryBtn.click());
    expect(errorEl.querySelector('#panel-triage')).not.toBeNull();
    act(() => root.unmount());
    host.remove();

    const offlineEl = renderPlanner({ forceOffline: true });
    expect(offlineEl.textContent).toContain('Offline — local planning works');
    const sourcesTab = offlineEl.querySelector('#tab-sources');
    act(() => sourcesTab.click());
    expect(offlineEl.textContent).toContain('[OUTDATED]');
    expect(offlineEl.textContent).toContain('[CONFLICT]');
    expect(offlineEl.textContent).toContain('[ILLUSTRATIVE DEMO]');

    // Trigger empty state by selecting aging + local_body tier (no matching record)
    const freshnessSelect = offlineEl.querySelector('#grdv-src-freshness');
    const tierSelect = offlineEl.querySelector('#grdv-src-tier');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(freshnessSelect, 'aging');
      freshnessSelect.dispatchEvent(new Event('change', { bubbles: true }));
      setter.call(tierSelect, 'local_body');
      tierSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(offlineEl.textContent).toContain('No matching source records');
  });

  it('toggles English/Hindi copy and respects consent-gated local persistence', () => {
    const el = renderPlanner();
    expect(window.localStorage.length).toBe(0);

    const langBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('हिंदी में देखें')
    );
    act(() => langBtn.click());
    expect(el.querySelector('h1').textContent).toContain('सरकारी भर्ती आवेदन सुधार');

    const consentCheckbox = el.querySelector('.grdv-consent-box input[type="checkbox"]');
    act(() => consentCheckbox.click());
    expect(window.localStorage.length).toBe(1);

    const clearBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent.includes('सहेजा डेटा हटाएँ')
    );
    act(() => clearBtn.click());
    expect(window.localStorage.length).toBe(0);
  });

  it('blocks personal data inside the Correction form without echoing raw values', () => {
    const el = renderPlanner();
    act(() => el.querySelector('#tab-correction').click());

    const scopeInput = el.querySelector('#grdv-corr-scope');
    const summaryInput = el.querySelector('#grdv-corr-summary');
    const submitBtn = el.querySelector('#panel-correction button[type="submit"]');

    const setValue = (input, val) => {
      const proto =
        input.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(input, val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    act(() => {
      setValue(scopeInput, 'UPSC portal');
      setValue(summaryInput, 'Update link; my secret phone is 9876543210 and ROLL-55443322.');
    });
    act(() => submitBtn.click());

    const alert = el.querySelector('#panel-correction [role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert.textContent).toContain('Blocked for Privacy Protection');
    expect(alert.textContent).not.toContain('9876543210');
    expect(alert.textContent).not.toContain('ROLL-55443322');
  });
});
