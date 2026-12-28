// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import RtiSecondAppealHearingPrep from './RtiSecondAppealHearingPrep.jsx';
import { clearGuideState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <RtiSecondAppealHearingPrep {...props} />
    </MemoryRouter>,
  );
}

describe('RtiSecondAppealHearingPrep UI (#6948)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders scope banner, decision controls, provenance metadata, and safe official links', () => {
    renderWorkspace();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /RTI Information Commission Second Appeal and Hearing Preparation/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/not a government service or legal advice/i)).toBeTruthy();
    expect(screen.getByText(/\[VERIFIED\]/)).toBeTruthy();

    const officialLinks = screen
      .getAllByRole('link')
      .filter((a) => a.getAttribute('href')?.startsWith('https://'));
    expect(officialLinks.length).toBeGreaterThan(0);
    for (const link of officialLinks) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('updates recommended commission when switching jurisdiction and tier', () => {
    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/Jurisdiction \/ Information Commission/i), {
      target: { value: 'maharashtra' },
    });
    fireEvent.change(screen.getByLabelText(/Public Authority Tier/i), {
      target: { value: 'local_body' },
    });

    expect(
      screen.getByText(/Maharashtra State Information Commission \(Bench-based\)/i),
    ).toBeTruthy();
    expect(screen.getByText(/\[UNAVAILABLE RISK\]/i)).toBeTruthy();
  });

  it('supports keyboard arrow navigation across tabs', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Decision/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /2\. Document Bundle/i });
    expect(document.activeElement).toBe(docsTab);
    expect(docsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Document Bundle Preparation/i })).toBeTruthy();
  });

  it('warns about sensitive notes and requires consent before local save', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Document Bundle/i }));

    const saveBtn = screen.getByRole('button', { name: /Save Local Draft/i });
    expect(saveBtn.disabled).toBe(true);

    const notesInput = screen.getByLabelText(/Personal Preparation Notes/i);
    fireEvent.change(notesInput, { target: { value: 'Phone 9876543210, Aadhaar 2345 6789 0123' } });
    expect(screen.getByText(/\[PRIVACY CHECK\] Sensitive content detected/i)).toBeTruthy();

    fireEvent.click(
      screen.getByLabelText(/opt in to saving my redacted draft locally/i),
    );
    expect(saveBtn.disabled).toBe(false);
    fireEvent.click(saveBtn);
    expect(screen.getByText(/Local draft saved/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent & Clear Draft/i }));
    expect(screen.getByText(/Consent withdrawn and local draft cleared/i)).toBeTruthy();
  });

  it('validates correction report locally and generates unsent JSON draft', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByText(/Enter the central, state, district, or local-body scope/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Jurisdiction \/ Geography scope/i), {
      target: { value: 'Tamil Nadu (State)' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://tnsic.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-language description/i), {
      target: { value: 'Updated hearing notice format published on official TNSIC page.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Correction Draft/i }));
    expect(screen.getByText(/\[DRAFT READY\]/i)).toBeTruthy();
    expect(screen.getByText(/local_unsent_draft/i)).toBeTruthy();
  });

  it('renders loading, empty, error, and offline states cleanly', () => {
    renderWorkspace({ initialOffline: true });
    expect(screen.getByText(/\[OFFLINE\]/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Loading State/i }));
    expect(screen.getByText(/Loading RTI second appeal guidance/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Empty State/i }));
    expect(screen.getByText(/No active jurisdiction profile selected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Error State/i }));
    expect(screen.getByText(/Unable to verify live Commission portal/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Return to Local Guide/i }));
    expect(screen.getByRole('heading', { name: /Decision Points/i })).toBeTruthy();
  });

  it('switches UI language to Hindi cleanly', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /आरटीआई सूचना आयोग द्वितीय अपील और सुनवाई तैयारी/i,
      }),
    ).toBeTruthy();
  });
});
