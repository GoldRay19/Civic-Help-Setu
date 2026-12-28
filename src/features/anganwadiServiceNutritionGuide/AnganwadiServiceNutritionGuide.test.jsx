// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AnganwadiServiceNutritionGuide from './AnganwadiServiceNutritionGuide.jsx';
import { clearGuideState, STORAGE_KEY } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearGuideState();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearGuideState();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <AnganwadiServiceNutritionGuide {...props} />
    </MemoryRouter>
  );
}

describe('AnganwadiServiceNutritionGuide interactive workflows', () => {
  it('supports keyboard tab navigation across sections', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Entitlement/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Evidence Checklist/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'End' });
    const lastTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdiction and surfaces [OUTDATED], [CONFLICT], and [INCOMPLETE] badges', () => {
    renderGuide();
    const select = screen.getByLabelText(/State \/ UT jurisdiction/i);

    fireEvent.change(select, { target: { value: 'delhi_nct' } });
    expect(screen.getAllByText('[OUTDATED]').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(select, { target: { value: 'bihar' } });
    expect(screen.getAllByText('[CONFLICT]').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(select, { target: { value: 'tamil_nadu_other' } });
    expect(screen.getAllByText('[INCOMPLETE]').length).toBeGreaterThanOrEqual(1);
  });

  it('updates beneficiary norms and reveals Aspirational District control for adolescent girls', () => {
    renderGuide();
    const benSelect = screen.getByLabelText(/Beneficiary category/i);
    fireEvent.change(benSelect, { target: { value: 'sam_child_6m_6y' } });
    expect(screen.getByText(/800 kcal \/ day/i)).toBeTruthy();

    fireEvent.change(benSelect, { target: { value: 'adolescent_girl_14_18' } });
    expect(screen.getByLabelText(/Aspirational District/i)).toBeTruthy();
  });

  it('enforces consent-gated localStorage (zero writes until opt-in, redacts sensitive notes, purges on withdrawal)', () => {
    renderGuide();
    const notesInput = screen.getByLabelText(/Optional non-personal preparation note/i);
    fireEvent.change(notesInput, { target: { value: 'Check Aadhaar 1234 5678 9012' } });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByRole('alert').textContent).toContain('aadhaar');

    fireEvent.click(screen.getByRole('button', { name: /Enable local draft saving/i }));
    const savedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(savedRaw).not.toBeNull();
    expect(savedRaw).not.toContain('1234 5678 9012');
    expect(savedRaw).toContain('[REDACTED_AADHAAR]');

    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('validates correction report errors and builds unsent local JSON draft on success', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('Please fix before generating draft');

    fireEvent.change(screen.getByLabelText(/Affected State/i), {
      target: { value: 'Maharashtra — Pune' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://icds.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Summary/i), {
      target: { value: 'Circular link updated on official ICDS Maharashtra site.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByRole('status').textContent).toContain(
      'Local unsent correction draft generated successfully.'
    );
  });

  it('supports empty source filter recovery and offline banner', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /6\. Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'nonexistent_source_zzz' },
    });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByText(/Ministry of Women and Child Development/i).length).toBeGreaterThanOrEqual(1);

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/\[OFFLINE\]/i)).toBeTruthy();
  });

  it('renders follow-up tracker, process stages, and escalation tabs safely', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Follow-Up Tracker/i }));
    fireEvent.change(screen.getByLabelText(/Date of missed service/i), {
      target: { value: '2026-12-01' },
    });
    expect(screen.getByText('2026-12-04')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Process & Statuses/i }));
    expect(screen.getByText(/Step-by-Step Resolution Path/i)).toBeTruthy();
    expect(screen.getByText(/How to Read Status Labels/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /5\. ICDS Escalation/i }));
    expect(screen.getByText(/Tiered ICDS & NFSA Escalation Ladder/i)).toBeTruthy();
  });

  it('renders and recovers from view state previews (loading, empty, error)', () => {
    renderGuide({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to display local guide view');
    fireEvent.click(screen.getByRole('button', { name: /Return to live guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});
