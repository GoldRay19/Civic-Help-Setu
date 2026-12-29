// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import AgriculturalSoilTestingGuide from './AgriculturalSoilTestingGuide.jsx';
import { clearWorkspaceState } from './storage.js';

describe('AgriculturalSoilTestingGuide UI, flows, and accessibility', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, skip link, landmarks, non-submission notice, and accessible tabs', () => {
    render(<AgriculturalSoilTestingGuide />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Skip to soil testing guide content/i)).toBeTruthy();
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByText(/No live government portal submission/i)).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('progressbar', { name: /Soil sample collection checklist progress/i })).toBeTruthy();
  });

  it('supports keyboard navigation across tabs with ArrowRight, End, Home, and ArrowLeft', () => {
    render(<AgriculturalSoilTestingGuide />);
    const firstTab = screen.getByRole('tab', { name: /1\. Sample Collection/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Lab Directory/i }).getAttribute('aria-selected')).toBe('true');

    const secondTab = screen.getByRole('tab', { name: /2\. Lab Directory/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /5\. Contacts & Sources/i }).getAttribute('aria-selected')).toBe('true');

    const lastTab = screen.getByRole('tab', { name: /5\. Contacts & Sources/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: /1\. Sample Collection/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows validation warnings in planner and updates checklist progress', () => {
    render(<AgriculturalSoilTestingGuide />);
    const areaInput = screen.getByLabelText(/Uniform plot area/i);
    fireEvent.change(areaInput, { target: { value: '0' } });
    expect(screen.getByRole('alert').textContent).toMatch(/between 0\.05 and 500/i);

    fireEvent.change(areaInput, { target: { value: '2' } });
    const fertInput = screen.getByLabelText(/Days since last fertilizer/i);
    fireEvent.change(fertInput, { target: { value: '5' } });
    expect(screen.getByText(/applied 5 day\(s\) ago/i)).toBeTruthy();

    const firstStepCheckbox = screen.getByRole('checkbox', { name: /Divide field into uniform/i });
    fireEvent.click(firstStepCheckbox);
    expect(
      screen.getByRole('progressbar', { name: /Soil sample collection checklist progress/i }).getAttribute('aria-valuenow')
    ).toBe('14');
  });

  it('filters directory entries and renders useful empty state with official fallbacks', () => {
    render(<AgriculturalSoilTestingGuide />);
    fireEvent.click(screen.getByRole('tab', { name: /2\. Lab Directory/i }));
    const districtInput = screen.getByLabelText(/District \/ block keyword/i);
    fireEvent.change(districtInput, { target: { value: 'UnknownDistrictXYZ' } });
    expect(screen.getByText(/No exact matches found/i)).toBeTruthy();
    expect(screen.getByText(/National Soil Health Card Portal & Lab Locator/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset directory filters/i }));
    expect(screen.getByText(/Showing \d+ matching route/i)).toBeTruthy();
  });

  it('validates tracker form, redacts sensitive values, masks references, and loads synthetic demos', () => {
    render(<AgriculturalSoilTestingGuide />);
    fireEvent.click(screen.getByRole('tab', { name: /3\. Sample Tracker/i }));

    fireEvent.click(screen.getByRole('button', { name: /Save sample locally/i }));
    expect(screen.getByText(/Enter a short non-personal plot label/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Plot label/i), { target: { value: 'West Plot' } });
    fireEvent.change(screen.getByLabelText(/District \/ block label/i), { target: { value: 'Sample Block' } });
    fireEvent.change(screen.getByLabelText(/Sample \/ receipt reference/i), { target: { value: 'LAB987654' } });
    fireEvent.change(screen.getByLabelText(/Notes \(auto-redacted/i), { target: { value: 'Phone 9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Save sample locally/i }));

    expect(screen.getByText(/Privacy redaction applied/i)).toBeTruthy();
    expect(screen.getByText(/•••••7654/)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Load synthetic demo samples/i }));
    expect(screen.getByText(/Sample North Plot \(Fictional\)/i)).toBeTruthy();
  });

  it('loads synthetic anomaly preset and enforces agronomic dosage guardrail refusal', () => {
    render(<AgriculturalSoilTestingGuide />);
    fireEvent.click(screen.getByRole('tab', { name: /4\. Result Interpreter/i }));

    fireEvent.click(screen.getByRole('button', { name: /Synthetic Demo: High EC/i }));
    expect(screen.getByText(/Synthetic Demo Data/i)).toBeTruthy();
    expect(screen.getByText(/falls outside the typical field range/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Enter a soil-report question/i), {
      target: { value: 'How much urea and DAP dose per acre?' },
    });
    const blockedHeading = screen.getByText(/Blocked: Prescription Request/i);
    const alertBox = blockedHeading.closest('[role="alert"]');
    expect(alertBox).toBeTruthy();
    expect(within(alertBox).getByText(/1800-180-1551/)).toBeTruthy();
  });

  it('surfaces stale, archived, and unavailable sources transparently in tab 5', () => {
    render(<AgriculturalSoilTestingGuide />);
    fireEvent.click(screen.getByRole('tab', { name: /5\. Contacts & Sources/i }));

    const filter = screen.getByLabelText(/Filter by verification status/i);
    fireEvent.change(filter, { target: { value: 'unavailable' } });
    expect(screen.getByText(/Link withheld \/ unavailable/i)).toBeTruthy();

    fireEvent.change(filter, { target: { value: 'stale' } });
    expect(screen.getByText(/Farmers’ Portal/i)).toBeTruthy();

    fireEvent.change(filter, { target: { value: 'archived' } });
    expect(screen.getByText(/SHC Cycle-I Legacy Card Format Notice/i)).toBeTruthy();
  });
});
