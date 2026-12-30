// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyHelpDeskMultilingualDirectory from './EmergencyHelpDeskMultilingualDirectory.jsx';
import { clearCorrectionDrafts } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyHelpDeskMultilingualDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyHelpDeskMultilingualDirectory', () => {
  beforeEach(() => {
    clearCorrectionDrafts();
    window.HTMLElement.prototype.scrollIntoView = () => {};
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, safety notice, unconfirmed flags, conflicts, stale notice, and unavailable marker', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('note').textContent).toMatch(/does not dispatch emergency help/i);
    expect(screen.getByText(/Stale-data & verification notice:/i)).toBeTruthy();
    expect(screen.getByText(/Source conflict detected \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/UNCONFIRMED INTERPRETATION:/i)).toBeTruthy();
    expect(screen.getByText(/Source feed unavailable:/i)).toBeTruthy();
  });

  it('supports language-first search with transliteration, native script, text-alt filter, and empty state', () => {
    renderWorkspace();

    fireEvent.click(screen.getByLabelText(/Include unconfirmed language matches/i));
    fireEvent.change(screen.getByLabelText(/Search language, script, or desk/i), {
      target: { value: 'oriya' },
    });
    expect(screen.getByText(/Odisha State Emergency Control Room/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search language, script, or desk/i), {
      target: { value: 'বাংলা' },
    });
    expect(screen.getByText(/Kamrup Metro Flood Help Desk/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search language, script, or desk/i), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByLabelText(/Has text alternative/i));
    expect(screen.queryByText(/Balasore District Text-Relay Feed/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Search language, script, or desk/i), {
      target: { value: 'zzzz-no-such-language' },
    });
    expect(screen.getByText(/No help desk records match your filters/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Clear all filters/i })[1]);
    expect(screen.getByText(/Balasore District Text-Relay Feed/i)).toBeTruthy();
  });

  it('handles loading, unavailable-source, and error states with fallback links and restore', () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing multilingual help desk directory/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    expect(screen.getByText(/Source temporarily unavailable/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /ERSS 112 — National Emergency Portal/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview feed error/i }));
    const alertEl = screen.getByRole('alert');
    expect(alertEl.textContent).toContain('Upstream help desk status feed unavailable');
    expect(within(alertEl).getByRole('link', { name: /SACHET Alerts/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading directory/i }));
    expect(
      screen.getByRole('heading', { name: /SACHET — Common Alerting Protocol/i }),
    ).toBeTruthy();
  });

  it('supports keyboard arrow navigation across tabs, authority lookup, and official sources table', () => {
    renderWorkspace();
    const dirTab = screen.getByRole('tab', { name: /Directory & Language Search/i });
    dirTab.focus();
    fireEvent.keyDown(dirTab, { key: 'ArrowRight' });

    const authTab = screen.getByRole('tab', { name: /Authority & Steps/i });
    expect(authTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText(/State \/ scope/i), { target: { value: 'kerala' } });
    expect(
      screen.getByRole('heading', { name: /Kerala State Disaster Management Authority/i }),
    ).toBeTruthy();

    fireEvent.keyDown(authTab, { key: 'ArrowRight' });
    const srcTab = screen.getByRole('tab', { name: /Official Sources/i });
    expect(srcTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Archived Control Room Communication Note/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(/i)).toBeTruthy();
  });

  it('validates correction workflow inline, masks PII live, saves locally, and deletes draft', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Correction Workflow/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));
    expect(screen.getByText(/Describe what is outdated, unconfirmed, or conflicting/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/What is outdated, unconfirmed, or conflicting/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Local notice \/ circular reference/i), {
      target: { value: 'DEOC-2026-4412' },
    });
    expect(screen.getByText(/••••4412/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What is outdated, unconfirmed, or conflicting/i), {
      target: { value: 'Conflicting landline 0674-2534177 and mobile 9876543210 in old notice.' },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Proposed correction or verification note/i), {
      target: { value: 'Update directory to point to verified official portal contact sheet.' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this draft contains no caller names/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));

    expect(
      screen.getByRole('heading', { name: /Latest prepared draft \(NOT SUBMITTED\)/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Saved local drafts \(1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete draft/i }));
    expect(screen.getByText(/Saved local drafts \(0\)/i)).toBeTruthy();
  });
});
