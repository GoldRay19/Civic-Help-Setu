// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import UrbanSlumRehabNavigator from './UrbanSlumRehabNavigator.jsx';
import { resetMemoryStoreForTests } from './storage.js';

function renderNavigator() {
  return render(
    <MemoryRouter>
      <UrbanSlumRehabNavigator />
    </MemoryRouter>,
  );
}

describe('UrbanSlumRehabNavigator UI, flows, edge cases, and accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStoreForTests();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-authority disclaimer, privacy banner, and freshness notice', () => {
    const { container } = renderNavigator();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/NOT a government authority/i)).toBeTruthy();
    expect(screen.getByText(/Do NOT enter Aadhaar/i)).toBeTruthy();
    expect(screen.getByText(/Source Freshness Notice:/i)).toBeTruthy();
  });

  it('supports keyboard roving navigation across the WAI-ARIA tablist and stage switching', async () => {
    const user = userEvent.setup();
    renderNavigator();

    const firstTab = screen.getByRole('tab', { name: /1\. Step-by-Step Guide/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const secondTab = screen.getByRole('tab', { name: /2\. Authorities & Ward Links/i });
    expect(document.activeElement).toBe(secondTab);
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    const lastTab = screen.getByRole('tab', { name: /6\. Export & Print/i });
    expect(document.activeElement).toBe(lastTab);

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(firstTab);

    await user.click(screen.getByRole('button', { name: /4\. Objections/i }));
    expect(screen.getByRole('heading', { name: /Objection Windows, Corrections & Appeals/i })).toBeTruthy();
  });

  it('filters authorities by state/status, shows stale/unavailable states, and recovers from empty results', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /2\. Authorities & Ward Links/i }));
    await user.selectOptions(screen.getByLabelText(/Source Status/i), 'unavailable');
    expect(screen.getByText(/HUDD Odisha/i)).toBeTruthy();
    expect(screen.getAllByText(/Source Unavailable/i).length).toBeGreaterThanOrEqual(1);

    await user.type(screen.getByLabelText(/Keyword search/i), 'nonexistent-query-xyz');
    expect(screen.getByText(/No official authorities matched these filters/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByRole('heading', { name: /Slum Rehabilitation Authority \(SRA\) & AGRC/i })).toBeTruthy();
  });

  it('distinguishes verified rules from local updates and reveals superseded notice versions', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /3\. Versioned Notices/i }));
    expect(screen.queryByText(/Illustrative Draft v1/i)).toBeNull();

    await user.click(screen.getByLabelText(/Show superseded versions/i));
    expect(screen.getByText(/Illustrative Draft v1/i)).toBeTruthy();
    expect(screen.getByText(/Illustrative Corrigendum v2/i)).toBeTruthy();

    const tierGroup = screen.getByRole('group', { name: /Filter by rule tier/i });
    await user.click(within(tierGroup).getByRole('button', { name: /^Verified Rule$/i }));
    expect(screen.queryByText(/Illustrative Draft v1/i)).toBeNull();
    expect(screen.getByText(/National Urban Housing & ISSR Policy Reference/i)).toBeTruthy();
  });

  it('updates document checklist progress and supports uncheck all', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /4\. Document Checklist/i }));
    const checkbox = screen.getByRole('checkbox', { name: /Copy or photo of the signed baseline survey notice/i });
    await user.click(checkbox);

    const bar = screen.getByRole('progressbar', { name: /Document checklist progress/i });
    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /Uncheck All Items/i }));
    expect(Number(bar.getAttribute('aria-valuenow'))).toBe(0);
  });

  it('validates private reference inputs, warns & redacts PII, computes objection windows, and loads samples', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByRole('tab', { name: /5\. Objections & Private Log/i }));

    // Objection calculator check
    await user.type(screen.getByLabelText(/Official notice date/i), '2026-12-01');
    expect(screen.getByText(/Closing Soon/i)).toBeTruthy();
    expect(screen.getByText(/Estimated closing date: 2026-12-31/i)).toBeTruthy();

    // Form validation failure
    await user.click(screen.getByRole('button', { name: /Save Private Reference/i }));
    expect(screen.getByText(/Enter a short non-personal description/i)).toBeTruthy();

    // Live PII detection & auto-redaction
    await user.type(screen.getByLabelText(/Non-personal description/i), 'Draft check item');
    await user.type(screen.getByLabelText(/Reference \/ hutment code/i), 'SRA-W12-042');
    await user.type(screen.getByLabelText(/Private reminder note/i), 'Aadhaar 2345 6789 0123');
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Save Private Reference/i }));
    expect(screen.getByText(/Draft check item/i)).toBeTruthy();
    expect(screen.getByText(/\[AADHAAR-REDACTED\]/i)).toBeTruthy();
    expect(screen.getByText(/SRA-\*\*\*\*-042/i)).toBeTruthy();

    // Load synthetic samples & verify segregated export
    await user.click(screen.getByRole('button', { name: /Load Synthetic Sample Records/i }));
    expect(screen.getByText(/Draft Roll Omission Check/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /6\. Export & Print/i }));
    expect(screen.getByText(/1\. VERIFIED OFFICIAL RULES/i)).toBeTruthy();
    expect(screen.getByText(/2\. LOCAL \/ WARD UPDATES/i)).toBeTruthy();
    expect(screen.getByText(/3\. USER-ENTERED PRIVATE NOTES/i)).toBeTruthy();
  });

  it('supports session-only mode and clears local storage cleanly', async () => {
    const user = userEvent.setup();
    renderNavigator();

    await user.click(screen.getByLabelText(/Session-only mode/i));
    expect(window.localStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(screen.getByText(/All local notes and checklist ticks have been cleared/i)).toBeTruthy();
  });
});
