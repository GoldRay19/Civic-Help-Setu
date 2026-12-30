// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyMigrantSupportNavigator from './EmergencyMigrantSupportNavigator.jsx';
import { clearNavigatorState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root = null;
let container = null;

function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <EmergencyMigrantSupportNavigator {...props} />
      </MemoryRouter>,
    );
  });
  return container;
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
  clearNavigatorState();
});

describe('EmergencyMigrantSupportNavigator UI', () => {
  it('renders safety notice, zero file uploads, and switches languages (en -> hi -> bn -> mr)', () => {
    const el = mount();
    expect(el.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(el.textContent).toContain('NOT a government department');
    expect(el.textContent).toContain('zero identity documents');

    const langSelect = el.querySelector('#emwn-lang-select');
    const setLang = (code) => {
      act(() => {
        langSelect.value = code;
        langSelect.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    setLang('hi');
    expect(el.textContent).toContain('आपातकालीन प्रवासी श्रमिक आश्रय');
    setLang('bn');
    expect(el.textContent).toContain('জরুরি পরিযায়ী শ্রমিক আশ্রয়');
    setLang('mr');
    expect(el.textContent).toContain('आपत्कालीन स्थलांतरित कामगार निवारा');
  });

  it('supports keyboard roving navigation across tabs', () => {
    const el = mount();
    const firstTab = el.querySelector('#emwn-tab-jurisdiction');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(el.querySelector('#emwn-tab-confirmed').getAttribute('aria-selected')).toBe('true');

    act(() => {
      el.querySelector('#emwn-tab-confirmed').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(el.querySelector('#emwn-tab-wagesTravel').getAttribute('aria-selected')).toBe('true');
  });

  it('strictly separates confirmed official services from unverified submissions and runs private rumour check', () => {
    const elConfirmed = mount({ initialTab: 'confirmed' });
    expect(elConfirmed.textContent).toContain('[CONFIRMED OFFICIAL]');
    expect(elConfirmed.textContent).not.toContain('[UNVERIFIED SUBMISSION]');
    expect(elConfirmed.textContent).not.toContain('[DISPUTED / RUMOUR ALERT]');
    act(() => root.unmount());
    elConfirmed.remove();

    const elUnverified = mount({ initialTab: 'unverified' });
    expect(elUnverified.textContent).toContain('[UNVERIFIED SUBMISSION]');
    expect(elUnverified.textContent).toContain('[DISPUTED / RUMOUR ALERT]');
    expect(elUnverified.textContent).toContain('[EXPIRED NOTICE]');
    expect(elUnverified.querySelectorAll('a[target="_blank"]').length).toBe(0);

    const textarea = elUnverified.querySelector('#emwn-screen-text');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      ).set;
      setter.call(textarea, 'Send Aadhaar 2345 6789 0123 and OTP 998877 for bus');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => {
      elUnverified.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(elUnverified.textContent).toContain('Private Check Result (NOT Published)');
    expect(elUnverified.textContent).not.toContain('2345 6789 0123');
    expect(elUnverified.textContent).not.toContain('998877');
  });

  it('shows 112 urgent callout when immediate danger is toggled and supports error retry state', () => {
    const el = mount();
    const dangerCb = Array.from(el.querySelectorAll('fieldset input[type="checkbox"]')).find((cb) =>
      cb.parentElement?.textContent?.includes('Immediate danger'),
    );
    expect(dangerCb).toBeDefined();
    act(() => {
      dangerCb.click();
    });
    expect(el.textContent).toContain('Call 112');
    act(() => root.unmount());
    el.remove();

    const errEl = mount({ initialViewState: 'error' });
    expect(errEl.textContent).toContain('Unable to display navigator');
    act(() => {
      errEl.querySelector('button.chs-state-panel__btn').click();
    });
    expect(errEl.querySelector('#emwn-tab-jurisdiction')).not.toBeNull();
  });

  it('renders segregated transport notices and document alternatives without file inputs', () => {
    const elDocs = mount({ initialTab: 'documents' });
    expect(elDocs.textContent).toContain('Alternatives when unavailable');
    expect(elDocs.textContent).toContain('Emergency humanitarian intake');
    expect(elDocs.querySelectorAll('input[type="file"]').length).toBe(0);
    act(() => root.unmount());
    elDocs.remove();

    const elTravel = mount({ initialTab: 'wagesTravel' });
    expect(elTravel.textContent).toContain('Confirmed Official Transport Sources');
    expect(elTravel.textContent).toContain('Unverified / Disputed Transport Rumours');
    expect(elTravel.textContent).toContain('Code on Wages, 2019');
  });
});
