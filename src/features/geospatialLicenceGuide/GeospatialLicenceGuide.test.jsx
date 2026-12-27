// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GeospatialLicenceGuide from './GeospatialLicenceGuide.jsx';
import { SOURCE_RECORDS } from './catalog.js';
import { clearGuideState } from './storage.js';

const REF_DATE = '2026-12-27';

beforeEach(() => {
  clearGuideState();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('GeospatialLicenceGuide integration flows', () => {
  it('supports the primary discovery, inspection, human-review gate, comparison, and checklist journey', async () => {
    const user = userEvent.setup();
    render(<GeospatialLicenceGuide referenceDate={REF_DATE} />);

    // Waits for initial catalogue load
    expect(
      await screen.findByRole('heading', {
        name: /Public Geospatial Data Licence & Reuse Permission Decision Guide/i,
      })
    ).toBeTruthy();

    expect(await screen.findByText(/Local Government Directory \(LGD\)/i)).toBeTruthy();

    // Filter by jurisdiction
    await user.selectOptions(screen.getByLabelText(/Jurisdiction/i), 'United Kingdom (National)');
    expect(screen.getByText(/UK Open Government Licence v3.0/i)).toBeTruthy();
    expect(screen.queryByText(/Bhoonidhi Earth Observation Archive/i)).toBeNull();

    // Reset filters and open a pending-review dataset detail view
    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    const search = screen.getByLabelText(/Search title, authority, or licence/i);
    await user.type(search, 'Bhoonidhi Earth Observation');
    await user.click(screen.getByRole('button', { name: /Inspect details & attribution/i }));

    // Human review gate blocks unreviewed plain-language explanation until acknowledged
    expect(screen.getByText(/Human review required before relying/i)).toBeTruthy();
    await user.click(
      screen.getByRole('button', { name: /Acknowledge human-review notice/i })
    );
    expect(screen.getByText(/Key watchouts/i)).toBeTruthy();

    // Move to side-by-side comparison tab via keyboard ArrowRight (2 tabs ahead: wizard -> compare)
    const detailTab = screen.getByRole('tab', { name: /Dataset Details/i });
    detailTab.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(
      screen.getByRole('heading', { name: /Side-by-Side Licence Comparison/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('table', { name: /Comparison of geospatial dataset licence conditions/i })
    ).toBeTruthy();

    // Move to Clarification Checklist and verify PII redaction in draft preview
    await user.click(screen.getByRole('tab', { name: /Clarification Checklist/i }));
    await user.type(
      screen.getByLabelText(/Describe intended use/i),
      'Reach me at citizen@example.org or 9876543210'
    );
    const draft = screen.getByLabelText(/Clarification request draft/i).textContent;
    expect(draft).not.toContain('citizen@example.org');
    expect(draft).toContain('[REDACTED_EMAIL]');
  });

  it('handles superseded records and jumps to the current successor', async () => {
    const user = userEvent.setup();
    render(<GeospatialLicenceGuide referenceDate={REF_DATE} />);
    await screen.findByText(/Prior Geospatial Policy Snapshot/i);

    await user.click(screen.getByRole('tab', { name: /Dataset Details/i }));
    await user.selectOptions(
      screen.getByLabelText(/Select dataset record to inspect/i),
      'in-ngp-2021-superseded'
    );

    expect(screen.getByText(/Superseded record:/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Open successor record/i }));
    expect(
      screen.getByRole('heading', {
        name: /National Geospatial Policy, 2022 \(Current Policy Framework\)/i,
      })
    ).toBeTruthy();
  });

  it('recovers cleanly from failed source retrieval, unavailable source, and empty response', async () => {
    const user = userEvent.setup();
    const mockLoader = vi.fn(async ({ mode }) => {
      if (mode === 'error') throw new Error('Simulated 503 upstream failure');
      if (mode === 'unavailable') {
        return { status: 'unavailable', records: [], message: 'Upstream portal offline.' };
      }
      if (mode === 'empty') {
        return { status: 'empty', records: [], message: 'Zero datasets returned.' };
      }
      return { status: 'ready', records: [...SOURCE_RECORDS], message: '' };
    });

    render(<GeospatialLicenceGuide loadCatalogue={mockLoader} referenceDate={REF_DATE} />);
    await screen.findByText(/Local Government Directory \(LGD\)/i);

    // Trigger error state
    await user.selectOptions(screen.getByLabelText(/Source state test/i), 'error');
    expect(await screen.findByText(/Unable to retrieve catalogue/i)).toBeTruthy();
    expect(screen.getByText(/Simulated 503 upstream failure/i)).toBeTruthy();

    // Recover to active snapshot
    await user.click(screen.getByRole('button', { name: /Restore active snapshot/i }));
    await waitFor(() => {
      expect(screen.getByText(/Local Government Directory \(LGD\)/i)).toBeTruthy();
    });

    // Trigger unavailable state
    await user.selectOptions(screen.getByLabelText(/Source state test/i), 'unavailable');
    expect(await screen.findByText(/Source temporarily unavailable/i)).toBeTruthy();

    // Trigger empty state
    await user.selectOptions(screen.getByLabelText(/Source state test/i), 'empty');
    expect(await screen.findByText(/No datasets returned/i)).toBeTruthy();
  });

  it('records a validated local proposed correction in the audit trail', async () => {
    const user = userEvent.setup();
    render(<GeospatialLicenceGuide referenceDate={REF_DATE} />);
    await screen.findByText(/Local Government Directory \(LGD\)/i);

    await user.click(screen.getByRole('tab', { name: /Privacy & Audit Trail/i }));
    await user.type(screen.getByLabelText(/Proposed value/i), 'GODL v1.1 check');
    await user.type(
      screen.getByLabelText(/Supporting official https:\/\/ URL/i),
      'https://data.gov.in/government-open-data-license-india'
    );
    await user.type(
      screen.getByLabelText(/Factual reason/i),
      'Cross-checked Gazette notification text during quarterly audit.'
    );
    await user.click(screen.getByRole('button', { name: /Record local audit entry/i }));

    expect(
      await screen.findByText(/Recorded local proposed correction in this browser/i)
    ).toBeTruthy();
    expect(
      screen.getByText(/Cross-checked Gazette notification text during quarterly audit/i)
    ).toBeTruthy();
  });

  it('shows stale-data warnings prominently and keeps a single h1 heading', async () => {
    render(<GeospatialLicenceGuide referenceDate={REF_DATE} />);
    await screen.findByText(/ISRO Bhuvan Geospatial Portal/i);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/stale record\(s\)/i)).toBeTruthy();
  });
});
