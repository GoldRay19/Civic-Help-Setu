// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import CriticalPowerOutageDashboard from './CriticalPowerOutageDashboard.jsx';

afterEach(() => {
  cleanup();
});

function renderDashboard(props = {}) {
  return render(
    <MemoryRouter>
      <CriticalPowerOutageDashboard {...props} />
    </MemoryRouter>,
  );
}

describe('CriticalPowerOutageDashboard UI', () => {
  it('displays verified updates with source, timestamp, confidence, and grouped areas', () => {
    renderDashboard();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Critical Public-Service Power Outage Reporting & Restoration Dashboard/i,
    );
    expect(screen.getByText(/Hospital Loop feeder fault acknowledged/i)).toBeTruthy();
    expect(screen.getAllByText(/Source:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Timestamp:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Confidence:/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Affected service areas \(grouped reports\)/i)).toBeTruthy();
  });

  it('validates outage report submissions, blocks unsafe instructions, and keeps PII out of public views', async () => {
    const user = userEvent.setup();
    renderDashboard();

    await user.click(screen.getByRole('tab', { name: 'Report Outage' }));
    await user.type(
      screen.getByLabelText(/Public landmark \/ outage description/i),
      'Bypass the breaker and plug a generator into wall socket.',
    );
    await user.click(screen.getByLabelText(/I confirm this report avoids unsafe DIY/i));
    await user.click(screen.getByRole('button', { name: /Submit outage report/i }));

    expect(screen.getByText(/Do not publish instructions/i)).toBeTruthy();

    const landmark = screen.getByLabelText(/Public landmark \/ outage description/i);
    await user.clear(landmark);
    await user.type(landmark, 'Main road near Sector 4 bus stand phone 9811122334.');
    await user.type(screen.getByLabelText(/Contact email \(private\)/i), 'private@example.org');
    await user.click(screen.getByRole('button', { name: /Submit outage report/i }));

    expect(screen.getByRole('status').textContent).toMatch(/recorded locally as unverified/i);
    expect(screen.getByRole('alert').textContent).toMatch(/automatically redacted/i);

    await user.click(screen.getByRole('tab', { name: 'Public Dashboard' }));
    expect(screen.queryByText('private@example.org')).toBeNull();
  });

  it('enforces access control in the operations tab and supports incident acknowledgement & assistive guidance', async () => {
    const user = userEvent.setup();
    renderDashboard();

    await user.click(screen.getByRole('tab', { name: 'Essential Services' }));
    expect(screen.getByText(/Operational-security safeguard/i)).toBeTruthy();
    expect(screen.getByText(/Civil Lines Community Health Centre/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Operations & Routing' }));
    await user.selectOptions(screen.getByLabelText(/Simulated viewer role/i), 'citizen_other');

    const firstRow = screen.getByRole('checkbox', { name: /Select report rpt_demo_1/i }).closest('tr');
    await user.click(within(firstRow).getByRole('button', { name: /Inspect protected details/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Access denied/i);

    await user.selectOptions(screen.getByLabelText(/Simulated viewer role/i), 'admin_global');
    await user.click(within(firstRow).getByRole('button', { name: /Inspect protected details/i }));
    expect(screen.getByRole('status').textContent).toMatch(/Authorized view \(scoped_admin\)/i);

    const ackButtons = screen.getAllByRole('button', { name: /^Acknowledge$/i });
    await user.click(ackButtons[0]);
    expect(screen.getByRole('alert').textContent).toMatch(/Acknowledged inc_s28_water/i);

    await user.click(screen.getByRole('tab', { name: 'Assistive & Emergency Support' }));
    expect(screen.getByText(/Oxygen concentrators, ventilators, and suction units/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
    expect(screen.getByRole('link', { name: '1912' }).getAttribute('href')).toBe('tel:1912');
  });
});
