// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import LandRecordsMutationRevenueAppealWorkflow from './LandRecordsMutationRevenueAppealWorkflow.jsx';
import { clearLocalDraft } from './storage.js';

describe('LandRecordsMutationRevenueAppealWorkflow UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearLocalDraft();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-affiliation banner, and mutation vs title boundary', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government portal/i)).toBeTruthy();
    expect(screen.getByText(/Mutation is NOT legal title adjudication/i)).toBeTruthy();
  });

  it('updates terminology and advisory when state, trigger, and posture change', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'MH' },
    });
    fireEvent.change(screen.getByLabelText(/Mutation Trigger/i), {
      target: { value: 'will_or_decree' },
    });
    fireEvent.change(screen.getByLabelText(/Current Case Posture/i), {
      target: { value: 'title_or_will_disputed' },
    });

    expect(screen.getByText(/Civil Court title route applies/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /2\. Records & Hierarchy/i }));
    expect(screen.getAllByText(/Ferfar/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/7\/12 \(Satbara\)/i)).toBeTruthy();
  });

  it('supports keyboard arrow navigation across workflow tabs', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);
    const firstTab = screen.getByRole('tab', { name: /1\. Setup & Scope/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Records & Hierarchy/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows validation error for invalid anchor date and calculates verified dates when valid', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'MP' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /4\. Objection & Timeline/i }));

    const dateInput = screen.getByLabelText(/Optional anchor date/i);
    fireEvent.change(dateInput, { target: { value: '2026-02-30' } });
    expect(screen.getByRole('alert').textContent).toMatch(/valid calendar date/i);

    fireEvent.change(dateInput, { target: { value: '2026-12-01' } });
    expect(screen.getByText(/2027-01-15/)).toBeTruthy();
  });

  it('handles empty state, validation, privacy redaction warning, save, and reset on Local Notes tab', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);
    fireEvent.click(screen.getByRole('tab', { name: /7\. Local Notes & Export/i }));

    expect(screen.getByText(/No local notes saved yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local redacted note/i }));
    expect(screen.getByText(/Enter a short non-personal label/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short Note Label/i), {
      target: { value: 'Hearing prep check' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Note/i), {
      target: { value: 'Confirm notice; do not store 9876543210' },
    });

    expect(screen.getByText(/Privacy shield active/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save local redacted note/i }));

    expect(screen.getByText('Hearing prep check')).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Reset all local data/i }));
    expect(screen.getByText(/No local notes saved yet/i)).toBeTruthy();
  });

  it('discloses unavailable rules transparently for OTHER fallback state', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByText(/Limited jurisdiction coverage selected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Objection & Timeline/i }));
    expect(screen.getAllByText(/Unavailable/i).length).toBeGreaterThan(0);
  });

  it('shows accessible loading state when refreshing catalog freshness', () => {
    render(<LandRecordsMutationRevenueAppealWorkflow />);
    const btn = screen.getByRole('button', { name: /Verify freshness/i });
    fireEvent.click(btn);
    expect(screen.getByText(/Checking verified catalog entries/i)).toBeTruthy();
  });
});
