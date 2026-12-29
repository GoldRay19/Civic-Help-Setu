// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import DisabilityAssistiveDeviceSchemeGuide from './DisabilityAssistiveDeviceSchemeGuide.jsx';
import { clearGuideState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let container;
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
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

async function renderGuide(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <DisabilityAssistiveDeviceSchemeGuide {...props} />
      </MemoryRouter>
    );
  });
}

beforeEach(() => {
  clearGuideState();
});

afterEach(() => {
  if (root) {
    act(() => {
      root.unmount();
    });
  }
  if (container) container.remove();
  root = null;
  container = null;
  clearGuideState();
});

describe('DisabilityAssistiveDeviceSchemeGuide interactive workflow (#7294)', () => {
  it('supports keyboard tab navigation and updates state routing', async () => {
    await renderGuide();
    const discoverTab = container.querySelector('#dadg-tab-discover');
    expect(discoverTab.getAttribute('aria-selected')).toBe('true');

    // Change state to Kerala
    const stateSelect = container.querySelector('#dadg-route-state');
    await act(async () => {
      setValue(stateSelect, 'KL');
    });
    expect(container.textContent).toContain('SUNEETHI');

    // ArrowRight moves to assessment tab
    await act(async () => {
      discoverTab.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(container.querySelector('#dadg-tab-assessment').getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toContain('Separate from Clinical Assessment');
  });

  it('validates invalid repeat-issue date and displays indicative pre-check outcome', async () => {
    await renderGuide({ initialTab: 'assessment' });
    const repeatSelect = container.querySelector('#dadg-assess-repeat');
    await act(async () => {
      setValue(repeatSelect, 'yes');
    });
    const submitBtn = container.querySelector('form button[type="submit"]');
    await act(async () => {
      submitBtn.click();
    });
    expect(container.textContent).toContain('Enter the approximate previous issue date');

    const dateInput = container.querySelector('#dadg-assess-lastdate');
    await act(async () => {
      setValue(dateInput, '2020-01-01');
      submitBtn.click();
    });
    expect(container.textContent).toContain('Indicative 100% ADIP subsidy bracket');
  });

  it('supports local follow-up save with Privacy Shield redaction and deletion', async () => {
    await renderGuide({ initialTab: 'repair' });
    expect(container.textContent).toContain('No local follow-up entries yet');

    await act(async () => {
      setValue(container.querySelector('#dadg-fu-label'), 'Wheelchair service visit');
      setValue(
        container.querySelector('#dadg-fu-note'),
        'Phone 9876543210 asked about brake repair'
      );
      container.querySelector('form button[type="submit"]').click();
    });

    expect(container.textContent).toContain('Privacy Shield Activated');
    expect(container.textContent).toContain('Wheelchair service visit');
    expect(container.textContent).toContain('[REDACTED_PHONE]');
    expect(container.textContent).not.toContain('9876543210');

    const removeBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Remove'
    );
    await act(async () => {
      removeBtn.click();
    });
    expect(container.textContent).toContain('No local follow-up entries yet');
  });

  it('renders admin maintenance audit table and validates patch draft submission', async () => {
    await renderGuide({ initialTab: 'maintenance' });
    expect(container.textContent).toContain('Administrator & Content Maintenance Console');
    expect(container.textContent).toContain('src-depwd-adip');

    await act(async () => {
      setValue(container.querySelector('#dadg-md-summary'), 'short');
      container.querySelector('form button[type="submit"]').click();
    });
    expect(container.textContent).toContain('at least 10 characters');

    await act(async () => {
      setValue(
        container.querySelector('#dadg-md-summary'),
        'Verified active circular extension notice on DEPwD portal.'
      );
      container.querySelector('form button[type="submit"]').click();
    });
    expect(container.textContent).toContain('Local maintenance draft created');
    expect(container.textContent).toContain('Source / Rule Maintenance Draft (#7294)');
  });

  it('switches language to Hindi and handles loading, error-retry, and offline states', async () => {
    await renderGuide({ simulateOffline: true, simulateLoadError: true });
    expect(container.textContent).toContain('Offline Mode:');
    expect(container.textContent).toContain('Could not load assistive device guide');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry Loading')
    );
    await act(async () => {
      retryBtn.click();
    });
    expect(container.querySelector('#dadg-tab-discover')).toBeTruthy();

    await act(async () => {
      setValue(container.querySelector('#dadg-lang-select'), 'hi');
    });
    expect(container.textContent).toContain('दिव्यांगजन सहायक उपकरण योजना मूल्यांकन एवं वितरण मार्गदर्शिका');
  });
});
