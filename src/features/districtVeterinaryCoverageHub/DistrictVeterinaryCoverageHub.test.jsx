// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DistrictVeterinaryCoverageHub from './DistrictVeterinaryCoverageHub.jsx';
import { clearHubState } from './storage.js';

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <DistrictVeterinaryCoverageHub workspaceKey="test-5457" {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearHubState('test-5457');
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('DistrictVeterinaryCoverageHub interactive workflows (#5457)', () => {
  it('supports accessible multi-facet filtering, empty state, and filter reset', () => {
    renderHub();
    const panel = screen.getByRole('tabpanel');

    fireEvent.change(within(panel).getByLabelText('Category'), { target: { value: 'mobile_camp' } });
    expect(within(panel).getByText(/Kerala Mobile Veterinary Units/)).toBeTruthy();
    expect(within(panel).queryByText(/Sakalo, Ambikapur/)).toBeNull();

    fireEvent.change(within(panel).getByLabelText('Search records'), {
      target: { value: 'no-such-camp-xyz' },
    });
    expect(within(panel).getByText('No matching public records found')).toBeTruthy();

    fireEvent.click(within(panel).getByRole('button', { name: 'Clear all filters' }));
    expect(within(panel).getByText(/Sakalo, Ambikapur/)).toBeTruthy();
  });

  it('supports loading, error with retry, and unavailable-source states', () => {
    renderHub();
    const panel = screen.getByRole('tabpanel');
    const selector = within(panel).getByLabelText('Official source connection state');

    fireEvent.change(selector, { target: { value: 'loading' } });
    expect(within(panel).getByText(/Loading official veterinary coverage records/)).toBeTruthy();

    fireEvent.change(selector, { target: { value: 'error' } });
    expect(within(panel).getByText(/Unable to reach official source status/)).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'Retry source snapshot' }));
    expect(within(panel).getByText(/Sakalo, Ambikapur/)).toBeTruthy();

    fireEvent.change(selector, { target: { value: 'unavailable' } });
    expect(within(panel).getByText(/Live source unavailable:/)).toBeTruthy();
  });

  it('supports keyboard tab navigation across sections', () => {
    renderHub();
    const firstTab = screen.getByRole('tab', { name: 'Official Records & Notices' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: 'Process Stages & Checklist' });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: 'Corrections & Reporting' });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates checklist progress and triggers print cleanly', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderHub();

    fireEvent.click(screen.getByRole('tab', { name: 'Process Stages & Checklist' }));
    const checkbox = screen.getByLabelText(/Identified animal species, village\/ward/);
    fireEvent.click(checkbox);
    expect(screen.getByText(/1 of 8 complete \(13%\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Print checklist' }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it('masks acknowledgement references, warns on PII, and clears local workspace data', () => {
    renderHub();
    fireEvent.click(screen.getByRole('tab', { name: 'Private Notes & Acknowledgements' }));

    fireEvent.change(screen.getByLabelText(/Official acknowledgement reference/), {
      target: { value: 'AHD/CAMP/2026/4321' },
    });
    fireEvent.change(screen.getByLabelText(/Responsible office/), {
      target: { value: 'District Veterinary Centre' },
    });
    fireEvent.change(screen.getByLabelText(/Official channel used/), {
      target: { value: 'Desk otp=7788' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add masked reference' }));

    expect(screen.getByText('AHD/***/***/***321')).toBeTruthy();
    expect(screen.getByText(/Sensitive pattern detected/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Personal note/), {
      target: { value: 'Aadhaar 1234 5678 9012' },
    });
    expect(screen.getByText(/Sensitive data detected \(aadhaar\)/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all local workspace data' }));
    expect(screen.queryByText('AHD/***/***/***321')).toBeNull();
  });

  it('keeps community observations isolated as unverified and supports correction drafts', () => {
    renderHub();
    fireEvent.click(screen.getByRole('tab', { name: 'Community Observations (Unverified)' }));

    fireEvent.change(screen.getByLabelText('Locality / district'), {
      target: { value: 'Kollam · Block 2' },
    });
    fireEvent.change(screen.getByLabelText(/Factual observation summary/), {
      target: { value: 'Notice board looked outdated, possible fraud' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save unverified observation draft' }));

    expect(screen.getByText(/Unverified local draft/)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Describe observable service facts');

    fireEvent.click(screen.getByRole('tab', { name: 'Corrections & Reporting' }));
    fireEvent.change(screen.getByLabelText('What needs correction?'), {
      target: { value: 'Kerala PDF link failed with timeout.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create correction draft' }));
    expect(screen.getByText('Kerala PDF link failed with timeout.')).toBeTruthy();
  });
});
