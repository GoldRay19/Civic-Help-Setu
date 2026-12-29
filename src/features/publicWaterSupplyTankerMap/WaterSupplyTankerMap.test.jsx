// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import WaterSupplyTankerMap from './WaterSupplyTankerMap.jsx';
import { clearSavedState, STORAGE_KEY } from './storage.js';

function renderPage(props = {}) {
  return render(
    <MemoryRouter>
      <WaterSupplyTankerMap {...props} />
    </MemoryRouter>
  );
}

describe('WaterSupplyTankerMap interactive flows & accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSavedState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders a single h1, non-claim banner, dated provenance, and separates official vs citizen layers', () => {
    renderPage();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getByText(/NOT a live government booking, dispatch, or grievance portal/i)
    ).toBeTruthy();
    expect(screen.getAllByText(/2026-12-29/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Official Notices Layer/i)).toBeTruthy();
    expect(screen.getByText(/Unverified Citizen Reports Layer/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', async () => {
    const user = userEvent.setup();
    renderPage();

    const tab1 = screen.getByRole('tab', { name: /1\. Accountability Map/i });
    tab1.focus();

    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /2\. Notices & Tankers/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /5\. Sources & Glossary/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{ArrowLeft}');
    expect(
      screen.getByRole('tab', { name: /4\. Authority & Steps/i }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{Home}');
    expect(tab1.getAttribute('aria-selected')).toBe('true');
  });

  it('toggles between schematic Map View and accessible List View and inspects conflicting wards', async () => {
    const user = userEvent.setup();
    renderPage();

    const ward79 = screen.getByRole('button', { name: /Ward 79 - Pahar Ganj/i });
    await user.click(ward79);
    expect(screen.getByText(/Selected Ward: Ward 79 - Pahar Ganj/i)).toBeTruthy();
    expect(screen.getAllByText(/CONFLICTING TIMINGS/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Fewer than 5 \(suppressed for privacy\)/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'List View' }));
    const table = screen.getByRole('table');
    expect(within(table).getByText('Ward 78 - Karol Bagh')).toBeTruthy();
    expect(within(table).getByText('Ward 79 - Pahar Ganj')).toBeTruthy();
  });

  it('switches state/UT including other_state_ut fallback without hard-coding one locality', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'KA');
    expect(screen.getByRole('button', { name: /Ward 145 - Jayanagar/i })).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'other_state_ut');
    const customDistrict = screen.getByLabelText(/Custom District \/ Town/i);
    const customWard = screen.getByRole('textbox', { name: /Custom Ward \/ Habitation/i });
    await user.type(customDistrict, 'Sample Hills');
    await user.type(customWard, 'Market Standpost Area');
    expect(screen.getByText(/Ward-Level Accountability Map \(Sample Hills\)/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Market Standpost Area/i })).toBeTruthy();
  });

  it('validates citizen drafts, previews PII redaction, masks complaint references, and supports opt-in storage', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: /3\. Citizen Reports/i }));

    // Trigger inline validation error on empty summary
    await user.click(screen.getByRole('button', { name: /Add Local Unverified Observation/i }));
    expect(screen.getByText(/at least 12 characters/i)).toBeTruthy();

    // Ensure no data written before explicit opt-in consent
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.type(screen.getByLabelText(/Complaint \/ Tanker Reference/i), 'DEMO-TKR-8821');
    expect(screen.getByText(/\[MASKED_REF:\*\*\*8821\]/)).toBeTruthy();

    await user.type(
      screen.getByLabelText(/Plain-Language Observation/i),
      'Tanker delayed at standpost; call 9876543210 was scrubbed.'
    );
    expect(screen.getByText(/Live Privacy Scrub Preview/i)).toBeTruthy();

    await user.click(screen.getByLabelText(/Save my local observations & checklist/i));
    await user.click(screen.getByRole('button', { name: /Add Local Unverified Observation/i }));

    expect(screen.getByText(/Not submitted to any government portal/i)).toBeTruthy();
    expect(screen.getAllByText(/\[MASKED_REF:\*\*\*8821\]/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: /Clear All Saved Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/All saved local observations and checklist items were cleared/i)).toBeTruthy();
  });

  it('filters notices, handles stale/unavailable source alerts, toggles checklist, and previews printable summary', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('tab', { name: /2\. Notices & Tankers/i }));
    await user.type(screen.getByLabelText(/Search notices/i), 'zzz-no-match');
    expect(screen.getByText(/No official notices match these filters/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reset Notice Filters/i }));
    expect(
      screen.getByRole('heading', { name: /Revised Feeder Valve Maintenance Window/i })
    ).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /4\. Authority & Steps/i }));
    const chk = screen.getByLabelText(/Confirm exact ward, zone, and responsible water authority/i);
    await user.click(chk);
    expect(screen.getByText(/Preparation Checklist \(1\/6\)/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /5\. Sources & Glossary/i }));
    await user.selectOptions(screen.getByLabelText(/Filter source status/i), 'unavailable');
    expect(screen.getByText(/Link suppressed \(unavailable\)/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Preview Printable Summary/i }));
    expect(screen.getByText(/DISCLAIMER: Independent civic accountability guide/i)).toBeTruthy();
  });

  it('renders loading, empty, and error states with safe recovery actions', async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage({ initialViewState: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading water supply accountability map');
    unmount();

    const emptyView = renderPage({ initialViewState: 'empty' });
    expect(screen.getByText(/Missing notices never confirm normal piped water supply/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Load Illustrative Sample Dataset/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    emptyView.unmount();

    renderPage({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('SOURCE_UNAVAILABLE');
    await user.click(screen.getByRole('button', { name: /Switch to Offline Sample Catalog/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});
