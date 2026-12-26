// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import PdsWeighingScaleTrackerPage from './PdsWeighingScaleTrackerPage.jsx';
import { setCurrentActor } from '../services/accessControl.js';

describe('PdsWeighingScaleTrackerPage (#6122)', () => {
  beforeEach(() => {
    localStorage.clear();
    setCurrentActor(null);
  });

  afterEach(() => {
    cleanup();
    setCurrentActor(null);
    vi.restoreAllMocks();
  });

  it('renders disclaimer, progress bar, required vs optional labels, and advisory weight check', () => {
    render(<PdsWeighingScaleTrackerPage />);

    expect(screen.getByRole('note', { name: /Independent platform disclaimer/i })).toBeTruthy();
    expect(screen.getByText(/Not a Government Authority/i)).toBeTruthy();
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.getAllByText('Required').length).toBeGreaterThanOrEqual(5);
    expect(screen.getAllByText('Optional').length).toBeGreaterThanOrEqual(3);

    fireEvent.change(screen.getByLabelText(/Printed receipt weight/i), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText(/Observed scale display/i), { target: { value: '4.8' } });
    expect(screen.getByText(/0.2 kg lower than the receipt weight/i)).toBeTruthy();

    // Update progress by checking a required item
    const checkbox = screen.getByLabelText(/State\/UT, district, and general area/i);
    fireEvent.click(checkbox);
    expect(screen.getByText(/1 of 5 required items reviewed/i)).toBeTruthy();
  });

  it('supports keyboard navigation across tabs and separates jurisdiction tiers with freshness flags', () => {
    render(<PdsWeighingScaleTrackerPage />);

    const tab1 = screen.getByRole('tab', { name: /1\. Scale & Receipt Check/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });

    const tab2 = screen.getByRole('tab', { name: /2\. Authorities & Rules/i });
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    // All 5 jurisdiction tiers render separately
    expect(screen.getByRole('region', { name: /National \/ Central sources/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /State \/ UT sources/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /District sources/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /Municipal \/ Local Body sources/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /Agency \/ Technical Body sources/i })).toBeTruthy();

    // Explicit stale/conflicting/unavailable/incomplete badges shown
    expect(screen.getAllByText(/Stale — review due/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Conflicting guidance/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Source unavailable/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Incomplete metadata/i).length).toBeGreaterThanOrEqual(1);

    // Filter to empty state and reset
    fireEvent.change(screen.getByLabelText(/Search rules or authorities/i), { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText(/No published sources match your current filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getByRole('region', { name: /National \/ Central sources/i })).toBeTruthy();
  });

  it('distinguishes user-entered chronology notes, blocks PII/duplicates, and enforces summary review gate', () => {
    render(<PdsWeighingScaleTrackerPage />);

    fireEvent.click(screen.getByRole('tab', { name: /3\. Evidence & Chronology/i }));

    fireEvent.change(screen.getByLabelText(/Event date/i), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText(/Short event title/i), { target: { value: 'Saved receipt copy' } });
    fireEvent.change(screen.getByLabelText(/Factual observation/i), { target: { value: 'Observed 4.8 kg vs 5 kg receipt.' } });
    fireEvent.click(screen.getByRole('button', { name: /Add user-entered note/i }));

    expect(screen.getByText(/User-entered — not official status/i)).toBeTruthy();

    // Duplicate blocked
    fireEvent.change(screen.getByLabelText(/Event date/i), { target: { value: '2026-12-20' } });
    fireEvent.change(screen.getByLabelText(/Short event title/i), { target: { value: 'Saved receipt copy' } });
    fireEvent.change(screen.getByLabelText(/Factual observation/i), { target: { value: 'Observed 4.8 kg vs 5 kg receipt.' } });
    fireEvent.click(screen.getByRole('button', { name: /Add user-entered note/i }));
    expect(screen.getByText(/Duplicate entry detected/i)).toBeTruthy();

    // Go to Summary tab and confirm review gate blocks copy until checked
    fireEvent.click(screen.getByRole('tab', { name: /4\. Glossary & Print Summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Copy reviewed summary/i }));
    expect(screen.getByText(/Confirm you reviewed the summary/i)).toBeTruthy();
    expect(screen.getByText(/Verification Mark \/ Stamp/i)).toBeTruthy();
  });

  it('shows loading, error retry, and enforces reviewer permission boundary on Tab 5', () => {
    const { rerender } = render(<PdsWeighingScaleTrackerPage initialLoading />);
    expect(screen.getByText(/Loading published weighing-scale rules/i)).toBeTruthy();

    rerender(<PdsWeighingScaleTrackerPage initialError="Simulated network failure" />);
    expect(screen.getByText(/Simulated network failure/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /5\. Public Record Review/i }));
    expect(screen.getByText(/require maintainer\/admin permission/i)).toBeTruthy();

    cleanup();
    setCurrentActor({ id: 'adm-1', role: 'admin' });
    render(<PdsWeighingScaleTrackerPage initialTab="review" />);
    expect(screen.getAllByRole('button', { name: /Approve verified/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Verified/i)).toBeTruthy();
  });
});
