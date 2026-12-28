// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ServiceDeliveryGuaranteeGuide from './ServiceDeliveryGuaranteeGuide.jsx';
import { clearGuideState, loadGuideState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

async function renderGuide(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <ServiceDeliveryGuaranteeGuide {...props} />
      </MemoryRouter>,
    );
  });
}

function setSelectValue(select, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
  setter.call(select, value);
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function setInputValue(input, value) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('ServiceDeliveryGuaranteeGuide UI (#6949)', () => {
  beforeEach(() => {
    clearGuideState();
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
  });

  it('renders scope boundary, jurisdiction controls, and point-of-use provenance', async () => {
    await renderGuide();
    expect(host.querySelectorAll('h1').length).toBe(1);
    expect(host.textContent).toContain('information and navigation aid only');
    expect(host.textContent).toContain('Maharashtra State Commission for Right to Public Services');
    expect(host.textContent).toContain('[VERIFIED]');

    const stateSelect = host.querySelector('#sdg-state-select');
    await act(async () => {
      setSelectValue(stateSelect, 'delhi');
    });
    expect(host.textContent).toContain('[OUTDATED]');
    expect(host.textContent).toContain('2026-04-02');
  });

  it('supports keyboard navigation across tabs and toggles language to Hindi', async () => {
    await renderGuide();
    const firstTab = host.querySelector('#sdg-tab-guide');
    await act(async () => {
      firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(host.querySelector('#sdg-tab-documents').getAttribute('aria-selected')).toBe('true');

    await act(async () => {
      host.querySelector('#sdg-tab-documents').dispatchEvent(
        new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
      );
    });
    expect(host.querySelector('#sdg-tab-glossary').getAttribute('aria-selected')).toBe('true');

    const langSelect = host.querySelector('#sdg-lang-select');
    await act(async () => {
      setSelectValue(langSelect, 'hi');
    });
    expect(host.querySelector('h1').textContent).toContain('सरकारी सेवा प्रदाय गारंटी');
  });

  it('renders loading, empty, error, and offline states cleanly', async () => {
    await renderGuide({ initialViewState: 'loading', initialOffline: true });
    expect(host.textContent).toContain('[OFFLINE]');
    expect(host.textContent).toContain('Loading service delivery guide');

    const viewSelect = host.querySelector('#sdg-view-state');
    await act(async () => setSelectValue(viewSelect, 'empty'));
    expect(host.textContent).toContain('No local rules selected');

    await act(async () => setSelectValue(viewSelect, 'error'));
    expect(host.textContent).toContain('GUIDE_STATE_ERR');
  });

  it('warns on sensitive notes and enforces opt-in consent before localStorage save', async () => {
    await renderGuide({ initialTab: 'documents' });
    const notes = host.querySelector('#sdg-notes');
    await act(async () => {
      setInputValue(notes, 'Call 9876543210 for status');
    });
    expect(host.textContent).toContain('Sensitive information detected');
    expect(loadGuideState()).toBeNull();

    const consent = host.querySelector('#sdg-consent-checkbox');
    await act(async () => {
      consent.click();
    });
    const stored = loadGuideState();
    expect(stored).not.toBeNull();
    expect(stored.data.notes).not.toContain('9876543210');

    await act(async () => {
      consent.click();
    });
    expect(loadGuideState()).toBeNull();
  });

  it('filters sources with empty reset and validates correction report drafts', async () => {
    await renderGuide({ initialTab: 'sources' });
    const search = host.querySelector('#sdg-source-query');
    await act(async () => {
      setInputValue(search, 'zzznomatch999');
    });
    expect(host.textContent).toContain('No matching sources');

    const resetBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Reset filters'),
    );
    await act(async () => resetBtn.click());
    expect(host.textContent).toContain('CPGRAMS');

    await act(async () => {
      host.querySelector('#sdg-tab-correction').click();
    });
    await act(async () => {
      setSelectValue(host.querySelector('#sdg-corr-type'), 'rule_version');
      setInputValue(host.querySelector('#sdg-corr-geo'), 'Assam');
      setInputValue(host.querySelector('#sdg-corr-url'), 'https://rtps.assam.gov.in/');
      setInputValue(
        host.querySelector('#sdg-corr-summary'),
        'Updated service schedule notification reference on Sewa Setu.',
      );
    });
    const submitBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Validate & Generate Local Draft'),
    );
    await act(async () => submitBtn.click());
    expect(host.textContent).toContain('local_unsent_draft');
  });
});
