// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DistrictEmploymentExchangeVacancyAudit from './DistrictEmploymentExchangeVacancyAudit.jsx';
import { createInitialDataset } from './catalog.js';

afterEach(() => {
  cleanup();
});

function renderWorkspace() {
  return render(
    <MemoryRouter>
      <DistrictEmploymentExchangeVacancyAudit initialDataset={createInitialDataset()} />
    </MemoryRouter>,
  );
}

describe('DistrictEmploymentExchangeVacancyAudit interactive UI (#5617)', () => {
  it('supports searching timelines and preserving superseded notices by default', () => {
    renderWorkspace();
    expect(
      screen.getByText(/Initial Vacancy Publication — 20 Posts \(Superseded v1.0.0\)/i),
    ).toBeTruthy();

    const search = screen.getByLabelText(/Search notices & issuers/i);
    fireEvent.change(search, { target: { value: 'Pune' } });
    expect(
      screen.getByRole('heading', { name: /Pune District Transport Workshop/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: /Lucknow Municipal Water Works/i }),
    ).toBeNull();
  });

  it('switches tabs via keyboard, shows version diff table, and gates ingestion by role', () => {
    renderWorkspace();
    const timelinesTab = screen.getByRole('tab', { name: /Notice Timelines/i });
    timelinesTab.focus();
    fireEvent.keyDown(timelinesTab, { key: 'ArrowRight' });

    const compareTab = screen.getByRole('tab', { name: /Version Compare & Table/i });
    expect(compareTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/aggregateCounts\.vacancies/i)).toBeTruthy();

    fireEvent.keyDown(compareTab, { key: 'ArrowRight' });
    const ingestBtn = screen.getByRole('button', { name: /Validate & Ingest Batch/i });
    expect(ingestBtn.disabled).toBe(true);

    // Switch preview role to Editor and run superseding ingestion preset
    fireEvent.change(screen.getByLabelText(/Editorial Role Preview/i), {
      target: { value: 'editor' },
    });
    expect(ingestBtn.disabled).toBe(false);
    fireEvent.click(ingestBtn);
    expect(screen.getByText(/Batch Result:/i).parentElement.textContent).toContain(
      '1 superseded',
    );
  });

  it('keeps submitted observations separate and redacts embedded personal data', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Submit Observation/i }));

    fireEvent.change(screen.getByLabelText(/Describe the discrepancy/i), {
      target: { value: 'Employer sheet disagrees on seats; contact test@example.org for copy.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue Observation for Editorial Review/i }));
    expect(screen.getByText(/Sensitive patterns detected and automatically redacted/i)).toBeTruthy();
    expect(screen.getByText(/strictly separate from authority-published notices/i)).toBeTruthy();

    // Open Editorial Review Queue and verify redacted item appears separately
    fireEvent.click(screen.getByRole('tab', { name: /Editorial Review Queue/i }));
    expect(screen.getAllByText(/User-Submitted \(Unverified\)/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/test@example\.org/i)).toBeNull();
  });
});
