// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/district-disaster-relief-status-hub';
import { STORAGE_KEY } from './storage';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

async function mountHub(props = {}) {
  const { default: Hub } = await routes[0].load();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Hub initialDate="2026-12-25" {...props} />
      </MemoryRouter>,
    );
  });
  return host;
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

function clickButton(container, label) {
  const btn = [...container.querySelectorAll('button')].find((b) =>
    b.textContent.trim().includes(label),
  );
  expect(btn, `Button "${label}" not found`).toBeTruthy();
  act(() => btn.click());
}

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('DistrictDisasterReliefStatusHub UI', () => {
  it('mounts from learn routes with offline-first status, no-calculation notice, and channel distinction', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    const container = await mountHub();

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(container.querySelector('a[href="/learn"]')).not.toBeNull();
    expect(container.textContent).toContain('Offline mode');
    expect(container.textContent).toContain('never calculates, estimates, or promises compensation');
    expect(container.textContent).toContain('Insurance Claims (Crop / Property / Fire)');
    expect(container.textContent).toContain('Effective date:');
    expect(container.textContent).toContain('Last verified:');
  });

  it('supports switching pathways, joint applicants, survey mismatch detection, and revised scheme order alert', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    const container = await mountHub();

    // Switch to crop damage & insurance channel
    setValue(container.querySelector('#drh-pathway'), 'crop_damage');
    setValue(container.querySelector('#drh-channel'), 'insurance');
    expect(container.textContent).toContain('IRDAI Bima Bharosa');
    expect(container.textContent).toContain('Insurance policy / enrolment summary');

    // Trigger superseded scheme order alert
    setValue(container.querySelector('#drh-channel'), 'ex_gratia');
    setValue(container.querySelector('#drh-order-ref'), 'UP-RAHAT-ORDER-2024-R1');
    expect(container.textContent).toContain('Draft cites superseded order');
    clickButton(container, 'Update draft to latest reference');
    expect(container.textContent).not.toContain('Draft cites superseded order');

    // Joint applicant mode
    setValue(container.querySelector('#drh-applicant-mode'), 'joint');
    setValue(container.querySelector('#drh-joint-shares'), 'mismatch');
    expect(container.textContent).toContain('Joint applicant resolution checks');
    expect(container.textContent).toContain('shares do not match');

    // Survey mismatch
    setValue(container.querySelector('#drh-survey-pathway'), 'flood');
    setValue(container.querySelector('#drh-reported-severity'), 'total');
    setValue(container.querySelector('#drh-survey-severity'), 'minor');
    expect(container.textContent).toContain('Survey / record mismatches detected');
    expect(container.textContent).toContain('Incident category differs from survey record');
  });

  it('blocks sensitive bank/OTP data, gates exports on review checkbox, and clears offline drafts cleanly', async () => {
    const container = await mountHub();
    const notes = container.querySelector('#drh-private-notes');
    setValue(notes, 'Bank account 123456789012 OTP 999888');
    expect(container.textContent).toContain('Privacy / validation check needed');

    const exportBtn = [...container.querySelectorAll('button')].find((b) =>
      b.textContent.includes('Download summary'),
    );
    const confirmBox = container.querySelector('section[aria-label="Private notes and offline export"] input[type="checkbox"]');
    expect(confirmBox.disabled).toBe(true);
    expect(exportBtn.disabled).toBe(true);

    // Clear sensitive data and verify confirmation gate works
    setValue(notes, 'Requested written copy of spot survey.');
    expect(confirmBox.disabled).toBe(false);
    act(() => confirmBox.click());
    expect(exportBtn.disabled).toBe(false);

    // Persisted offline to localStorage
    expect(localStorage.getItem(STORAGE_KEY)).toContain('Requested written copy of spot survey.');

    // Clear only hub drafts
    localStorage.setItem('keep-other', 'ok');
    clickButton(container, 'Clear all hub drafts');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem('keep-other')).toBe('ok');
  });

  it('logs written status updates, inspection requests, and correction notices while rejecting OTP entries', async () => {
    const container = await mountHub();

    setValue(container.querySelector('#drh-upd-summary'), 'Shared OTP 123456');
    clickButton(container, 'Add status update');
    expect(container.textContent).toContain('Cannot add entry');

    setValue(container.querySelector('#drh-upd-date'), '2026-12-10');
    setValue(container.querySelector('#drh-upd-ref'), 'LTR-2026-12');
    setValue(container.querySelector('#drh-upd-summary'), 'File forwarded for SDM review');
    clickButton(container, 'Add status update');
    expect(container.textContent).toContain('File forwarded for SDM review');

    setValue(container.querySelector('#drh-ins-office'), 'Tehsil Office');
    setValue(container.querySelector('#drh-ins-ref'), 'INS-88');
    clickButton(container, 'Add inspection request');
    expect(container.textContent).toContain('INS-88');

    setValue(container.querySelector('#drh-not-ref'), 'DEF-22');
    setValue(container.querySelector('#drh-not-summary'), 'Submit updated survey slip');
    clickButton(container, 'Add correction notice');
    expect(container.textContent).toContain('Submit updated survey slip');
  });

  it('never writes sensitive bank/OTP input into localStorage and distinguishes insurance grievance authority', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    const container = await mountHub();

    setValue(container.querySelector('#drh-district'), 'UP-PRAYAGRAJ');
    setValue(container.querySelector('#drh-pathway'), 'crop_damage');
    setValue(container.querySelector('#drh-channel'), 'insurance');
    expect(container.textContent).toContain('Ministry of Agriculture & Farmers Welfare (PMFBY)');
    expect(container.textContent).toContain('Offline now — external portal links require connectivity');

    setValue(container.querySelector('#drh-order-ref'), 'UP-RAHAT-ORDER-2026-R2');
    expect(container.textContent).toContain('belongs to a different compensation channel');

    setValue(container.querySelector('#drh-private-notes'), 'UPI PIN 4829 and IFSC SBIN0001234');
    expect(container.textContent).toContain('Offline save paused');
    expect(localStorage.getItem(STORAGE_KEY) || '').not.toContain('SBIN0001234');
  });

  it('shows unlisted district fallback guidance and record inconsistency alerts cleanly', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    const container = await mountHub();

    setValue(container.querySelector('#drh-district'), 'OTHER');
    expect(container.textContent).toContain('Unlisted district — All-India framework view');

    setValue(container.querySelector('#drh-app-status'), 'deficiency_notice');
    expect(container.textContent).toContain('Record inconsistencies & missing links detected');
    expect(container.textContent).toContain('Application status is active without an application reference');
  });
});
