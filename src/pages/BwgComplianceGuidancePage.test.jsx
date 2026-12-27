// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import BwgComplianceGuidancePage from './BwgComplianceGuidancePage.jsx';
import { setCurrentActor } from '../services/accessControl.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
}

let root;
let host;

function mountPage(props = {}) {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(
      <MemoryRouter>
        <BwgComplianceGuidancePage todayIso="2026-12-27" {...props} />
      </MemoryRouter>
    );
  });
}

function setFieldValue(el, value) {
  act(() => {
    const proto =
      el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : el.tagName === 'TEXTAREA'
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

function clickButton(label) {
  const btn = [...host.querySelectorAll('button')].find((b) => b.textContent.includes(label));
  expect(btn, `Expected button containing "${label}"`).toBeTruthy();
  act(() => {
    btn.click();
  });
  return btn;
}

describe('BwgComplianceGuidancePage (#6111)', () => {
  let storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    setCurrentActor(null);
  });

  afterEach(() => {
    if (root) act(() => root.unmount());
    if (host) host.remove();
    root = null;
    host = null;
    setCurrentActor(null);
  });

  it('renders independent disclaimer, privacy notice, glossary, jurisdiction separation, and flagged source states', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <BwgComplianceGuidancePage todayIso="2026-12-27" storage={storage} />
      </MemoryRouter>
    );

    expect(html).toContain('Independent Civic Information — Not an Official Authority');
    expect(html).toContain('Data Minimization');
    expect(html).toContain('Verified Official Source');
    expect(html).toContain('Stale — Re-verify Source');
    expect(html).toContain('Superseded Version');
    expect(html).toContain('Conflicting Rule — Review');
    expect(html).toContain('Unavailable Locally');
    expect(html).toContain('Incomplete Metadata');
    expect(html).toContain('Plain-Language Official Terminology Glossary');
    expect(html).toContain('https://mohua.gov.in/');
    expect(html).toContain('https://cpcb.nic.in/');
  });

  it('supports keyboard navigation across jurisdiction tabs and filters records cleanly', () => {
    mountPage({ storage });

    const allTab = host.querySelector('#bwg-tab-all');
    expect(allTab.getAttribute('aria-selected')).toBe('true');

    act(() => {
      allTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    const natTab = host.querySelector('#bwg-tab-national');
    expect(natTab.getAttribute('aria-selected')).toBe('true');
    const articles = [...host.querySelectorAll('#bwg-records-panel article')];
    expect(articles.length).toBeGreaterThan(0);
    expect(articles.every((a) => a.getAttribute('aria-label').startsWith('National'))).toBe(true);

    setFieldValue(host.querySelector('#bwg-search'), 'xyznonexistenttoken');
    expect(host.textContent).toContain('No matching compliance records');
  });

  it('updates journey progress, saves and recovers draft, and falls back to printable summary preview', () => {
    mountPage({ storage, onPrint: () => { throw new Error('print unavailable'); } });

    const progressBar = host.querySelector('[role="progressbar"]');
    expect(progressBar.getAttribute('aria-valuenow')).toBe('0');

    const firstCheckbox = host.querySelector('.bwg-step input[type="checkbox"]');
    act(() => {
      firstCheckbox.click();
    });
    expect(Number(progressBar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    clickButton('Save Local Draft');
    expect(host.textContent).toContain('Saved draft locally');

    clickButton('Print / Preview Summary');
    const preview = host.querySelector('#bwg-printable-summary');
    expect(preview).toBeTruthy();
    expect(preview.value).toContain('VERIFIED OFFICIAL SOURCES');

    clickButton('Clear Saved Data');
    expect(Number(progressBar.getAttribute('aria-valuenow'))).toBe(0);
  });

  it('logs user-entered notice notes clearly as non-official, appends chronology, rejects duplicates and PII', () => {
    mountPage({ storage });

    setFieldValue(host.querySelector('#bwg-notice-ref'), 'SWM-W12-001');
    setFieldValue(host.querySelector('#bwg-issuing-office'), 'Ward Sanitation Office');
    setFieldValue(host.querySelector('#bwg-summary-note'), 'Requests dry-waste handover proof.');
    clickButton('Add User-Entered Notice Note');

    expect(host.textContent).toContain('SWM-W12-001');
    expect(host.textContent).toContain('User-entered note — not official case status');

    // Duplicate ref rejected
    setFieldValue(host.querySelector('#bwg-notice-ref'), 'SWM-W12-001');
    setFieldValue(host.querySelector('#bwg-issuing-office'), 'Ward Sanitation Office');
    setFieldValue(host.querySelector('#bwg-summary-note'), 'Duplicate note.');
    clickButton('Add User-Entered Notice Note');
    expect(host.querySelector('[role="alert"]').textContent).toContain('Duplicate');

    // PII rejected
    setFieldValue(host.querySelector('#bwg-notice-ref'), 'SWM-W12-002');
    setFieldValue(host.querySelector('#bwg-issuing-office'), 'Ward Office');
    setFieldValue(host.querySelector('#bwg-summary-note'), 'Share OTP to 9876543210');
    clickButton('Add User-Entered Notice Note');
    expect(host.querySelector('[role="alert"]').textContent).toContain('Personal data');

    // Append chronology update
    const chronoInput = host.querySelector('input[id^="chronology-"]');
    setFieldValue(chronoInput, 'Prepared redacted composting log.');
    clickButton('Add Chronology Entry');
    expect(host.textContent).toContain('Prepared redacted composting log.');
  });

  it('renders offline, loading, and error/retry states cleanly', async () => {
    mountPage({ storage, isOnline: false });
    expect(host.textContent).toContain('Offline Mode');

    act(() => root.unmount());
    host.remove();

    const failingFetcher = vi.fn().mockRejectedValueOnce(new Error('boom'));
    mountPage({ storage, initialLoading: true, fetcher: failingFetcher });
    expect(host.textContent).toContain('Loading published rule records');

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.textContent).toContain('Could not load rule records');
  });

  it('gates public record review controls behind reviewer permission', () => {
    mountPage({ storage, actor: { id: 'citizen-1', role: 'citizen' } });
    expect(host.textContent).toContain('Read-only view.');

    act(() => root.unmount());
    host.remove();

    mountPage({ storage, actor: { id: 'admin-1', role: 'admin' } });
    expect(host.textContent).toContain('Reviewer session active.');
    setFieldValue(host.querySelector('#rev-note'), 'Re-verified against official portal.');
    clickButton('Save Review Decision');
    expect(host.textContent).toContain('Reviewer decision logged');
  });

  it('ships responsive, focus-visible, forced-colors, and print CSS rules', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/pages/BwgComplianceGuidancePage.css'), 'utf8');
    expect(css).toContain('@media (max-width: 640px)');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('@media (forced-colors: active)');
    expect(css).toContain('@media print');
  });
});
