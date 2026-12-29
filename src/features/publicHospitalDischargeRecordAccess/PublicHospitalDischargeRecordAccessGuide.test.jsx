// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicHospitalDischargeRecordAccessGuide from './PublicHospitalDischargeRecordAccessGuide.jsx';
import { STORAGE_KEY } from './storage.js';

function renderGuide() {
  return render(
    <MemoryRouter>
      <PublicHospitalDischargeRecordAccessGuide referenceDateOverride="2026-12-29" />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('PublicHospitalDischargeRecordAccessGuide UI', () => {
  it('renders accessible landmarks, single h1, disclaimers, and dated official URLs', () => {
    const { container } = renderGuide();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /skip to guide content/i }).getAttribute('href')).toBe(
      '#dra-main-content',
    );
    expect(screen.getByRole('alert').textContent).toMatch(/not for emergency medical decisions/i);
    expect(screen.getByText(/does not submit applications/i)).toBeTruthy();
    const nmcLinks = screen.getAllByRole('link', { name: /nmc\.org\.in/i });
    expect(nmcLinks.length).toBeGreaterThanOrEqual(1);
    expect(nmcLinks.every((a) => a.getAttribute('rel') === 'noopener noreferrer')).toBe(true);
    expect(screen.getAllByText(/2026-12-29/).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tab navigation across all 5 workflow tabs', async () => {
    const user = userEvent.setup();
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. authority & steps/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /2\. expected fields/i }).getAttribute('aria-selected'),
    ).toBe('true');
    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /5\. sources & freshness/i }).getAttribute('aria-selected'),
    ).toBe('true');
    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates guidance dynamically across state, district, service, and demographic correction', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.selectOptions(screen.getByLabelText(/service needed/i), 'demographic_correction');
    await user.selectOptions(screen.getByLabelText(/state \/ ut/i), 'uttar_pradesh');
    await user.selectOptions(screen.getByLabelText(/district \/ locality context/i), 'up_lucknow_demo');

    expect(screen.getByText(/clerical addendum \/ erratum/i)).toBeTruthy();
    expect(screen.getByText(/illustrative district context:/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/field needing correction/i), 'clinical_opinion');
    expect(screen.getByText(/clinical review required \(not clerical\)/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /3\. grievance options/i }));
    expect(
      screen.getByRole('link', { name: /jansunwai\.up\.nic\.in/i }).getAttribute('href'),
    ).toBe('https://jansunwai.up.nic.in');
  });

  it('tracks expected document fields without collecting clinical values', async () => {
    const user = userEvent.setup();
    renderGuide();
    await user.click(screen.getByRole('tab', { name: /2\. expected fields/i }));
    const checkbox = screen.getByLabelText(/facility name, ward \/ unit/i);
    await user.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText(/1 of 8 checked/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /reset field ticks/i }));
    expect(checkbox.checked).toBe(false);
  });

  it('blocks credentials and clinical cues in reminder label, masks PII/clinical text on save, and clears local storage', async () => {
    const user = userEvent.setup();
    renderGuide();
    await user.click(screen.getByRole('tab', { name: /4\. local checklist/i }));

    const aliasInput = screen.getByLabelText(/local reminder label/i);
    await user.type(aliasInput, 'otp=123456');
    expect(aliasInput.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/do not enter passwords, otps/i)).toBeTruthy();

    await user.clear(aliasInput);
    await user.type(aliasInput, 'WARD-Z');
    await user.type(
      screen.getByLabelText(/non-clinical administrative note/i),
      'Call 9876543210; diagnosed with anemia',
    );
    await user.click(screen.getByRole('button', { name: /save local checklist/i }));

    const savedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    expect(savedRaw).not.toContain('9876543210');
    expect(savedRaw).not.toContain('diagnosed with');
    expect(savedRaw).toContain('[REDACTED-PHONE]');
    expect(savedRaw).toContain('[REDACTED-CLINICAL-NOTE]');

    await user.click(screen.getByRole('button', { name: /clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/no local checklists saved yet/i)).toBeTruthy();
  });

  it('loads synthetic sample scenarios cleanly and respects session-only mode', async () => {
    const user = userEvent.setup();
    renderGuide();
    await user.click(screen.getByRole('tab', { name: /4\. local checklist/i }));
    await user.click(screen.getByLabelText(/do not save to browser storage/i));
    await user.click(screen.getByRole('button', { name: /sample a/i }));
    await user.click(screen.getByRole('button', { name: /save local checklist/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/saved local drafts \(1\)/i)).toBeTruthy();
  });

  it('recovers gracefully from corrupt localStorage JSON', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json!!!');
    renderGuide();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /public hospital patient discharge summary/i,
      }),
    ).toBeTruthy();
  });

  it('surfaces stale, unavailable, conflicting, and missing-provenance source states plus empty search reset', async () => {
    const user = userEvent.setup();
    renderGuide();
    await user.click(screen.getByRole('tab', { name: /5\. sources & freshness/i }));

    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getAllByText(/^Stale$/i).length).toBeGreaterThanOrEqual(1);
    expect(within(panel).getAllByText(/^Unavailable$/i).length).toBeGreaterThanOrEqual(1);
    expect(
      within(panel).getByText(/conflicting disclosures \(neither chosen automatically\)/i),
    ).toBeTruthy();
    expect(within(panel).getByText(/link suppressed/i)).toBeTruthy();

    const search = screen.getByLabelText(/search sources/i);
    await user.type(search, 'zzznomatch123');
    expect(screen.getByText(/no official sources match/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /reset source filters/i }));
    expect(within(panel).getAllByRole('article').length).toBeGreaterThanOrEqual(10);
  });

  it('supports low-bandwidth view toggle without hiding core disclaimers', async () => {
    const user = userEvent.setup();
    const { container } = renderGuide();
    await user.click(screen.getByLabelText(/low-bandwidth view/i));
    expect(container.querySelector('.dra-low-bw')).toBeTruthy();
    expect(screen.getByText(/does not submit applications/i)).toBeTruthy();
  });

  it('keeps zero unlabeled form controls across workflow tabs', async () => {
    const user = userEvent.setup();
    const { container } = renderGuide();
    const tabNames = [
      /1\. authority & steps/i,
      /2\. expected fields/i,
      /3\. grievance options/i,
      /4\. local checklist/i,
      /5\. sources & freshness/i,
    ];
    for (const tabName of tabNames) {
      await user.click(screen.getByRole('tab', { name: tabName }));
      const controls = container.querySelectorAll('input, select, textarea');
      for (const control of controls) {
        const hasIdLabel =
          control.id && container.querySelector(`label[for="${control.id}"]`);
        const hasWrappedLabel = Boolean(control.closest('label'));
        const hasAriaLabel =
          Boolean(control.getAttribute('aria-label')) ||
          Boolean(control.getAttribute('aria-labelledby'));
        expect(Boolean(hasIdLabel || hasWrappedLabel || hasAriaLabel)).toBe(true);
      }
    }
  });
});
