// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import DistrictBloodBankDirectory from './DistrictBloodBankDirectory.jsx';
import { createInitialDataset } from './catalog.js';
import { clearOverlay } from './storage.js';

function renderDirectory(referenceDate = '2026-12-29') {
  return render(
    <MemoryRouter>
      <DistrictBloodBankDirectory
        initialDataset={createInitialDataset()}
        referenceDate={referenceDate}
      />
    </MemoryRouter>,
  );
}

describe('DistrictBloodBankDirectory interactive UI & accessibility (#6442)', () => {
  beforeEach(() => {
    clearOverlay();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders a single h1, disclaimers, multi-state sample records, and freshness indicators', () => {
    renderDirectory();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/does NOT connect to live blood-component stock/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting Official Disclosures \(shown side-by-side\)/i)).toBeTruthy();
    expect(screen.getAllByText(/\[Stale\]/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/\[Unavailable\]/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/\[Missing\]/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/exceeds 90-day freshness threshold/i)).toBeTruthy();
    expect(screen.getByText(/Synthetic Hospital Campus Road/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Low-bandwidth mode/i }).getAttribute('aria-pressed')).toBe('false');
  });

  it('filters by state, district, component, shows empty state, and resets filters', async () => {
    const user = userEvent.setup();
    renderDirectory();

    await user.selectOptions(screen.getByLabelText(/State \/ UT/i), 'MH');
    expect(screen.getByText(/Showing/i).textContent).toContain('2');

    await user.selectOptions(screen.getByLabelText(/^District$/i), 'Pune');
    expect(screen.getByText(/Sample Government Medical College Blood Centre \(Pune Demo\)/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Search by centre name/i), 'nonexistent-xyz-999');
    expect(screen.getByText(/No matching blood centre records/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByText(/Showing/i).textContent).toContain('9');
  });

  it('supports accessible keyboard navigation across WAI-ARIA tabs', async () => {
    const user = userEvent.setup();
    renderDirectory();

    const firstTab = screen.getByRole('tab', { name: 'Blood Centres' });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const guideTab = screen.getByRole('tab', { name: 'Authority & Donation Guide' });
    expect(guideTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Identify the Right Authority/i })).toBeTruthy();

    await user.selectOptions(
      screen.getByLabelText(/What do you need help with/i),
      'guide-verify-licence',
    );
    expect(screen.getByText(/Dual Licensing: State Licensing Authority/i)).toBeTruthy();

    guideTab.focus();
    await user.keyboard('{End}');
    const sourcesTab = screen.getByRole('tab', { name: 'Official Sources' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Official Government Sources & Freshness Audit/i })).toBeTruthy();
    expect(screen.queryByText(/\[Linked\]/i)).toBeNull();
    expect(screen.getAllByText(/\[Fresh\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[Due soon\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[Stale\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[Unavailable\]/i).length).toBeGreaterThanOrEqual(1);
  });

  it('rejects PII in licence helper and shows live freshness badges for SLA authorities', async () => {
    const user = userEvent.setup();
    renderDirectory();

    await user.click(screen.getByRole('tab', { name: 'Licence Reference Helper' }));
    const input = screen.getByLabelText(/Licence reference number/i);
    await user.type(input, '9876543210');
    expect(screen.getByText(/Sensitive input rejected/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();
    expect(screen.queryByText(/Format looks structurally valid/i)).toBeNull();

    await user.selectOptions(screen.getByLabelText(/State \/ UT \(SLA jurisdiction\)/i), 'KL');
    expect(screen.getByText(/\[Stale\]/i)).toBeTruthy();
    expect(screen.getByText(/exceeds 90-day freshness threshold/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ UT \(SLA jurisdiction\)/i), 'UP');
    expect(screen.getByText(/\[Unavailable\]/i)).toBeTruthy();
  });

  it('flags authority and voluntary donation guidance as stale when referenceDate advances', async () => {
    const user = userEvent.setup();
    renderDirectory('2027-06-01');

    await user.click(screen.getByRole('tab', { name: 'Authority & Donation Guide' }));
    expect(screen.getAllByText(/\[Stale\] Stale \(>90 days\)/i).length).toBeGreaterThanOrEqual(2);
  });

  it('moves focus to report heading and pre-selects the centre when reporting from a card', async () => {
    const user = userEvent.setup();
    renderDirectory();

    const reportButtons = screen.getAllByRole('button', { name: 'Report incorrect listing' });
    await user.click(reportButtons[0]);

    const heading = screen.getByRole('heading', {
      name: /Report an Incorrect or Stale Listing/i,
    });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByLabelText(/Blood centre/i).value).toBeTruthy();
  });

  it('validates user-entered licence references locally without claiming official verification', async () => {
    const user = userEvent.setup();
    renderDirectory();

    await user.click(screen.getByRole('tab', { name: 'Licence Reference Helper' }));
    const input = screen.getByLabelText(/Licence reference number/i);
    await user.type(input, 'MH-DEMO-28C-0001');
    expect(screen.getByText(/NOT official verification/i)).toBeTruthy();
    expect(screen.getByText(/Matches local synthetic sample record/i)).toBeTruthy();
  });

  it('validates incorrect-listing form, auto-redacts PII, and stores drafts locally only', async () => {
    const user = userEvent.setup();
    renderDirectory();

    await user.click(screen.getByRole('tab', { name: /Report Incorrect Listing/i }));
    await user.click(screen.getByRole('button', { name: /Save redacted local draft/i }));

    expect(screen.getAllByRole('alert')).toHaveLength(3);
    expect(screen.getByLabelText(/Blood centre/i).getAttribute('aria-invalid')).toBe('true');

    await user.selectOptions(screen.getByLabelText(/Blood centre/i), 'centre-mh-pun-01');
    await user.selectOptions(screen.getByLabelText(/Issue category/i), 'incorrect_contact_hours');
    await user.type(
      screen.getByLabelText(/Factual description/i),
      'Desk hours mismatch; call 9876543210 or check Aadhaar 1234 5678 9012.',
    );
    await user.click(screen.getByRole('button', { name: /Save redacted local draft/i }));

    const draftHeading = screen.getByRole('heading', { name: /Saved Local Report Drafts \(1\)/i });
    expect(draftHeading).toBeTruthy();
    const summaryBlock = screen.getByText(/BLOOD CENTRE LISTING DISCREPANCY NOTE/i);
    expect(summaryBlock.textContent).toContain('[REDACTED-PHONE]');
    expect(summaryBlock.textContent).toContain('[REDACTED-AADHAAR]');
    expect(summaryBlock.textContent).not.toContain('9876543210');

    const deleteButton = within(summaryBlock.closest('article')).getByRole('button', {
      name: /Delete draft/i,
    });
    await user.click(deleteButton);
    expect(screen.getByText(/No local discrepancy drafts saved yet/i)).toBeTruthy();
  });

  it('toggles bookmarks and low-bandwidth mode with accessible pressed state', async () => {
    const user = userEvent.setup();
    renderDirectory();

    const lbButton = screen.getByRole('button', { name: /Low-bandwidth mode/i });
    await user.click(lbButton);
    expect(lbButton.getAttribute('aria-pressed')).toBe('true');

    const saveButtons = screen.getAllByRole('button', { name: /Save bookmark/i });
    await user.click(saveButtons[0]);
    await user.click(screen.getByLabelText(/Saved bookmarks only/i));
    expect(screen.getByText(/Showing/i).textContent).toContain('1');
  });
});
