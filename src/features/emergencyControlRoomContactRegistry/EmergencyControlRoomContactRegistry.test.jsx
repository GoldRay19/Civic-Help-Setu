// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyControlRoomContactRegistry from './EmergencyControlRoomContactRegistry.jsx';
import { clearReviewQueue } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyControlRoomContactRegistry {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearReviewQueue();
});

afterEach(() => {
  cleanup();
  clearReviewQueue();
});

describe('EmergencyControlRoomContactRegistry UI', () => {
  it('renders prominent official fallback channels and stale-data warning', () => {
    renderWorkspace();
    expect(
      screen.getByRole('heading', {
        name: /Emergency Control Room Contact Registry/i,
      }),
    ).toBeTruthy();
    const fallback = screen.getByRole('region', {
      name: /Recognised official emergency channels/i,
    });
    expect(fallback).toBeTruthy();
    expect(within(fallback).getByRole('link', { name: '112' })).toBeTruthy();
    expect(within(fallback).getByRole('link', { name: '1070' })).toBeTruthy();
    expect(within(fallback).getByRole('link', { name: '1077' })).toBeTruthy();
    expect(screen.getByText(/Stale-data warning:/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation and inspects change and duplicate alerts', () => {
    renderWorkspace();
    const registryTab = screen.getByRole('tab', { name: /Registry & Filters/i });
    registryTab.focus();
    fireEvent.keyDown(registryTab, { key: 'ArrowRight' });
    const monitorTab = screen.getByRole('tab', {
      name: /Change & Duplicate Monitor/i,
    });
    expect(monitorTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/DEMO-1077-OLD/i)).toBeTruthy();
    expect(screen.getByText(/exact_office_key/i)).toBeTruthy();
  });

  it('shows empty state with clear-filters recovery when search matches nothing', () => {
    renderWorkspace();
    const searchInput = screen.getByLabelText(
      /Search office, jurisdiction, or channel/i,
    );
    fireEvent.change(searchInput, {
      target: { value: 'nonexistent-office-xyz-999' },
    });
    expect(
      screen.getByText(/No matching control-room contacts/i),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(
      screen.getByText(/National Emergency Response Support System/i),
    ).toBeTruthy();
  });

  it('keeps official fallback visible in loading, error, and unavailable-source states', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'Loading' }));
    expect(
      screen.getByText(/Loading control-room contact registry/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: '112' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Source unavailable' }));
    expect(
      screen.getByText(/Official source feed currently unavailable/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: '1077' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Error' }));
    expect(
      screen.getByText(/Unable to refresh emergency control-room registry/i),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: '112' })).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Return to cached registry/i }),
    );
    expect(screen.getByRole('tab', { name: /Registry & Filters/i })).toBeTruthy();
  });

  it('validates attestations, redacts staff data, saves local review, and withdraws obsolete contact', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Reviewer Workflow/i }));

    // Attempting submit without attestations shows inline validation errors.
    fireEvent.click(
      screen.getByRole('button', { name: /Save local review note/i }),
    );
    expect(
      screen.getByText(/Confirm that you did NOT test-call any emergency number/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/Confirm that no personal staff names, mobile numbers/i),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Control-room record/i), {
      target: { value: 'demo-dist-b-deoc-dup-2' },
    });
    fireEvent.change(screen.getByLabelText(/Review action/i), {
      target: { value: 'withdraw_obsolete' },
    });
    fireEvent.change(screen.getByLabelText(/Review summary/i), {
      target: {
        value:
          'Official notice closed duplicate line. Officer: Amit Rao 9876543210.',
      },
    });
    expect(screen.getByText(/Privacy redaction preview:/i)).toBeTruthy();

    fireEvent.click(
      screen.getByLabelText(/did NOT test-call any emergency number/i),
    );
    fireEvent.click(
      screen.getByLabelText(/no private staff names, personal phone numbers/i),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Save local review note/i }),
    );

    expect(
      screen.getByText(/Review note saved locally in this browser/i),
    ).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    // Applying withdrawal resolves duplicate locally!
    fireEvent.click(
      screen.getByRole('button', { name: /Apply withdrawal/i }),
    );
    fireEvent.click(
      screen.getByRole('tab', { name: /Change & Duplicate Monitor/i }),
    );
    expect(
      screen.getByText(/No duplicate active offices detected/i),
    ).toBeTruthy();
  });
});
