// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FisheriesSchemeLeaseNavigator from './FisheriesSchemeLeaseNavigator.jsx';
import { clearMemoryFallbackForTests } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearMemoryFallbackForTests();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <FisheriesSchemeLeaseNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('FisheriesSchemeLeaseNavigator UI & accessibility', () => {
  it('renders clear disclaimer, single h1, skip link, and jurisdiction authority details', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Skip to navigator workspace/i)).toBeTruthy();
    expect(screen.getByText(/does/i)).toBeTruthy();
    expect(screen.getByText(/synthetic non-PII data/i)).toBeTruthy();

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'wb' } });
    expect(screen.getByText(/\[STALE\]/i)).toBeTruthy();
    expect(screen.getAllByText(/BL&LRO/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    renderNavigator();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');
  });

  it('filters schemes and displays a useful empty state with clear button', () => {
    renderNavigator();
    const search = screen.getByLabelText(/Search Schemes/i);
    fireEvent.change(search, { target: { value: 'no-matching-scheme-xyz' } });
    expect(screen.getByText(/No matching fisheries schemes/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: /National Fisheries Digital Platform \(NFDP\) Beneficiary Registration/i,
      }),
    ).toBeTruthy();
  });

  it('surfaces illustrative lease notices, suppressed unavailable links, and stale/missing-date badges', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Pond Lease Notices/i }));
    expect(screen.getByText(/not live tenders/i)).toBeTruthy();
    expect(screen.getAllByText('[ILLUSTRATIVE]').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    expect(screen.getByText('[STALE]')).toBeTruthy();
    expect(screen.getByText('[UNAVAILABLE]')).toBeTruthy();
    expect(screen.getByText('[CONFLICTING]')).toBeTruthy();
    expect(screen.getByText('[MISSING-DATE]')).toBeTruthy();
    expect(screen.getByText(/Unavailable — link disabled/i)).toBeTruthy();
  });

  it('updates district checklist progress and validates local draft forms with privacy redaction', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Stages/i }));
    const progressBar = screen.getByRole('progressbar', { name: /Document readiness progress/i });
    expect(progressBar.getAttribute('aria-valuenow')).toBe('0');

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(Number(progressBar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /My Local Drafts/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Local Draft/i }));
    expect(screen.getByText(/at least 4 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Draft Title/i), {
      target: { value: 'Block tank application check' },
    });
    fireEvent.change(screen.getByLabelText(/Notice \/ App Reference/i), {
      target: { value: 'NOTICE-2026-8899Z' },
    });
    fireEvent.change(screen.getByLabelText(/Preparation Notes/i), {
      target: { value: 'Do not keep phone 9876543210 or Aadhaar 1234 5678 9012' },
    });
    expect(screen.getByText(/Privacy protection triggered/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Local Draft/i }));
    const savedHeading = screen.getByText(/Block tank application check/i);
    const card = savedHeading.closest('article');
    expect(within(card).getByText('[MASKED_REF:**9Z]')).toBeTruthy();
    expect(within(card).queryByText('9876543210')).toBeNull();
    expect(within(card).queryByText('1234 5678 9012')).toBeNull();
  });

  it('toggles compact low-bandwidth mode cleanly', () => {
    renderNavigator();
    const toggle = screen.getByRole('button', { name: /Compact \/ Low-Bandwidth View/i });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });
});
