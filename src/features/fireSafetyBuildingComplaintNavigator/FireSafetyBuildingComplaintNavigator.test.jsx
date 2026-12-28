// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FireSafetyBuildingComplaintNavigator from './FireSafetyBuildingComplaintNavigator.jsx';

afterEach(() => {
  cleanup();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <FireSafetyBuildingComplaintNavigator referenceDate="2026-12-29" {...props} />
    </MemoryRouter>,
  );
}

describe('FireSafetyBuildingComplaintNavigator UI & accessibility', () => {
  it('prioritizes emergency 101/112 banner and activates urgent alert on symptom check', () => {
    renderNavigator();
    expect(screen.getByRole('link', { name: /Call 101/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Call 112/i })).toBeTruthy();
    expect(screen.getAllByText(/never declares a building safe or unsafe/i).length).toBeGreaterThanOrEqual(1);

    const smokeCheckbox = screen.getByLabelText(/Active flames, heavy smoke/i);
    fireEvent.click(smokeCheckbox);
    expect(screen.getByText(/URGENT: Active hazard selected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear emergency selection/i }));
    expect(screen.queryByText(/URGENT: Active hazard selected/i)).toBeNull();
  });

  it('supports jurisdiction-aware routing and transparent missing/conflicting states', () => {
    renderNavigator();
    const select = screen.getByLabelText(/State \/ UT \/ Special Jurisdiction/i);

    fireEvent.change(select, { target: { value: 'uttar_pradesh' } });
    expect(screen.getByText(/INCOMPLETE_SOURCE/)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'cantonment_area' } });
    expect(screen.getByText(/CONFLICTING_JURISDICTION/)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'other_unlisted' } });
    expect(screen.getByText(/UNAVAILABLE_LOCAL_RULE/)).toBeTruthy();
  });

  it('supports keyboard ARIA tab switching and language toggle', () => {
    renderNavigator();
    const navTab = screen.getByRole('tab', { name: 'Navigator' });
    navTab.focus();
    fireEvent.keyDown(navTab, { key: 'ArrowRight' });
    const renewalTab = screen.getByRole('tab', { name: 'Renewal & Inspection' });
    expect(renewalTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { level: 3, name: 'Fee schedule' })).toBeTruthy();

    fireEvent.keyDown(renewalTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Glossary' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('अग्नि सुरक्षा');
  });

  it('validates observation form errors and renders redacted success state', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: 'Report Hazard' }));
    fireEvent.click(screen.getByRole('button', { name: /Validate & prepare local memo/i }));
    expect(screen.getByText(/at least 3 characters/i)).toBeTruthy();
    expect(screen.getByText(/Write at least 20 characters describing only observable facts/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Public building name/i), {
      target: { value: 'City Market Block C' },
    });
    fireEvent.change(screen.getByLabelText(/Observable facts/i), {
      target: { value: 'Rear staircase door appeared chained shut at 4pm; contact 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & prepare local memo/i }));

    expect(screen.getByText(/Local observation memo ready/i)).toBeTruthy();
    expect(screen.getByText(/REDACTED_PHONE/)).toBeTruthy();
  });

  it('shows accessible loading, empty, and error states with retry recovery', () => {
    renderNavigator();
    const previewSelect = screen.getByLabelText(/View state preview/i);

    fireEvent.change(previewSelect, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading fire safety reference catalog/i)).toBeTruthy();

    fireEvent.change(previewSelect, { target: { value: 'empty' } });
    expect(screen.getByText(/No matching guidance selected/i)).toBeTruthy();

    fireEvent.change(previewSelect, { target: { value: 'error' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('tab', { name: 'Navigator' })).toBeTruthy();
  });

  it('updates checklist readiness progress and validates source-update drafts', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: 'Evidence Checklist' }));
    const progress = screen.getByRole('progressbar');
    expect(progress.getAttribute('aria-valuenow')).toBe('0');
    const firstCheck = screen.getAllByRole('checkbox').find((el) =>
      el.closest('.fsbn-checklist'),
    );
    fireEvent.click(firstCheck);
    expect(Number(progress.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Update Source' }));
    fireEvent.change(screen.getByLabelText(/State \/ district/i), { target: { value: 'Delhi NCT' } });
    fireEvent.change(screen.getByLabelText(/Official \.gov\.in/i), { target: { value: 'https://dfs.delhigovt.nic.in/' } });
    fireEvent.change(screen.getByLabelText(/Factual update summary/i), {
      target: { value: 'Verified updated circular path on Delhi Fire Service website.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local unsent draft/i }));
    expect(screen.getByText(/Local unsent draft generated/i)).toBeTruthy();
  });
});
