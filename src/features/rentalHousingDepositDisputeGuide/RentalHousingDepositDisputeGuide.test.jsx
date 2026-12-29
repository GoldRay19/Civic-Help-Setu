// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RentalHousingDepositDisputeGuide from './RentalHousingDepositDisputeGuide.jsx';
import { clearGuideState } from './storage.js';

afterEach(() => {
  cleanup();
  clearGuideState();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <RentalHousingDepositDisputeGuide {...props} />
    </MemoryRouter>
  );
}

describe('RentalHousingDepositDisputeGuide', () => {
  it('renders safeguards, jurisdiction router, and switches state law details', () => {
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Rental Housing Deposit Dispute and Tenant Grievance Guide/i
    );
    expect(screen.getByText(/not a government portal/i)).toBeTruthy();

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'west_bengal' } });
    expect(screen.getAllByText(/West Bengal Premises Tenancy Act/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/re-verification/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText(/Essential services/i));
    expect(screen.getByRole('alert').textContent).toMatch(/Urgent safeguard reminder/i);
  });

  it('supports keyboard tab navigation across sections', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Route/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /2\. Deduction Ledger/i }).getAttribute('aria-selected')
    ).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Deduction Ledger/i }), {
      key: 'End',
    });
    expect(screen.getByRole('tab', { name: /9\. Glossary/i }).getAttribute('aria-selected')).toBe(
      'true'
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /9\. Glossary/i }), { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates deduction inputs, adds/removes items, and shows empty state', () => {
    renderGuide({ initialTab: 'deductions' });
    expect(screen.getByText(/No deductions logged yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add deduction item/i }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Total security deposit paid/i), {
      target: { value: '50000' },
    });
    fireEvent.change(screen.getByLabelText(/Deduction description/i), {
      target: { value: 'Scuffed wall paint' },
    });
    fireEvent.change(screen.getByLabelText(/Amount claimed/i), {
      target: { value: '7500' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add deduction item/i }));

    expect(screen.getByText(/Scuffed wall paint/i)).toBeTruthy();
    expect(screen.getByText(/Normal wear & tear is commonly contested/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    expect(screen.getByText(/No deductions logged yet/i)).toBeTruthy();
  });

  it('redacts sensitive data in grievance draft preview and clears all local data', () => {
    renderGuide({ initialTab: 'evidence' });
    fireEvent.change(screen.getByLabelText(/Short factual summary/i), {
      target: { value: 'Call 9876543210 or mail foo@bar.com' },
    });
    const preview = screen.getByLabelText(/Generated grievance draft preview/i);
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('foo@bar.com');
    expect(preview.textContent).toContain('DRAFT ONLY — NOT SUBMITTED');

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(screen.getByText(/All local entries and saved preferences were cleared/i)).toBeTruthy();
  });

  it('supports loading and error-with-retry view states', () => {
    renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading tenancy guide/i)).toBeTruthy();
    cleanup();

    renderGuide({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to load workspace state/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Jurisdiction & Dispute Routing/i })).toBeTruthy();
  });
});
