// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RuralLandBoundaryDemarcationNavigator from './RuralLandBoundaryDemarcationNavigator.jsx';
import { resetMemoryFallbackForTests, STORAGE_KEY } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <RuralLandBoundaryDemarcationNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('RuralLandBoundaryDemarcationNavigator', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders safeguard banner, title disclaimer, and switches jurisdictions transparently', () => {
    renderNavigator();
    expect(screen.getByText(/Not a title determination or government portal/i)).toBeTruthy();
    expect(screen.getByText(/Hadbandi \/ Seemankan \(Paimaish\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByText(/Detailed state rules are not catalogued/i)).toBeTruthy();
    expect(screen.getByText(/0 verified statutory timeline/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all five steps', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. Office Routing/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Survey Records & Official Sources/i })).toBeTruthy();

    const recordsTab = screen.getByRole('tab', { name: /2\. Records & Sources/i });
    fireEvent.keyDown(recordsTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Local Case Log & Redacted Export/i })).toBeTruthy();
  });

  it('shows empty state when source filter finds no matches and allows reset', () => {
    renderNavigator({ initialTab: 'records' });
    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'nonexistent-xyz-portal' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/UP Bhulekh/i)).toBeTruthy();
  });

  it('validates timeline trigger date and computes illustrative date for verified UP appeal', () => {
    renderNavigator({ initialTab: 'objections', initialStateCode: 'UP' });
    const input = screen.getByLabelText(/Optional notice \/ order/i);
    fireEvent.change(input, { target: { value: '2026-02-31' } });
    expect(screen.getByText(/valid calendar date/i)).toBeTruthy();

    fireEvent.change(input, { target: { value: '2026-12-01' } });
    expect(screen.getByText(/Illustrative date: 2026-12-31/i)).toBeTruthy();
  });

  it('validates, redacts, saves locally, and clears entries in the local log', () => {
    renderNavigator({ initialTab: 'log' });
    fireEvent.click(screen.getByRole('button', { name: /Save Note Locally/i }));
    expect(screen.getByText(/Enter a non-identifying parcel alias/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Non-identifying parcel alias/i), {
      target: { value: 'East Plot Alpha' },
    });
    fireEvent.change(screen.getByLabelText(/Factual notes/i), {
      target: { value: 'Contact 9876543210 owner: Test Person' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Note Locally/i }));
    expect(screen.getByText(/automatic privacy redaction/i)).toBeTruthy();
    expect(screen.getByText('East Plot Alpha')).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('East Plot Alpha');
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Clear Local Data/i }));
    expect(screen.getByText(/No local notes yet/i)).toBeTruthy();
  });

  it('supports loading, error/retry, offline notice, and Hindi language toggle', () => {
    const { unmount } = renderNavigator({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading boundary demarcation guide/i)).toBeTruthy();
    unmount();

    renderNavigator({ simulateLoadError: true, simulateOffline: true });
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    expect(screen.getByText(/Could not initialize navigator/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /State Revenue-Office Routing/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Select language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByText(/ग्रामीण भूमि सीमांकन एवं सर्वेक्षण आपत्ति मार्गदर्शक/i)).toBeTruthy();
  });
});
