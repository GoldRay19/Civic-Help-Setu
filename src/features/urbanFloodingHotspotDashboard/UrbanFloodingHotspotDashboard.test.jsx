// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import UrbanFloodingHotspotDashboard from './UrbanFloodingHotspotDashboard.jsx';
import { OFFICIAL_SOURCES } from './catalog.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  if (root) {
    act(() => root.unmount());
  }
  if (host) {
    host.remove();
  }
  root = null;
  host = null;
});

function renderDashboard(props = {}, key = 'default') {
  act(() => {
    root.render(
      <MemoryRouter>
        <UrbanFloodingHotspotDashboard key={key} referenceDate="2026-12-30" {...props} />
      </MemoryRouter>,
    );
  });
}

function setControlValue(el, value) {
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

function clickButtonByText(text) {
  const btn = Array.from(host.querySelectorAll('button')).find((b) =>
    b.textContent.includes(text),
  );
  expect(btn, `Button containing "${text}" should exist`).toBeTruthy();
  act(() => {
    btn.click();
  });
  return btn;
}

describe('UrbanFloodingHotspotDashboard UI (#6895)', () => {
  it('renders single h1, non-implication notice, privacy warning, and guided routing', () => {
    renderDashboard();
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(host.textContent).toContain('Urban Flooding Hotspot Reporting');
    expect(host.textContent).toContain('not deliver, file, approve, or adjudicate');
    expect(host.textContent).toContain('Never enter passwords, OTPs, Aadhaar');
    expect(host.textContent).toContain('https://portal.mcgm.gov.in/');

    // Trigger emergency danger alert
    const yesRadio = host.querySelector('input[name="ufhd-danger"][value="yes"]');
    act(() => yesRadio.click());
    expect(host.textContent).toContain('NOT an emergency dispatch system');

    // Switch to Delhi overlap & highway corridor override
    setControlValue(host.querySelector('#ufhd-jurisdiction'), 'dl_delhi_mcd_overlap');
    expect(host.textContent).toContain('Conflicting');
    expect(host.textContent).toContain('MCD, PWD');

    setControlValue(host.querySelector('#ufhd-jurisdiction'), 'ka_bengaluru_bbmp');
    expect(host.textContent).toContain('Outdated');

    setControlValue(host.querySelector('#ufhd-corridor-type'), 'highway_railway');
    expect(host.textContent).toContain('https://nhai.gov.in/');
  });

  it('supports keyboard tab navigation across all 5 tabs', () => {
    renderDashboard();
    const tabs = Array.from(host.querySelectorAll('[role="tab"]'));
    expect(tabs).toHaveLength(5);

    act(() => {
      tabs[0].focus();
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    act(() => {
      tabs[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[4]);

    act(() => {
      tabs[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    act(() => {
      tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');
  });

  it('handles draft validation, PII redaction, private-note exclusion, and export gating', () => {
    renderDashboard({ scopeId: 'tester' });
    clickButtonByText('Local Draft & Export');

    // Submit empty draft -> validation errors
    clickButtonByText('Save local draft');
    expect(host.textContent).toContain('validation issue(s)');

    // Type valid draft with phone number & GPS & secret private note
    setControlValue(host.querySelector('#ufhd-draft-title'), 'Blocked drain near depot');
    setControlValue(host.querySelector('#ufhd-draft-ward'), 'Ward East Zone');
    setControlValue(
      host.querySelector('#ufhd-draft-landmark'),
      'Approach junction near 19.0760, 72.8777',
    );
    setControlValue(
      host.querySelector('#ufhd-draft-summary'),
      'Standing water persists near drain; resident call 9876543210 for update.',
    );
    setControlValue(
      host.querySelector('#ufhd-draft-private'),
      'PRIVATE_TICKET_DO_NOT_LEAK',
    );

    // Live sensitive-data banner appears before save
    expect(host.textContent).toContain('Sensitive details detected');

    clickButtonByText('Save local draft');
    expect(host.textContent).toContain('Saved Local Drafts (1)');

    // Export buttons disabled until acknowledged
    const copyBtn = Array.from(host.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Copy summary'),
    );
    expect(copyBtn.disabled).toBe(true);

    const previewText = host.querySelector('.ufhd-export-preview').textContent;
    expect(previewText).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(previewText).not.toContain('9876543210');
    expect(previewText).not.toContain('19.0760');
    expect(previewText).not.toContain('PRIVATE_TICKET_DO_NOT_LEAK');

    const ackCheckbox = host.querySelector('.ufhd-checkbox-label input[type="checkbox"]');
    act(() => ackCheckbox.click());
    expect(copyBtn.disabled).toBe(false);

    // Confirm Hotspot Dashboard public preview strips private note & PII
    clickButtonByText('Hotspot Dashboard');
    expect(host.textContent).toContain('Local Redacted Previews (1)');
    expect(host.textContent).not.toContain('PRIVATE_TICKET_DO_NOT_LEAK');
    expect(host.textContent).not.toContain('9876543210');

    // Empty filter state + Reset preserves saved draft
    setControlValue(host.querySelector('#ufhd-hs-search'), 'zzzz-no-match');
    expect(host.textContent).toContain('No hotspot records match');
    clickButtonByText('Reset filters');
    expect(host.textContent).toContain('HSP-SIM-001');
    expect(host.textContent).toContain('Local Redacted Previews (1)');
  });

  it('supports process stages, source flagging, and local correction queue without mutating official catalog', () => {
    const initialCount = OFFICIAL_SOURCES.length;
    renderDashboard({ scopeId: 'reviewer' });

    clickButtonByText('Process & Escalation');
    expect(host.textContent).toContain('Official Process Stages');
    expect(host.textContent).toContain('rtionline.gov.in ONLY for Central authorities');

    clickButtonByText('Sources & Corrections');
    expect(host.textContent).toContain('SRC-ULB-BBMP-16');
    setControlValue(host.querySelector('#ufhd-src-status'), 'unavailable');
    expect(host.textContent).toContain('SRC-DIST-FEED-12');

    clickButtonByText('Flag / report correction');
    setControlValue(
      host.querySelector('#ufhd-corr-summary'),
      'Feed remained unavailable during check; officer phone 9876543210 should be redacted.',
    );
    clickButtonByText('Queue local correction report');

    expect(host.textContent).toContain('Local Correction Queue (1)');
    expect(host.textContent).toContain('Queued locally (not sent)');
    expect(host.textContent).not.toContain('9876543210');
    expect(OFFICIAL_SOURCES).toHaveLength(initialCount);
  });

  it('renders loading, error with retry, and offline states properly', () => {
    renderDashboard({ initialLoadState: 'loading' }, 'loading');
    expect(host.querySelector('main').getAttribute('aria-busy')).toBe('true');
    expect(host.textContent).toContain('Loading reference catalog');

    renderDashboard({ initialLoadState: 'error' }, 'error');
    expect(host.textContent).toContain('Unable to load dashboard reference data');
    expect(host.textContent).toContain('Retry loading');

    renderDashboard({ initialOffline: true }, 'offline');
    expect(host.textContent).toContain('Offline mode active');
    clickButtonByText('Preview offline mode');
    expect(host.textContent).toContain('Exit offline preview');
  });

  it('persists checklist selections across remounts', () => {
    renderDashboard({ scopeId: 'persist-user' }, 'mount-1');
    const firstBox = host.querySelector('.ufhd-checklist-item input[type="checkbox"]');
    act(() => firstBox.click());
    expect(host.textContent).toContain('1 /');

    renderDashboard({ scopeId: 'persist-user' }, 'mount-2');
    const restoredBox = host.querySelector('.ufhd-checklist-item input[type="checkbox"]');
    expect(restoredBox.checked).toBe(true);
  });
});
