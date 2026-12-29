// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DrainageOutfallPollutionNavigator from './DrainageOutfallPollutionNavigator.jsx';

describe('DrainageOutfallPollutionNavigator UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-submission disclaimer, and accessible tablist with keyboard navigation', () => {
    const { container } = render(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator />
      </MemoryRouter>,
    );

    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/does NOT submit complaints/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. Route & Authorities/i });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Escalation Map/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Inter-agency escalation dependencies/i })).toBeTruthy();

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /5\. Sources & Status/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates state routing dynamically and reflects Water Amendment Act 2024 status', () => {
    render(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator />
      </MemoryRouter>,
    );

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'HP' } });
    expect(screen.getByText(/Direct \(Art\. 252 \/ UT\)/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'OTHER' } });
    expect(screen.getByText(/Using national fallback/i)).toBeTruthy();
  });

  it('unlocks dependent escalation steps when prerequisites are checked locally', () => {
    render(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator initialTab="escalation" />
      </MemoryRouter>,
    );

    expect(screen.getByText('0/7')).toBeTruthy();
    const step1 = screen.getByLabelText(/Stage 1: Safe Public-Vantage Documentation/i);
    fireEvent.click(step1);
    expect(screen.getByText('1/7')).toBeTruthy();
    expect(screen.getAllByText(/^Ready$/i).length).toBeGreaterThanOrEqual(2);
  });

  it('shows validation errors, redacts PII on save, loads synthetic samples, and generates draft', () => {
    render(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator initialTab="cases" />
      </MemoryRouter>,
    );

    // Empty state is visible initially
    expect(screen.getByText(/No local case entries match/i)).toBeTruthy();

    // Submitting blank form triggers inline validation errors
    fireEvent.click(screen.getByRole('button', { name: /Save local case note/i }));
    expect(screen.getByText(/at least 5 characters/i)).toBeTruthy();

    // Fill valid entry containing a phone number to confirm automatic redaction
    fireEvent.change(screen.getByLabelText(/Short Outfall Label/i), {
      target: { value: 'North Nullah Culvert Foam' },
    });
    fireEvent.change(screen.getByLabelText(/Public Landmark/i), {
      target: { value: 'Public footpath near North Bridge' },
    });
    fireEvent.change(screen.getByLabelText(/Safe Public-Vantage Observation Summary/i), {
      target: { value: 'Heavy white foam observed at 08:00 IST. Phone 9876543210.' },
    });
    fireEvent.change(screen.getByLabelText(/Masked External Reference/i), {
      target: { value: 'ULB-***19' },
    });

    expect(screen.getByText(/Sensitive text detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save local case note/i }));

    expect(screen.getByText(/automatically redacting 1 sensitive item/i)).toBeTruthy();
    expect(screen.getByText(/DRAFT ONLY — NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY/i)).toBeTruthy();
    expect(screen.queryByText('9876543210')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Load synthetic sample cases/i }));
    expect(screen.getAllByText(/Illustrative Sample — Synthetic/i).length).toBeGreaterThanOrEqual(2);
  });

  it('filters stale/unavailable sources and displays empty state when no source matches', () => {
    render(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator initialTab="sources" />
      </MemoryRouter>,
    );

    const freshnessSelect = screen.getByLabelText(/Verification status/i);
    fireEvent.change(freshnessSelect, { target: { value: 'unavailable' } });
    expect(screen.getByText(/Live Inter-Agency Complaint Docket/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'zzzz-no-such-source' },
    });
    expect(screen.getByText(/No sources match your filter/i)).toBeTruthy();
  });

  it('supports loading, error with retry, offline banner, and Hindi language toggle', () => {
    const { rerender } = render(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator initialLoadState="loading" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Loading drainage outfall navigator/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <DrainageOutfallPollutionNavigator simulateLoadError simulateOffline />
      </MemoryRouter>,
    );
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    expect(screen.getByText(/Unable to initialize navigator data/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', {
        name: /सार्वजनिक नाला आउटफॉल प्रदूषण शिकायत एवं एस्केलेशन नेविगेटर/i,
      }),
    ).toBeTruthy();
  });
});
