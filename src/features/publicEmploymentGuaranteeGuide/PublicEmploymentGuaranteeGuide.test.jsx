// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import PublicEmploymentGuaranteeGuide from './PublicEmploymentGuaranteeGuide.jsx';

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
        <PublicEmploymentGuaranteeGuide {...props} />
      </MemoryRouter>
    );
  });
  return container;
}

function setValue(el, value) {
  const proto =
    el.tagName === 'SELECT'
      ? HTMLSelectElement.prototype
      : el.tagName === 'TEXTAREA'
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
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
    root = null;
  }
  if (container) {
    container.remove();
    container = null;
  }
});

describe('PublicEmploymentGuaranteeGuide UI', () => {
  it('renders safeguards, statutory transition notice, and no file upload inputs', () => {
    const el = mount();
    expect(el.textContent).toContain('Civic Help Setu is an independent informational platform');
    expect(el.textContent).toContain('VB-G RAM G Act, 2025');
    expect(el.textContent).toContain('No Live Status Integration');
    expect(el.querySelector('input[type="file"]')).toBeNull();
  });

  it('supports keyboard ARIA tab navigation across citizen and admin views', () => {
    const el = mount();
    const tabs = [...el.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(5);

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');
    expect(el.textContent).toContain('Source Review Queue');

    act(() => {
      tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('loads fictional demo scenario and calculates indicative 0.05%/day wage delay compensation', () => {
    const el = mount({ referenceDate: '2026-12-29' });
    const demoSelect = el.querySelector('#peg-demo');
    setValue(demoSelect, 'demo-wage-delay-kl');
    expect(el.textContent).toContain('2026-12-05');
    expect(el.textContent).toContain('INR 50.40');
  });

  it('shows offline banner and handles loading, empty, and error retry states', () => {
    const el = mount({ simulateOffline: true, initialUiState: 'error' });
    expect(el.textContent).toContain('Offline mode');
    expect(el.textContent).toContain('Unable to display guide data right now');

    const retryBtn = [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Retry loading guide')
    );
    act(() => retryBtn.click());
    expect(el.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it('validates admin maintenance source-update drafts and rejects non-official URLs', () => {
    const el = mount({ initialTab: 'maintenance' });
    setValue(el.querySelector('#peg-draft-url'), 'https://fake-portal.example.com/');
    setValue(el.querySelector('#peg-draft-desc'), 'short');

    const form = el.querySelector('form');
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(el.textContent).toContain('allowlisted official .gov.in or .nic.in');
    expect(el.textContent).toContain('at least 20 characters');

    setValue(el.querySelector('#peg-draft-url'), 'https://nrega.dord.gov.in/');
    setValue(
      el.querySelector('#peg-draft-desc'),
      'Verified official portal circular link for updated Ombudsperson SLA guidance.'
    );
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(el.textContent).toContain('Staged JSON draft');
  });

  it('warns on sensitive data in local notes and clears local data cleanly', () => {
    const el = mount({ initialTab: 'checklist' });
    setValue(el.querySelector('#peg-notes'), 'My phone is 9876543210 and PAN ABCDE1234F');
    expect(el.textContent).toContain('Sensitive detail detected');

    const clearBtn = [...el.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Clear local data')
    );
    act(() => clearBtn.click());
    expect(el.textContent).toContain('All local notes, checklists, and staged review flags were cleared.');
  });
});
