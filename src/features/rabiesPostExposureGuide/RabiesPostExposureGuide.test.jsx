// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RabiesPostExposureGuide from './RabiesPostExposureGuide.jsx';
import { STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <RabiesPostExposureGuide {...props} />
    </MemoryRouter>
  );
}

describe('RabiesPostExposureGuide UI, a11y, offline & privacy', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders emergency notice, independent disclaimer, single h1, no live stock claim, and no file inputs', () => {
    const { container } = renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Urgent Medical Assessment Comes First/i)).toBeTruthy();
    expect(screen.getByText(/independent informational platform only/i)).toBeTruthy();
    expect(screen.getByText(/Live ARV\/RIG vaccine stock is NOT connected/i)).toBeTruthy();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
  });

  it('updates jurisdiction badges and surfaces urgent emergency alert for Category III', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'delhi');
    expect(screen.getAllByText(/\[OUTDATED\]/i).length).toBeGreaterThanOrEqual(1);

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'uttar_pradesh');
    expect(screen.getAllByText(/\[CONFLICT\]/i).length).toBeGreaterThanOrEqual(1);

    await user.selectOptions(
      screen.getByLabelText(/Exposure Context \(Educational Reference Only\)/i),
      'category_iii'
    );
    const alert = screen.getByRole('alert');
    expect(within(alert).getByText(/URGENT EMERGENCY ASSESSMENT/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all 8 sections', async () => {
    const user = userEvent.setup();
    renderGuide();

    const firstTab = screen.getByRole('tab', { name: /1\. Urgent Care & Routing/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const secondTab = screen.getByRole('tab', { name: /2\. Facility Discovery/i });
    expect(document.activeElement).toBe(secondTab);
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    const lastTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    expect(document.activeElement).toBe(lastTab);
    expect(screen.getByText(/Plain-Language Public Health Glossary/i)).toBeTruthy();

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(firstTab);
  });

  it('filters facility tiers, sources, and handles empty state reset', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.click(screen.getByRole('tab', { name: /2\. Facility Discovery/i }));
    await user.type(screen.getByLabelText(/Filter facility tiers/i), 'nonexistent-xyz');
    expect(screen.getByText(/No facility tiers matched/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Clear Search/i }));
    expect(screen.getByText(/Government Medical College/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /6\. Official Sources/i }));
    await user.selectOptions(screen.getByLabelText(/Filter by record kind/i), 'illustrative_demo');
    expect(screen.getByText(/Illustrative Scenario: Local CHC Out of RIG on Day 0/i)).toBeTruthy();
  });

  it('computes non-binding follow-up date prompts when Day 0 and regimen are selected', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.click(screen.getByRole('tab', { name: /4\. Follow-Up Prompts/i }));
    await user.type(screen.getByLabelText(/Optional Day 0 visit date/i), '2026-12-01');
    await user.selectOptions(screen.getByLabelText(/Reference regimen/i), 'essen_im');
    expect(screen.getByText('2026-12-04')).toBeTruthy();
    expect(screen.getByText('2026-12-29')).toBeTruthy();
  });

  it('handles consent-gated localStorage saving, redaction, and withdrawal purge', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.type(
      screen.getByLabelText(/Non-sensitive personal notes/i),
      'Call 9876543210 before Day 3'
    );
    await user.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/Check the consent box first/i)).toBeTruthy();

    await user.click(screen.getByLabelText(/I consent to saving my redacted checklist/i));
    await user.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain('9876543210');

    await user.click(screen.getByRole('button', { name: /Withdraw Consent & Purge Draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('switches between loading, empty, error, and ready states and supports Hindi copy', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.click(screen.getByRole('button', { name: /Loading State/i }));
    expect(screen.getByText(/Loading rabies referral guide/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Empty State/i }));
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Error State/i }));
    expect(screen.getByText(/Unable to display local guide view/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Restore Guide View/i }));
    expect(screen.getByText(/Jurisdiction-Aware Care Routing/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Display language/i), 'hi');
    expect(screen.getByText(/तुरंत योग्य चिकित्सक से जाँच सबसे पहली प्राथमिकता है/i)).toBeTruthy();
  });

  it('validates local correction report form and generates unsent JSON draft', async () => {
    const user = userEvent.setup();
    renderGuide();

    await user.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    await user.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    await user.type(screen.getByLabelText(/Affected State, UT, District/i), 'Pune, Maharashtra');
    await user.type(
      screen.getByLabelText(/Optional official HTTPS/i),
      'https://arogya.maharashtra.gov.in/'
    );
    await user.type(
      screen.getByLabelText(/Short description/i),
      'Public holiday OPD notice needs a short clarification line.'
    );
    await user.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByText(/Local correction draft created \(not sent\)/i)).toBeTruthy();
  });
});
