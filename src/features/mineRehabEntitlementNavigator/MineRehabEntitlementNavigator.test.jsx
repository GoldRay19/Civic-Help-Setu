// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import MineRehabEntitlementNavigator from './MineRehabEntitlementNavigator.jsx';
import { clearLocalState } from './storage.js';

afterEach(() => {
  cleanup();
  clearLocalState('workspace');
  vi.restoreAllMocks();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <MineRehabEntitlementNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('MineRehabEntitlementNavigator integration (#6211)', () => {
  it('supports primary discovery, pathway filtering, jurisdiction alerts, and corrected/superseded records', () => {
    renderNavigator();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Mine Rehabilitation & Resettlement Entitlement Document Navigator/i,
      }),
    ).toBeTruthy();

    // Jurisdiction change alert shown across phases
    expect(screen.getByText(/Changed authority jurisdiction detected/i)).toBeTruthy();
    expect(screen.getAllByText(/State R&R Directorate/i).length).toBeGreaterThan(0);

    // Filter to Displacement pathway
    fireEvent.click(screen.getByRole('button', { name: 'Displacement & Resettlement' }));
    expect(screen.getByTestId('doc-card-doc-kn-corrigendum')).toBeTruthy();
    expect(screen.getByTestId('doc-card-doc-kn-missing-annex')).toBeTruthy();

    // Flag missing annexure for editorial follow-up
    const annexCard = screen.getByTestId('doc-card-doc-kn-missing-annex');
    fireEvent.click(within(annexCard).getByRole('button', { name: /Flag for editorial follow-up/i }));
    expect(within(annexCard).getByRole('button', { name: /Flagged for editorial follow-up/i })).toBeTruthy();
    expect(screen.getByText(/Community Flagged/i)).toBeTruthy();

    // Empty search state and reset recovery
    const search = screen.getByPlaceholderText(/Search title, order number/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-such-order' } });
    expect(screen.getByText(/No matching documents found/i)).toBeTruthy();
    fireEvent.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByTestId('doc-card-doc-kn-rr-v2')).toBeTruthy();
  });

  it('recovers cleanly from simulated source retrieval failure', () => {
    renderNavigator();

    fireEvent.click(screen.getByRole('button', { name: /Simulate source error/i }));
    expect(screen.getByRole('alert').textContent).toContain('Source retrieval error');
    expect(screen.getByRole('alert').textContent).toContain('official');

    fireEvent.click(screen.getByRole('button', { name: /Retry loading documents/i }));
    expect(screen.getByTestId('doc-card-doc-kn-rr-v2')).toBeTruthy();
  });

  it('supports keyboard tab navigation, separated source/editorial views, and version comparison', () => {
    renderNavigator();

    const docsTab = screen.getByRole('tab', { name: /Documents & Clauses/i });
    docsTab.focus();
    fireEvent.keyDown(docsTab, { key: 'ArrowRight' });
    const entTab = screen.getByRole('tab', { name: /Entitlements/i });
    expect(entTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByText(/Official Source Record \(Metadata\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Editorial Plain-Language Summary/i).length).toBeGreaterThan(0);

    fireEvent.keyDown(entTab, { key: 'ArrowRight' });
    const revTab = screen.getByRole('tab', { name: /Revisions & Compare/i });
    expect(revTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Plan Version Commitment Comparison/i)).toBeTruthy();
    expect(screen.getByText(/Grazing-Corridor Verification Authority/i)).toBeTruthy();
  });

  it('shows translation review status when switching languages', () => {
    renderNavigator();
    expect(screen.getByTestId('translation-review-badge').textContent).toContain('Reviewed');

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByTestId('translation-review-badge').textContent).toContain('Pending Review');

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'mr' } });
    expect(screen.getByTestId('translation-review-badge').textContent).toContain(
      'Needs Translation Review',
    );
  });

  it('separates verified meeting facts from resident feedback and masks PII in checklist & print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderNavigator();

    // Meetings separation
    fireEvent.click(screen.getByRole('tab', { name: /Community Meetings/i }));
    expect(screen.getAllByText(/Verified Facts \(Source-linked\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Resident Feedback \(Unverified community input\)/i).length).toBeGreaterThan(0);

    // Checklist PII masking & filename guard
    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Print/i }));
    fireEvent.change(screen.getByLabelText(/Reference code/i), {
      target: { value: 'RR/ACK/2026/88912' },
    });
    fireEvent.change(screen.getByLabelText(/Public note/i), {
      target: { value: 'My aadhaar is 1234 5678 9012 phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add masked record/i }));

    expect(screen.getByRole('alert').textContent).toContain('automatically masked');
    const preview = screen.getByTestId('printable-packet').textContent;
    expect(preview).toContain('RR/…/***12');
    expect(preview).not.toContain('1234 5678 9012');
    expect(preview).not.toContain('9876543210');

    // Filename privacy guard
    fireEvent.change(screen.getByLabelText(/Check attachment filename before keeping/i), {
      target: { value: 'aadhaar_front.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check filename safety/i }));
    expect(screen.getByText(/Do not upload or record personal identity/i)).toBeTruthy();

    // Print action
    fireEvent.click(screen.getByRole('button', { name: /Print Evidence & Question Checklist/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
