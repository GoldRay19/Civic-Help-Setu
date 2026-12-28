// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import MunicipalSeptageDirectory from './MunicipalSeptageDirectory.jsx';
import { clearLocalDraft } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function setControlValue(el, value) {
  const proto =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
}

function findButton(nameRe) {
  return [...container.querySelectorAll('button')].find((btn) =>
    nameRe.test((btn.textContent || btn.getAttribute('aria-label') || '').trim())
  );
}

function findByLabel(labelRe) {
  const label = [...container.querySelectorAll('label')].find((el) =>
    labelRe.test((el.textContent || '').trim())
  );
  if (!label) return null;
  const forId = label.getAttribute('for');
  if (forId) return container.querySelector(`#${forId}`);
  return label.querySelector('input, select, textarea');
}

async function mount(props = {}) {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <MunicipalSeptageDirectory {...props} />
      </MemoryRouter>
    );
  });
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (container) container.remove();
  root = null;
  container = null;
  clearLocalDraft('escalation');
  window.localStorage.clear();
});

describe('MunicipalSeptageDirectory UI & Accessibility', () => {
  it('renders single h1, disclosures, safety warning, and sample status badges including stale and unavailable', async () => {
    await mount();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    const text = container.textContent;
    expect(text).toMatch(/does not submit complaints or certify facilities/i);
    expect(text).toMatch(/manual entry is prohibited/i);
    expect(text.match(/Illustrative Sample/gi)?.length || 0).toBeGreaterThanOrEqual(6);
    expect(text).toMatch(/! Stale — Recheck Required/i);
    expect(text).toMatch(/\? Status Unavailable/i);
    expect(text).toMatch(/⚠ Conflicting Listing/i);
    expect(text).toMatch(/⇄ Superseded Record/i);
  });

  it('filters facility entries, handles empty state, and supports loading/error recovery states', async () => {
    await mount();
    const search = findByLabel(/Search facility, ULB, or service area/i);
    await act(async () => setControlValue(search, 'no-such-plant-xyz'));
    expect(container.textContent).toMatch(/No matching facility entries/i);

    await act(async () => findButton(/Clear all filters/i).click());
    expect(container.querySelectorAll('.msd-facility-card')).toHaveLength(6);

    await act(async () => findButton(/Preview source error state/i).click());
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toMatch(/SOURCE_UNAVAILABLE/i);

    await act(async () => findButton(/Restore illustrative directory/i).click());
    expect(container.querySelectorAll('.msd-facility-card')).toHaveLength(6);

    await act(async () => findButton(/Preview loading state/i).click());
    expect(container.textContent).toMatch(/Loading facility directory/i);
  });

  it('supports keyboard arrow navigation between tabs and switches UI language to Hindi', async () => {
    await mount();
    const tabs = [...container.querySelectorAll('[role="tab"]')];
    tabs[0].focus();
    await act(async () => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(container.textContent).toMatch(/Identify the right authority/i);

    const localeSelect = findByLabel(/Language/i);
    await act(async () => setControlValue(localeSelect, 'hi'));
    expect(container.querySelector('h1').textContent).toContain('नगरपालिका सेप्टेज उपचार संयंत्र निर्देशिका');
  });

  it('evaluates disposal receipt checklist and flags red flags without claiming official verification', async () => {
    await mount({ initialTab: 'receipt' });
    expect(container.textContent).toMatch(/Incomplete Checklist/i);

    await act(async () => {
      findByLabel(/Receiving authority or ULB name matches your jurisdiction/i).click();
    });
    expect(container.textContent).toMatch(/Missing Required Disposal Proof/i);

    await act(async () => {
      findByLabel(/Blank or generic cash memo/i).click();
    });
    expect(container.textContent).toMatch(/Red Flag — Verify with ULB/i);
    expect(container.textContent).toMatch(/does not scan, upload, or cryptographically verify/i);
  });

  it('validates escalation draft form, warns on sensitive data, redacts on save, and clears local draft', async () => {
    await mount({ initialTab: 'report' });
    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toMatch(/Enter a general ward, district, or public landmark/i);
    expect(container.textContent).toMatch(/Describe the factual observation clearly/i);

    await act(async () => {
      setControlValue(findByLabel(/General ward, district, or public landmark/i), 'Ward 7 storm drain culvert');
      setControlValue(
        findByLabel(/Factual observation/i),
        'Observed tanker discharging sludge near drain; contact 9876543210.'
      );
    });
    expect(container.textContent).toMatch(/Remove phone numbers, email addresses/i);

    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toMatch(/Saved locally only/i);
    expect(container.textContent).toMatch(/Nothing was submitted to any authority/i);
    expect(findByLabel(/Factual observation/i).value).not.toContain('9876543210');

    await act(async () => findButton(/Clear draft/i).click());
    expect(container.textContent).toMatch(/Local draft cleared/i);
  });
});
