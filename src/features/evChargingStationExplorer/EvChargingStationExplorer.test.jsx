// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import routeDefs from '../../learn/routes/ev-charging-station-explorer.js';
import { REFERENCE_AS_OF } from './catalog.js';
import EvChargingStationExplorer from './EvChargingStationExplorer.jsx';
import { clearExplorerState } from './storage.js';

describe('EvChargingStationExplorer UI (#5508)', () => {
  beforeEach(() => {
    clearExplorerState();
  });

  afterEach(() => {
    cleanup();
    clearExplorerState();
  });

  it('loads via route definition and renders station provenance, disclaimers, and availability distinctions', async () => {
    const mod = await routeDefs[0].load();
    expect(mod.default).toBe(EvChargingStationExplorer);

    render(<EvChargingStationExplorer initialAsOf={REFERENCE_AS_OF} />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Public Electric Vehicle Charging Station Tariff, Uptime & Accessibility Explorer/i,
      })
    ).toBeTruthy();

    // Disclaimers & privacy guarantees
    expect(screen.getByText(/Live Availability Policy/i)).toBeTruthy();
    expect(screen.getByText(/Base Tariff & Final Billing Notice/i)).toBeTruthy();
    expect(screen.getByText(/Zero Sensitive Collection Guarantee/i)).toBeTruthy();

    // Live vs stale vs conflict badges & duplicate station name alerts
    expect(screen.getByText(/Live Operator Feed \(3\/5 open\)/i)).toBeTruthy();
    expect(screen.getByText(/Stale Feed — Availability Unknown/i)).toBeTruthy();
    expect(screen.getByText(/Conflict: Closure Notice vs Feed/i)).toBeTruthy();
    expect(screen.getAllByText(/Duplicate Station Name Alert:/i).length).toBeGreaterThanOrEqual(2);
  });

  it('filters by connector standard and power rating with empty-state recovery', () => {
    render(<EvChargingStationExplorer initialAsOf={REFERENCE_AS_OF} />);

    fireEvent.change(screen.getByLabelText(/Connector standard/i), {
      target: { value: 'CHAdeMO' },
    });
    expect(screen.getByText(/Showing/i).textContent).toContain('1 of 6');

    fireEvent.change(screen.getByLabelText(/Min power \(kW\)/i), {
      target: { value: '100' },
    });
    expect(screen.getByText(/No charging stations match your selected filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByText(/Showing/i).textContent).toContain('6 of 6');
  });

  it('supports low-bandwidth text view and printable comparison summary', () => {
    render(<EvChargingStationExplorer initialAsOf={REFERENCE_AS_OF} />);

    const lowBwBtn = screen.getByRole('button', { name: /Low-Bandwidth Text View/i });
    fireEvent.click(lowBwBtn);
    expect(lowBwBtn.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: /Compare & Printable Summary/i }));
    expect(screen.getByRole('table', { name: /Charging station comparison table/i })).toBeTruthy();
    const digest = screen.getByTestId('printable-comparison-summary').textContent;
    expect(digest).toContain('EESL Public Charge');
    expect(digest).toContain('BESCOM Mithra');
    expect(digest).toContain('GST/taxes, parking charges');
  });

  it('displays dated tariff, closure, maintenance, and commissioning notices', () => {
    render(<EvChargingStationExplorer initialAsOf={REFERENCE_AS_OF} />);

    fireEvent.click(screen.getByRole('tab', { name: /Dated Notices & Revisions/i }));
    expect(screen.getByText(/CP Block B DC tariff revised/i)).toBeTruthy();
    expect(screen.getByText(/Temporary closure for 11kV switchgear/i)).toBeTruthy();
    expect(screen.getByText(/Scheduled preventive maintenance/i)).toBeTruthy();
    expect(screen.getByText(/Newly commissioned 120 kW CCS2/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Filter notice type/i), {
      target: { value: 'temporary_closure' },
    });
    expect(screen.getByText(/Temporary closure for 11kV switchgear/i)).toBeTruthy();
    expect(screen.queryByText(/CP Block B DC tariff revised/i)).toBeNull();
  });

  it('runs structured correction workflow, auto-redacts sensitive values, and enforces moderation roles', () => {
    render(<EvChargingStationExplorer initialAsOf={REFERENCE_AS_OF} />);

    fireEvent.click(screen.getByRole('tab', { name: /Corrections & Duplicates/i }));
    expect(screen.getByText(/Co-located \/ Exact Duplicate:/i)).toBeTruthy();
    expect(screen.getByText(/Shared Station Name \(Metro Station Gate 2 EV Hub\):/i)).toBeTruthy();

    // Public viewer cannot inspect moderation queue
    expect(screen.getByText(/Switch Role Preview to/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Factual correction summary/i), {
      target: {
        value:
          'Tariff board missing for vehicle DL01AB1234 paid via rahul@okaxis from Sector 18 to CP at 09:15.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue correction request/i }));
    expect(screen.getByText(/automatically redacted for privacy/i)).toBeTruthy();

    // Switch to reviewer role to inspect queue and verify redaction
    fireEvent.change(screen.getByLabelText(/Role preview/i), {
      target: { value: 'reviewer' },
    });
    expect(screen.getByText(/Editorial Audit Log/i)).toBeTruthy();
    expect(screen.queryByText(/DL01AB1234/)).toBeNull();
    expect(screen.queryByText(/rahul@okaxis/)).toBeNull();
  });
});
