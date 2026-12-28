// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LokAdalatSettlementGuide from './LokAdalatSettlementGuide.jsx';
import { STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <LokAdalatSettlementGuide {...props} />
    </MemoryRouter>
  );
}

describe('LokAdalatSettlementGuide UI, a11y, offline & privacy', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders scope disclaimer, single h1, point-of-use provenance, and no file inputs', () => {
    const { container } = renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/independent information and navigation aid only/i)).toBeTruthy();
    expect(screen.getByText(/Point-of-Use Provenance/i)).toBeTruthy();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
  });

  it('updates authority routing, provenance, and statutory bar warnings dynamically', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'delhi');
    expect(screen.getAllByText(/\[OUTDATED\]/i).length).toBeGreaterThanOrEqual(2);

    await user.selectOptions(
      screen.getByLabelText(/Matter Category/i),
      'non_compoundable_criminal'
    );
    const alert = screen.getByRole('alert');
    expect(within(alert).getByText(/STATUTORY BAR/i)).toBeTruthy();
    expect(within(alert).getByText(/19\(5\)/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across sections', async () => {
    const user = userEvent.setup();
    renderGuide();

    const firstTab = screen.getByRole('tab', { name: /1\. Authority & Decision/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const secondTab = screen.getByRole('tab', { name: /2\. Documents/i });
    expect(document.activeElement).toBe(secondTab);
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    const lastTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    expect(document.activeElement).toBe(lastTab);
    expect(screen.getByText(/Plain-Language Legal Services Glossary/i)).toBeTruthy();
  });

  it('handles consent-gated localStorage saving, redaction, and withdrawal purge', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.type(
      screen.getByLabelText(/Personal preparation notes/i),
      'Call 9876543210 about certified copy desk'
    );
    await user.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/Check the consent box first/i)).toBeTruthy();

    await user.click(screen.getByLabelText(/I consent to saving my redacted notes/i));
    await user.click(screen.getByRole('button', { name: /Save Local Draft/i }));

    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(saved).not.toContain('9876543210');
    expect(saved).toContain('[REDACTED_PHONE]');

    await user.click(screen.getByRole('button', { name: /Clear & Withdraw Consent/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports loading, empty, error, and offline states cleanly', async () => {
    const user = userEvent.setup();
    renderGuide();

    const stateSelect = screen.getByLabelText(/UI State Preview/i);
    await user.selectOptions(stateSelect, 'loading');
    expect(screen.getByText(/Loading Lok Adalat guide/i)).toBeTruthy();

    await user.selectOptions(stateSelect, 'empty');
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();

    await user.selectOptions(stateSelect, 'error');
    expect(screen.getByText(/Unable to display local guide view/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Restore guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    window.dispatchEvent(new Event('offline'));
    expect(await screen.findByText(/\[OFFLINE\]/i)).toBeTruthy();
  });

  it('supports Hindi language switching and post-award milestone checks', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('लोक अदालत');

    await user.click(screen.getByRole('tab', { name: /3\. निर्णय-पश्चात अभिलेख/i }));
    const dateInput = screen.getByLabelText(/वैकल्पिक अवार्ड/i);
    await user.type(dateInput, '2026-12-01');
    expect(screen.getByText('2026-12-04')).toBeTruthy();
    expect(screen.getByText(/Section 21 Finality/i)).toBeTruthy();
  });

  it('validates and builds local unsent correction drafts without echoing PII', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    const panel = screen.getByRole('tabpanel');

    await user.type(within(panel).getByLabelText(/Affected State/i), 'Maharashtra');
    await user.type(
      within(panel).getByLabelText(/Concise description/i),
      'Outdated portal link found, reach me at 9876543210.'
    );
    await user.click(within(panel).getByRole('button', { name: /Generate Local Draft/i }));

    const alert = within(panel).getByRole('alert');
    expect(alert.textContent).toContain('Remove sensitive information');
    expect(alert.textContent).not.toContain('9876543210');
  });
});
