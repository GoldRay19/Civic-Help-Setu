// @vitest-environment jsdom
import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicUtilityRowDamageGuide from './PublicUtilityRowDamageGuide.jsx';
import { clearGuideState } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <PublicUtilityRowDamageGuide {...props} />
    </MemoryRouter>
  );
}

describe('PublicUtilityRowDamageGuide component', () => {
  beforeEach(() => {
    clearGuideState();
  });

  afterEach(() => {
    cleanup();
    clearGuideState();
  });

  it('renders safeguard disclaimer, jurisdiction routing, and official links', () => {
    renderGuide();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Public Utility Right-of-Way Damage Compensation Guide/i
    );
    expect(screen.getByText(/Independent Informational Platform/i)).toBeTruthy();
    expect(screen.getByText(/Routing Summary — Maharashtra/i)).toBeTruthy();
  });

  it('supports keyboard ArrowRight / Home / End navigation across tabs', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Claim Routing/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /2\. Agency & Contractor ID/i }).getAttribute('aria-selected')
    ).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Agency & Contractor ID/i }), {
      key: 'End',
    });
    expect(
      screen.getByRole('tab', { name: /8\. Glossary/i }).getAttribute('aria-selected')
    ).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /8\. Glossary/i }), { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates claim routing dynamically when switching state, utility type, and safety hazard', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'gujarat' },
    });
    fireEvent.change(screen.getByLabelText(/Utility Work Category/i), {
      target: { value: 'petroleum_mineral_pipeline' },
    });
    fireEvent.click(screen.getByLabelText(/Immediate safety hazard/i));

    expect(screen.getByText(/Routing Summary — Gujarat/i)).toBeTruthy();
    expect(screen.getByText(/Immediate Safety Hazard — Act First/i)).toBeTruthy();
    expect(
      screen.getAllByText(/Competent Authority appointed under the PMP Act, 1962/i).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('shows privacy shield warning when PII is entered in notice draft', () => {
    renderGuide({ initialTab: 'checklist' });
    fireEvent.change(screen.getByLabelText(/Brief Description of Damage/i), {
      target: { value: 'Wall cracked near duct; call 9876543210 or mail citizen@example.org' },
    });
    expect(screen.getByText(/Privacy Shield Active/i)).toBeTruthy();
    const draftBox = screen.getByLabelText(/Generated sanitized notice draft/i);
    expect(draftBox.textContent).not.toContain('9876543210');
    expect(draftBox.textContent).not.toContain('citizen@example.org');
  });

  it('validates invalid follow-up entries and saves valid local notes', () => {
    renderGuide({ initialTab: 'followup' });
    expect(screen.getByText(/No local follow-up notes yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByText(/Use a short label between 3 and 100 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short Label/i), {
      target: { value: 'Broken shop ramp after trenching' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Note/i }));
    expect(screen.getByText(/Local follow-up note saved/i)).toBeTruthy();
    expect(screen.getByText('Broken shop ramp after trenching')).toBeTruthy();
  });

  it('supports loading, error recovery, and empty state views', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: /Preview Loading State/i }));
    expect(screen.getByText(/Loading Utility RoW Routing Rules/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview Error Recovery/i }));
    expect(screen.getByText(/Simulated Reference Load Failure/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Routing Summary — Maharashtra/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview Empty State/i }));
    expect(screen.getByText(/No utility scenario selected/i)).toBeTruthy();
  });

  it('switches UI language to Hindi cleanly', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Language:/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /सार्वजनिक उपयोगिता राइट-ऑफ-वे/i
    );
  });
});
