// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import CrossStateEligibilityEngine from './CrossStateEligibilityEngine.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <MemoryRouter>
        <CrossStateEligibilityEngine {...props} />
      </MemoryRouter>
    );
  });
  return container;
}

function setValue(el, value) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (container) container.remove();
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe('CrossStateEligibilityEngine UI', () => {
  it('renders safeguards, cascading jurisdiction controls, and evaluates an eligible PMC flow', () => {
    mount();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.textContent).toContain('NOT affiliated with any government department');
    expect(container.textContent).toContain('Ready to evaluate');

    const stateSelect = container.querySelector('#csre-state');
    const districtSelect = container.querySelector('#csre-district');
    const munSelect = container.querySelector('#csre-municipality');
    expect(districtSelect.disabled).toBe(true);
    expect(munSelect.disabled).toBe(true);

    setValue(stateSelect, 'Maharashtra');
    expect(districtSelect.disabled).toBe(false);
    setValue(districtSelect, 'Pune');
    expect(munSelect.disabled).toBe(false);
    setValue(munSelect, 'Pune Municipal Corporation (PMC)');
    setValue(container.querySelector('#csre-category'), 'pwd_applicant');

    setValue(container.querySelector('#csre-q-age'), '30');
    setValue(container.querySelector('#csre-q-listedTraditionalTrade'), 'true');
    setValue(container.querySelector('#csre-q-selfEmployedUnorganised'), 'true');
    setValue(container.querySelector('#csre-q-priorSimilarLoanStatus'), 'none');
    setValue(container.querySelector('#csre-q-anotherFamilyMemberRegistered'), 'false');
    setValue(container.querySelector('#csre-q-governmentServiceInFamily'), 'false');

    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Appears to Meet Published Criteria (Advisory)');
    expect(container.textContent).toContain('https://pmc.gov.in/');
    expect(container.textContent).toContain('Conflicts Requiring Official Verification');
    expect(container.textContent).toContain('Official disability certificate');
    expect(document.activeElement.id).toBe('csre-outcome-heading');

    // Toggle a checklist item
    const firstCheckbox = container.querySelector('.csre-checklist input[type="checkbox"]');
    expect(firstCheckbox.checked).toBe(false);
    act(() => {
      firstCheckbox.click();
    });
    expect(firstCheckbox.checked).toBe(true);
  });

  it('shows inline validation errors, handles service switch and reset, and copies redacted summary', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    mount();
    setValue(container.querySelector('#csre-q-age'), '-5');
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector('#csre-q-age').getAttribute('aria-invalid')).toBe('true');
    expect(container.textContent).toContain('at least 0');

    // Copy summary
    const copyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Copy Redacted Summary')
    );
    await act(async () => {
      copyBtn.click();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Redacted summary copied');

    // Switch service clears previous evaluation
    setValue(container.querySelector('#csre-service'), 'free-legal-aid-eligibility');
    expect(container.textContent).toContain('Ready to evaluate');

    // Reset button resets state selector
    setValue(container.querySelector('#csre-state'), 'Karnataka');
    const resetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset Form')
    );
    act(() => {
      resetBtn.click();
    });
    expect(container.querySelector('#csre-state').value).toBe('');
  });

  it('renders loading, empty, and error states with retry recovery', () => {
    mount({ initialViewState: 'loading' });
    expect(container.textContent).toContain('Loading eligibility rules catalog');

    act(() => root.unmount());
    container.remove();

    mount({ initialViewState: 'empty' });
    expect(container.textContent).toContain('No civic service rule sets available');

    act(() => root.unmount());
    container.remove();

    mount({ initialViewState: 'error' });
    expect(container.textContent).toContain('Unable to load or evaluate rules view');
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry')
    );
    act(() => {
      retryBtn.click();
    });
    expect(container.querySelector('form')).not.toBeNull();
  });
});
