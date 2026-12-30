// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import EarthquakePublicBuildingHub from './EarthquakePublicBuildingHub.jsx';
import { STORAGE_KEY } from './schema.js';

function renderHub(props = {}) {
  return render(
    <MemoryRouter initialEntries={['/learn/earthquake-safe-public-building-hub']}>
      <EarthquakePublicBuildingHub referenceDate="2026-12-30" {...props} />
    </MemoryRouter>
  );
}

describe('EarthquakePublicBuildingHub UI workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows non-assessment disclaimer, source URL, jurisdiction, last-verified date, and unavailable/stale banners', () => {
    renderHub();

    expect(
      screen.getByRole('heading', { level: 1, name: /Earthquake-Safe Public Building Information/i })
    ).toBeTruthy();
    expect(screen.getByText(/Not a structural assessment — cannot certify any building as safe/i)).toBeTruthy();
    expect(screen.getByText(/Stale or aging source snapshots flagged/i)).toBeTruthy();
    expect(screen.getByText(/Live building-level disclosures unavailable/i)).toBeTruthy();
    expect(screen.getByText(/IS 1893 \(Part 1\):2025 on 5 March 2026/i)).toBeTruthy();

    const ndmaLink = screen.getByRole('link', { name: /NDMA Earthquakes Portal/i });
    expect(ndmaLink.getAttribute('href')).toBe('https://ndma.gov.in/Natural-Hazards/Earthquakes');
    expect(screen.getAllByText(/2026-12-30/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/All India/).length).toBeGreaterThan(0);
  });

  it('supports loading, empty (with reset), and error (with retry) states', async () => {
    const user = userEvent.setup();
    const { unmount } = renderHub({ initialStatus: 'loading' });
    expect(screen.getByText(/Loading earthquake safety sources/i)).toBeTruthy();
    unmount();

    const onLoadRecords = vi.fn().mockResolvedValueOnce([]);
    const { unmount: unmountErr } = renderHub({
      initialStatus: 'error',
      initialErrorMessage: 'Network offline',
      onLoadRecords,
    });
    expect(screen.getByText(/Unable to load earthquake safety data/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onLoadRecords).toHaveBeenCalledTimes(1);
    unmountErr();

    renderHub();
    const search = screen.getByLabelText(/Search/i);
    await user.type(search, 'zzznomatches999');
    expect(screen.getByText(/No official resources match your filters/i)).toBeTruthy();
    const emptyPanel = screen.getByText(/No official resources match your filters/i).closest('.chs-state-panel');
    await user.click(within(emptyPanel).getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByRole('link', { name: /NDMA Earthquakes Portal/i })).toBeTruthy();
  });

  it('supports keyboard ARIA tab navigation (ArrowRight, ArrowLeft, Home, End)', async () => {
    const user = userEvent.setup();
    renderHub();

    const guidanceTab = screen.getByRole('tab', { name: /Guidance & Disclosures/i });
    guidanceTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /Damage Report Checklist/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Sources & Privacy/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: /Inspection & Routing/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(guidanceTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles incomplete submissions, unclear ownership routing, location precision, and duplicate detection', async () => {
    const user = userEvent.setup();
    renderHub({ initialTab: 'report' });

    // 1. Incomplete submit shows actionable validation alert without saving
    await user.click(screen.getByRole('button', { name: /Validate & save local draft/i }));
    expect(screen.getByText(/Incomplete submission — please fix/i)).toBeTruthy();
    expect(screen.getByText(/Your local observation drafts \(0\)/i)).toBeTruthy();

    // 2. Fill with unclear ownership + approx_1km_grid + PII in note
    await user.selectOptions(screen.getByLabelText(/Public building type/i), 'municipal_office');
    await user.selectOptions(screen.getByLabelText(/Building ownership \/ local authority/i), 'unclear_unknown');
    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'UK');
    await user.selectOptions(screen.getByLabelText(/Precision level stored/i), 'approx_1km_grid');
    await user.type(screen.getByLabelText(/District \/ City/i), 'Dehradun');
    await user.type(screen.getByLabelText(/General ward \/ locality/i), 'Clock Tower area');
    await user.type(screen.getByLabelText(/Latitude/i), '30.32489');
    await user.type(screen.getByLabelText(/Longitude/i), '78.04199');
    await user.click(screen.getByLabelText(/Diagonal, X-shaped/i));
    await user.type(screen.getByLabelText(/Brief factual note/i), 'Wall crack visible; call 9876543210');
    await user.click(screen.getByLabelText(/Required safety confirmation/i));

    expect(screen.getByText(/Ownership unclear — verify first/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Validate & save local draft/i }));
    expect(screen.getByText(/Your local observation drafts \(1\)/i)).toBeTruthy();
    expect(screen.getByText(/30\.32, 78\.04 \(~1 km grid\)/i)).toBeTruthy();
    expect(screen.queryByText(/30\.32489/)).toBeNull();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull(); // memory-only default

    // 3. Re-submit identical report -> duplicate detection banner prevents silent duplication
    await user.selectOptions(screen.getByLabelText(/Public building type/i), 'municipal_office');
    await user.selectOptions(screen.getByLabelText(/Building ownership \/ local authority/i), 'unclear_unknown');
    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'UK');
    await user.selectOptions(screen.getByLabelText(/Precision level stored/i), 'approx_1km_grid');
    await user.type(screen.getByLabelText(/District \/ City/i), 'Dehradun');
    await user.type(screen.getByLabelText(/General ward \/ locality/i), 'Clock Tower area');
    await user.click(screen.getByLabelText(/Diagonal, X-shaped/i));
    await user.click(screen.getByLabelText(/Required safety confirmation/i));
    await user.click(screen.getByRole('button', { name: /Validate & save local draft/i }));

    expect(screen.getByText(/Exact duplicate draft detected/i)).toBeTruthy();
    expect(screen.getByText(/Your local observation drafts \(1\)/i)).toBeTruthy();

    // Update existing draft instead of duplicating
    await user.click(screen.getByRole('button', { name: /Update existing local draft/i }));
    expect(screen.getByText(/Your local observation drafts \(1\)/i)).toBeTruthy();

    // Preview sanitized JSON export
    await user.click(screen.getByRole('button', { name: /Preview JSON/i }));
    const preview = screen.getByLabelText(/Sanitized export preview/i);
    expect(preview.textContent).toContain('"transmitted": false');
    expect(preview.textContent).toContain('"certifiesBuildingSafe": false');
  });

  it('persists only after explicit opt-in and clears all local data on demand', async () => {
    const user = userEvent.setup();
    renderHub({ initialTab: 'sources' });

    const optIn = screen.getByLabelText(/Opt in to save sanitized local observation drafts/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    await user.click(optIn);
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"consentToStoreLocally":true');

    await user.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/All local drafts and saved preferences cleared/i)).toBeTruthy();
  });
});
