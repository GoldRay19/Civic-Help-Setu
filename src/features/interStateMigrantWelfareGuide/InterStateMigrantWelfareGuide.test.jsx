// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import InterStateMigrantWelfareGuide from './InterStateMigrantWelfareGuide.jsx';
import { clearGuideState } from './storage.js';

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
        <InterStateMigrantWelfareGuide {...props} />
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
  clearGuideState();
});

describe('InterStateMigrantWelfareGuide UI', () => {
  it('renders non-government disclaimer, origin/destination controls, and supports language switching', () => {
    const el = mount();
    expect(el.textContent).toContain('NOT affiliated with any government department');
    expect(el.querySelector('#ismw-origin-state')).not.toBeNull();
    expect(el.querySelector('#ismw-destination-state')).not.toBeNull();

    const langSelect = el.querySelector('#ismw-lang-select');
    act(() => {
      langSelect.value = 'hi';
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(el.textContent).toContain('अंतर-राज्यीय प्रवासी श्रमिक कल्याण एवं पंजीकरण गाइड');

    act(() => {
      langSelect.value = 'mr';
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(el.textContent).toContain('आंतर-राज्यीय स्थलांतरित कामगार कल्याण व नोंदणी मार्गदर्शक');
  });

  it('supports keyboard tab navigation across workflow sections', () => {
    const el = mount();
    const firstTab = el.querySelector('#ismw-tab-journey');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(el.querySelector('#ismw-tab-registration').getAttribute('aria-selected')).toBe('true');

    act(() => {
      el.querySelector('#ismw-tab-registration').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(el.querySelector('#ismw-tab-sources').getAttribute('aria-selected')).toBe('true');
  });

  it('shows transparent stale, conflicting, expired, and unavailable badges in Sources tab and empty state on unmatched search', () => {
    const el = mount({ initialTab: 'sources' });
    expect(el.textContent).toContain('Stale');
    expect(el.textContent).toContain('Conflicting Guidance');
    expect(el.textContent).toContain('Expired');
    expect(el.textContent).toContain('Unavailable');

    const search = el.querySelector('#ismw-src-search');
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(search, 'zzz-no-source-exists');
      search.dispatchEvent(new Event('input', { bubbles: true }));
      search.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(el.textContent).toContain('No matching official sources');
  });

  it('renders loading, empty, and error states via AsyncStateContainer', () => {
    const loadingEl = mount({ initialViewState: 'loading' });
    expect(loadingEl.textContent).toContain('Loading migrant welfare guide');
    act(() => root.unmount());
    loadingEl.remove();

    const errorEl = mount({ initialViewState: 'error' });
    expect(errorEl.textContent).toContain('Unable to display guide');
    const retryBtn = errorEl.querySelector('button.chs-state-panel__btn');
    act(() => {
      retryBtn.click();
    });
    expect(errorEl.querySelector('#ismw-tab-journey')).not.toBeNull();
  });

  it('triggers urgent emergency helpline callout when immediate danger is checked', () => {
    const el = mount();
    const checkboxes = Array.from(el.querySelectorAll('fieldset input[type="checkbox"]'));
    const dangerBox = checkboxes.find((cb) =>
      cb.parentElement?.textContent?.includes('Immediate danger'),
    );
    expect(dangerBox).toBeDefined();
    act(() => {
      dangerBox.click();
    });
    expect(el.textContent).toContain('Call 112');
    expect(el.textContent).toContain('Call 1098');
  });
});
