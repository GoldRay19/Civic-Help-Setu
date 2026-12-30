// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyInterpretationDirectory from './EmergencyInterpretationDirectory.jsx';
import { clearCorrectionDrafts } from './storage.js';

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyInterpretationDirectory {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyInterpretationDirectory UI', () => {
  beforeEach(() => {
    clearCorrectionDrafts();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders language-first search, unconfirmed badges, conflicting contact alerts, and text alternatives', () => {
    renderDirectory();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Emergency Help Desk Multilingual Interpretation Access Directory/i,
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText(/Search by language first/i)).toBeTruthy();
    expect(screen.getAllByText(/Unconfirmed/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Conflicting contact details detected/i)).toBeTruthy();
    expect(screen.getAllByText(/Linked stale source:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/No direct text alternative confirmed/i).length).toBeGreaterThan(0);
  });

  it('filters by transliteration query and native script, and shows empty state when no match', () => {
    renderDirectory();
    const search = screen.getByLabelText(/Search by language first/i);

    fireEvent.change(search, { target: { value: 'oriya' } });
    expect(
      screen.getByRole('heading', { level: 3, name: /Odisha SEOC \/ DEOC/i }),
    ).toBeTruthy();
    expect(screen.queryByText(/Sample Coastal Alert Relay Desk/i)).toBeNull();

    fireEvent.change(search, { target: { value: 'தமிழ்' } });
    expect(
      screen.getByRole('heading', { level: 3, name: /Tele MANAS/i }),
    ).toBeTruthy();

    fireEvent.change(search, { target: { value: 'zzzz-no-such-language' } });
    expect(screen.getByText(/No matching help desks found/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Reset filters' })[1]);
    expect(
      screen.getByRole('heading', { level: 3, name: /ERSS 112/i }),
    ).toBeTruthy();
  });

  it('supports loading, error, unavailable-source, and recovery states', () => {
    renderDirectory();

    fireEvent.click(screen.getByRole('button', { name: 'Preview loading' }));
    expect(screen.getByText(/Loading multilingual help desk directory/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Preview error' }));
    expect(screen.getByText(/Directory feed error/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      screen.getByRole('heading', { level: 3, name: /ERSS 112/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Preview unavailable source' }));
    expect(screen.getByText(/Official source temporarily unavailable/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Return to cached directory/i }));
    expect(
      screen.getByRole('heading', { level: 3, name: /ERSS 112/i }),
    ).toBeTruthy();
  });

  it('supports keyboard tab navigation across directory tabs', () => {
    renderDirectory();
    const firstTab = screen.getByRole('tab', { name: 'Language Directory' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /How to use this directory safely/i })).toBeTruthy();

    const guideTab = screen.getByRole('tab', { name: 'How to Use & Steps' });
    fireEvent.keyDown(guideTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Plain-language glossary/i })).toBeTruthy();

    const glossaryTab = screen.getByRole('tab', { name: 'Glossary' });
    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(screen.getByLabelText(/Search by language first/i)).toBeTruthy();
  });

  it('validates correction workflow, auto-redacts PII, and saves local-only draft', () => {
    renderDirectory();
    const flagButtons = screen.getAllByRole('button', { name: /Flag outdated \/ conflict/i });
    fireEvent.click(flagButtons[0]);

    expect(
      screen.getByRole('heading', { name: /Flag outdated or conflicting help desk details/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local draft/i }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText(/Circular \/ notice reference/i), {
      target: { value: 'SEOC-2026-8899' },
    });
    expect(screen.getByText(/Stored preview: ••••8899/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What is outdated, unconfirmed, or conflicting\?/i), {
      target: { value: 'Conflicting SMS desk note with 9876543210 on old circular' },
    });
    fireEvent.change(screen.getByLabelText(/Proposed correction or verification request/i), {
      target: { value: 'Verify current non-voice SMS hours with State EOC portal' },
    });
    expect(screen.getByText(/Sensitive data auto-redacted for preview/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I confirm this draft contains no caller names/i));
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local draft/i }));

    expect(screen.getByText(/Latest redacted packet/i)).toBeTruthy();
    expect(screen.getAllByText(/NOT_SUBMITTED_LOCAL_ONLY/i).length).toBeGreaterThanOrEqual(1);
    const packetPre = document.querySelector('.eid-pre');
    expect(packetPre?.textContent).not.toContain('9876543210');
    expect(packetPre?.textContent).toContain('[REDACTED_PHONE]');
    const savedSection = document.querySelector('.eid-saved-drafts');
    expect(savedSection?.textContent).not.toContain('9876543210');
  });
});
