// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import routes from '../../learn/routes/pension-life-certificate-recovery-guide.js';
import { clearGuideState } from './storage.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let host;

beforeEach(() => {
  clearGuideState();
  window.localStorage?.clear?.();
});

afterEach(() => {
  if (root) act(() => root.unmount());
  if (host) host.remove();
  root = null;
  host = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mountGuide() {
  const { default: Guide } = await routes[0].load();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(<Guide />);
  });
  return host;
}

function clickButton(container, label) {
  const button = [...container.querySelectorAll('button')].find(
    (el) => el.textContent.trim() === label,
  );
  expect(button, `Button "${label}" should exist`).toBeTruthy();
  act(() => {
    button.click();
  });
  return button;
}

function setControlValue(el, value) {
  const prototype =
    el.tagName === 'TEXTAREA'
      ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT'
        ? HTMLSelectElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('LifeCertificateRecoveryGuide UI and scenarios', () => {
  it('mounts from the learn route registry with accessible landmarks, large text persistence, and print support', async () => {
    const printSpy = vi.fn();
    vi.stubGlobal('print', printSpy);

    const container = await mountGuide();
    expect(container.querySelector('a.plcr-skip-link')).toBeTruthy();
    expect(container.querySelector('main#plcr-main')).toBeTruthy();
    expect(container.querySelector('h1').textContent).toContain(
      'Public Pension Life Certificate Submission Channel and Failure Recovery Guide',
    );
    expect(container.textContent).toContain('cannot guarantee uninterrupted pension payment');
    expect(container.textContent).toContain('Zero Biometrics / Zero Credentials Policy');
    expect(container.querySelector('progress').getAttribute('aria-valuetext')).toContain(
      '0 of 7 steps completed',
    );

    const rootWrap = container.querySelector('.plcr-guide');
    expect(rootWrap.getAttribute('data-large-text')).toBe('false');
    const largeBtn = clickButton(container, 'Large Text Mode');
    expect(largeBtn.getAttribute('aria-pressed')).toBe('true');
    expect(rootWrap.getAttribute('data-large-text')).toBe('true');

    clickButton(container, 'Print Instructions');
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('distinguishes central, state, and employer-administered pensions with comparison matrix and provenance metadata', async () => {
    const container = await mountGuide();
    expect(container.textContent).toContain('Central-Administered Pension');
    expect(container.textContent).toContain('State / UT-Administered Pension');
    expect(container.textContent).toContain('Employer / Statutory Fund-Administered Pension');
    expect(container.textContent).toContain('Process Differences: Central vs. State/UT vs. Employer');
    expect(container.textContent).toContain('Cross-Channel Submission Comparison Matrix');
    expect(container.textContent).toContain('PSB Alliance Doorstep Banking');
    expect(container.textContent).toContain('Last verified:');
    expect(container.textContent).toContain('https://cpao.nic.in');

    clickButton(container, 'Employer / Fund');
    expect(container.textContent).toContain('EPFO Employees’ Pension Scheme (EPS-95)');
    expect(container.textContent).toContain('Employer / PSU / Superannuation Trust Pension');
    expect(container.textContent).toContain('https://epfigms.gov.in/');

    clickButton(container, 'State / UT');
    expect(container.textContent).toContain('State / UT Government Civil & Police Pension');
  });

  it('blocks biometric data, Aadhaar numbers, OTPs, PINs, and bank login details in the form with aria-invalid feedback', async () => {
    const container = await mountGuide();
    const ack = container.querySelector('#plcr-ack-ref');
    const msg = container.querySelector('#plcr-failure-msg');
    setControlValue(ack, 'REF-100');
    setControlValue(msg, 'Entered my Aadhaar 1234 5678 9012 and OTP 123456 with bank login');

    expect(ack.getAttribute('aria-invalid')).toBe('true');
    expect(msg.getAttribute('aria-invalid')).toBe('true');
    expect(container.querySelector('#plcr-privacy-alert').textContent).toMatch(
      /Blocked for your safety/i,
    );

    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Saved Local Records (0)');
  });

  it('covers failed authentication and saves a privacy-safe record without biometric data', async () => {
    const container = await mountGuide();
    clickButton(container, 'Authentication failure');
    expect(container.textContent).toContain('Failed authentication');
    expect(container.textContent).toContain('IPPB / India Post Doorstep Digital Life Certificate');
    expect(container.textContent).toContain('PSB Alliance Doorstep Banking');

    setControlValue(container.querySelector('#plcr-ack-ref'), 'DLC-FAIL-21');
    setControlValue(container.querySelector('#plcr-failure-msg'), 'Face scan lighting timeout');
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Saved Local Records (1)');
    expect(container.textContent).toContain('DLC-FAIL-21');
    expect(container.textContent).toContain('Biometric data stored: No');
  });

  it('covers offline submission when navigator.onLine is false', async () => {
    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
    try {
      const container = await mountGuide();
      expect(container.textContent).toContain('Offline mode active');
      clickButton(container, 'Offline submission');
      setControlValue(container.querySelector('#plcr-ack-ref'), 'STAMPED-SLIP-09');
      setControlValue(container.querySelector('#plcr-failure-msg'), 'Paper form handed at treasury counter');
      act(() => {
        container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(container.textContent).toContain('Offline Submission');
      expect(container.textContent).toContain('STAMPED-SLIP-09');
    } finally {
      Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => originalOnLine });
    }
  });

  it('covers delayed status sync and pension authority change fields', async () => {
    const container = await mountGuide();
    clickButton(container, 'Delayed status sync');
    expect(container.textContent).toContain('Do not immediately submit multiple duplicate certificates');
    expect(container.textContent).toContain('Escalation Route for Non-Updated Status');

    clickButton(container, 'Authority change / migration');
    const prevInput = container.querySelector('#plcr-prev-auth');
    const newInput = container.querySelector('#plcr-new-auth');
    expect(prevInput).toBeTruthy();
    expect(newInput).toBeTruthy();

    setControlValue(container.querySelector('#plcr-ack-ref'), 'MIG-2026-03');
    setControlValue(container.querySelector('#plcr-failure-msg'), 'Moved from legacy bank to SPARSH');
    setControlValue(prevInput, 'Legacy Bank Branch');
    setControlValue(newInput, 'SPARSH PCDA Prayagraj');
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Legacy Bank Branch → SPARSH PCDA Prayagraj');
  });

  it('covers deceased-pensioner cases with separate urgent warning and distinct guidance', async () => {
    const container = await mountGuide();
    clickButton(container, 'Separate deceased-pensioner guidance');

    const alertRegion = container.querySelector('article[role="alert"]');
    expect(alertRegion).toBeTruthy();
    expect(alertRegion.textContent).toContain('Do not submit a life certificate');

    setControlValue(container.querySelector('#plcr-ack-ref'), 'DEATH-NOTIF-12');
    setControlValue(container.querySelector('#plcr-failure-msg'), 'Written death notification submitted at branch');
    act(() => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(container.textContent).toContain('Deceased-Pensioner Notice (Not a Life Certificate)');
    expect(container.textContent).toContain('DEATH-NOTIF-12');
    expect(container.querySelector('section.plcr-section-deceased')).toBeTruthy();
  });
});
