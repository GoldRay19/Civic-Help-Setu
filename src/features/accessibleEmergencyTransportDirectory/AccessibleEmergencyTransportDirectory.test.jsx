// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AccessibleEmergencyTransportDirectory from './AccessibleEmergencyTransportDirectory.jsx';

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <AccessibleEmergencyTransportDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('AccessibleEmergencyTransportDirectory UI', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders non-dispatch disclaimer, incomplete data warnings, stale linked source, and unavailable provider card', () => {
    renderDirectory();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/cannot dispatch vehicles/i)).toBeTruthy();
    expect(screen.getAllByText(/Incomplete accessibility data — not published:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Stale linked source:/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Provider unavailable:/i)).toBeTruthy();
    expect(screen.getByText(/Source conflict detected:/i)).toBeTruthy();
  });

  it('filters listings, hides unavailable providers, shows empty state, and resets cleanly', () => {
    renderDirectory();
    fireEvent.click(screen.getByLabelText(/Hide unavailable providers/i));
    expect(screen.queryByText(/Provider unavailable:/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Search transport & support/i), {
      target: { value: 'zzzz-no-such-route' },
    });
    expect(screen.getByText(/No transport records match your filters/i)).toBeTruthy();

    const clearButtons = screen.getAllByRole('button', { name: /Clear all filters/i });
    expect(clearButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(clearButtons[clearButtons.length - 1]);
    expect(screen.getByText(/District Accessible Evacuation Shuttle Desk/i)).toBeTruthy();
  });

  it('renders loading, unavailable-source, and error states with official fallbacks and retry', () => {
    renderDirectory();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing transport directory status/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    const unavailAlert = screen.getByRole('alert');
    expect(unavailAlert.textContent).toContain('SOURCE_UNAVAILABLE');
    expect(within(unavailAlert).getByRole('link', { name: /SACHET/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview error/i }));
    expect(screen.getByRole('alert').textContent).toContain('DIRECTORY_LOAD_ERROR');

    fireEvent.click(screen.getByRole('button', { name: /Retry loading directory/i }));
    expect(screen.getByText(/District Accessible Evacuation Shuttle Desk/i)).toBeTruthy();
  });

  it('supports keyboard arrow navigation across tabs, checklist progress, text-first view, and official sources table', () => {
    renderDirectory();
    const dirTab = screen.getByRole('tab', { name: /Directory & Filters/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });

    const checklistTab = screen.getByRole('tab', { name: /Request-Prep Checklist/i });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByLabelText(/Preferred communication mode/i));
    expect(screen.getByText(/Completed:/i).textContent).toContain('1');
    fireEvent.change(screen.getByLabelText(/Preferred language:/i), {
      target: { value: 'ml' },
    });
    expect(screen.getByText(/Preferred language: ml/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Text-First & Languages/i }));
    expect(screen.getByText(/Language support coverage/i)).toBeTruthy();
    expect(screen.getByText(/Plain-text snapshot of all listings/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    expect(screen.getByText(/Archived Inclusive Evacuation Reference/i)).toBeTruthy();
    expect(
      screen.getAllByText(/National \(India\)/i, { selector: 'td' }).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('validates public barrier draft, blocks precise location, redacts disability status, and never claims submission', () => {
    renderDirectory();
    fireEvent.click(screen.getByRole('tab', { name: /Public Barrier Draft/i }));

    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local draft/i }));
    expect(screen.getByText(/Select a barrier category/i)).toBeTruthy();
    expect(screen.getByLabelText(/Broad ward or public hub label/i).getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(screen.getByLabelText(/Broad ward or public hub label/i), {
      target: { value: 'Flat 302, pin 756001' },
    });
    expect(screen.getByText(/remove house\/flat numbers/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Describe the infrastructure or notice gap/i), {
      target: { value: 'Ramp blocked; I am deaf and phone is 9876543210.' },
    });
    expect(screen.getByText(/Personal disability-status text was detected/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Barrier or update category/i), {
      target: { value: 'ramp_access' },
    });
    fireEvent.change(screen.getByLabelText(/Broad ward or public hub label/i), {
      target: { value: 'Ward 4 transit junction' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this public barrier note excludes/i));
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local draft/i }));

    expect(screen.getAllByText(/NOT_SUBMITTED_LOCAL_ONLY/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Prepared local drafts \(1\)/i)).toBeTruthy();
    expect(screen.queryByText(/I am deaf/i)).toBeNull();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Delete draft/i }));
    expect(screen.getByText(/Prepared local drafts \(0\)/i)).toBeTruthy();
  });
});
