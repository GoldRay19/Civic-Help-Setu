// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyCommunicationOutageGuide from './EmergencyCommunicationOutageGuide.jsx';

const ADMIN = { id: 'adm-1', role: 'admin', username: 'ops-maintainer' };
const CITIZEN = { id: 'cit-1', role: 'citizen', username: 'citizen-user' };

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyCommunicationOutageGuide
        customStorage={props.customStorage || createMemoryStorage()}
        {...props}
      />
    </MemoryRouter>
  );
}

beforeEach(() => {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: true,
  });
});

afterEach(() => {
  cleanup();
});

describe('EmergencyCommunicationOutageGuide UI', () => {
  it('renders loading, error with retry, unavailable-source, and empty states', () => {
    const { unmount: unmountLoad } = renderGuide({ initialState: 'loading' });
    const loadingPanel = screen
      .getAllByRole('status')
      .find((el) => el.getAttribute('aria-busy') === 'true');
    expect(loadingPanel).toBeTruthy();
    expect(loadingPanel.textContent).toContain('Loading communication outage guide');
    unmountLoad();

    const { unmount: unmountErr } = renderGuide({
      initialState: 'error',
      initialError: 'Failed to parse local directory.',
    });
    expect(screen.getByRole('alert').textContent).toContain('Unable to load communication outage guide');
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading guide' }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    unmountErr();

    const { unmount: unmountUnavail } = renderGuide({ initialState: 'unavailable' });
    expect(screen.getByRole('alert').textContent).toContain('Source directory unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Retry directory' }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    unmountUnavail();

    renderGuide();
    fireEvent.click(screen.getByLabelText('Show illustrative edge-case samples'));
    expect(screen.getByText('No outage notices match this filter')).toBeTruthy();
    expect(
      screen.getByText(/absence of a notice does NOT confirm that networks are operational/i)
    ).toBeTruthy();
  });

  it('displays conflicting outage updates side by side, stale notices, and unavailable sources by district', () => {
    renderGuide();
    expect(screen.getByRole('alert').textContent).toContain('Conflicting outage updates detected (1)');
    expect(screen.getByText('[Illustrative Sample] Mobile Data Outage Bulletin A')).toBeTruthy();
    expect(screen.getByText('[Illustrative Sample] Conflicting Restoration Update B')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('District jurisdiction'), {
      target: { value: 'KL-ERN' },
    });
    expect(screen.getByText('[Illustrative Sample] Stale Partial Disruption Notice')).toBeTruthy();
    expect(screen.getByText('Stale (>24h)')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Alternate Channels' }));
    expect(screen.getByText('Illustrative Unavailable Local Relay Channel (Demo Only)')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('District jurisdiction'), {
      target: { value: 'AS-KAM' },
    });
    expect(screen.getByText(/1070 \/ 1077 \/ 1079/)).toBeTruthy();
    expect(screen.getByText('Illustrative Stale Directory Entry (30+ Days Demo)')).toBeTruthy();
  });

  it('supports keyboard tab navigation across all sections', () => {
    renderGuide();
    const noticesTab = screen.getByRole('tab', { name: 'Outage Notices' });
    noticesTab.focus();
    fireEvent.keyDown(noticesTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Alternate Channels' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Alternate Channels' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Guide & Sources' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('table', { name: /Official source URL/i })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Guide & Sources' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Outage Notices' }).getAttribute('aria-selected')).toBe('true');
  });

  it('generates offline contact cards and redacts personal notes', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Offline Contact Card' }));
    const preview = screen.getByLabelText('Offline contact card plain-text preview');
    expect(preview.textContent).toContain('CIVIC HELP SETU — OFFLINE EMERGENCY COMMUNICATION CARD');
    expect(preview.textContent).toContain('ALERT: Conflicting outage notices exist');
    expect(preview.textContent).toContain('[OUTDATED] [DEMO] Illustrative Outdated Control-Room Entry');

    // Empty note validation
    fireEvent.click(screen.getByRole('button', { name: 'Add local note' }));
    const noteError = document.getElementById('ecog-note-error');
    expect(noteError).toBeTruthy();
    expect(noteError.getAttribute('role')).toBe('alert');
    expect(noteError.textContent).toContain('Enter a short non-personal note');

    // Personal note auto-redaction
    fireEvent.change(screen.getByLabelText('Note label'), { target: { value: 'Local dial' } });
    fireEvent.change(screen.getByLabelText('Reminder detail'), {
      target: { value: 'FM note and phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add local note' }));
    expect(preview.textContent).toContain('[REDACTED_PHONE]');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).toContain('USER-ENTERED, NOT OFFICIAL');
    expect(screen.getByText('[User-entered, not official]')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all notes' }));
    expect(screen.getByText('No personal backup notes saved yet.')).toBeTruthy();
  });

  it('gates maintainer controls and lets admins mark channels unavailable and test validation', () => {
    const { unmount } = renderGuide({ actorOverride: CITIZEN });
    fireEvent.click(screen.getByRole('tab', { name: 'Maintainer Review' }));
    expect(screen.getByText(/Maintainer controls are restricted/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Apply status update' })).toBeNull();
    unmount();

    renderGuide({ actorOverride: ADMIN });
    fireEvent.click(screen.getByRole('tab', { name: 'Maintainer Review' }));
    fireEvent.change(screen.getByLabelText('New status'), { target: { value: 'unavailable' } });
    fireEvent.change(screen.getByLabelText('Maintainer reason (no personal data)'), {
      target: { value: 'Temporary link outage observed during review.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Apply status update' }));

    const auditTable = screen.getByRole('table', { name: /Append-only maintainer changes/i });
    expect(within(auditTable).getByText('channel.status_changed')).toBeTruthy();
    expect(within(auditTable).getByText(/verified → unavailable/)).toBeTruthy();

    // Speculative ETA notice must be rejected inline
    fireEvent.change(screen.getByLabelText('Notice title'), { target: { value: 'Bad ETA Notice' } });
    fireEvent.change(screen.getByLabelText('Authority name'), { target: { value: 'Sample Desk' } });
    fireEvent.change(screen.getByLabelText('Notice summary'), {
      target: { value: 'Network will be restored by 8 pm tonight.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save notice version locally' }));
    expect(screen.getByRole('alert').textContent).toMatch(/speculative restoration timeline/i);
  });

  it('announces browser offline status without claiming telecom outage', () => {
    renderGuide();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Browser reports offline/i)).toBeTruthy();
    expect(
      screen.getByText(/does not prove a wider telecom outage/i)
    ).toBeTruthy();
  });
});
