// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DisasterShelterAccessibilityDirectory from './DisasterShelterAccessibilityDirectory.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <DisasterShelterAccessibilityDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('DisasterShelterAccessibilityDirectory UI', () => {
  it('renders scope disclaimer, four-tier authority routing, and demo labels', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Disaster Shelter Accessibility, Capacity and Essential-Service Directory/i,
    );
    expect(screen.getByText(/Information & Navigation Aid Only/i)).toBeTruthy();
    expect(screen.getAllByText(/ILLUSTRATIVE DEMO/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Competent Authority Pathway/i)).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /Directory & Routing/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const checklistTab = screen.getByRole('tab', { name: /Document Prep/i });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(checklistTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches cleanly between ready, loading, empty, and error states', () => {
    renderWorkspace();
    const previewSelect = screen.getByLabelText(/Preview UI state/i);

    fireEvent.change(previewSelect, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading shelter directory guidance/i)).toBeTruthy();

    fireEvent.change(previewSelect, { target: { value: 'empty' } });
    expect(screen.getByText(/No shelter records match your view/i)).toBeTruthy();

    fireEvent.change(previewSelect, { target: { value: 'error' } });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to load live external updates/i);

    fireEvent.click(screen.getByRole('button', { name: /Restore bundled view/i }));
    expect(screen.getByText(/Competent Authority Pathway/i)).toBeTruthy();
  });

  it('detects and masks sensitive input and keeps storage consent-gated', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Document Prep/i }));

    const noteArea = screen.getByLabelText(/Questions to ask the shelter desk/i);
    fireEvent.change(noteArea, { target: { value: 'Call 9876543210 about ramp access' } });
    expect(screen.getByText(/Sensitive text detected and masked/i)).toBeTruthy();
    expect(window.localStorage.length).toBe(0);
  });

  it('validates and builds a redacted local correction report draft', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Report Correction/i }));

    fireEvent.change(screen.getByLabelText(/geography/i), {
      target: { value: 'Ernakulam District, Kerala' },
    });
    fireEvent.change(screen.getByLabelText(/Optional official HTTPS URL/i), {
      target: { value: 'https://sdma.kerala.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Correction summary/i), {
      target: { value: 'Ramp width note needs update; do not call 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Build Local Draft/i }));

    const draftHeading = screen.getByRole('heading', { name: /Unsent Local JSON Draft/i });
    const draftPre = draftHeading.closest('.dsad-draft-output').querySelector('pre');
    expect(draftPre.textContent).toContain('"transmitted": false');
    expect(draftPre.textContent).not.toContain('9876543210');
    expect(draftPre.textContent).toContain('[REDACTED_PHONE]');
  });

  it('announces offline status when browser goes offline', () => {
    renderWorkspace();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
  });
});
