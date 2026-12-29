// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StateDisabilityCertificatePortabilityNavigator from './StateDisabilityCertificatePortabilityNavigator.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderNavigator() {
  return render(
    <MemoryRouter>
      <StateDisabilityCertificatePortabilityNavigator asOfDate="2026-12-29" />
    </MemoryRouter>,
  );
}

describe('StateDisabilityCertificatePortabilityNavigator UI', () => {
  it('renders single h1, non-submission disclaimer, privacy notice, and freshness counts', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/does not submit disability certificate or UDID applications/i)).toBeTruthy();
    expect(screen.getByText(/No Sensitive Medical Records Stored/i)).toBeTruthy();
    const freshnessBar = screen.getByLabelText('Official source freshness summary');
    expect(within(freshnessBar).getByText(/Stale/i)).toBeTruthy();
    expect(within(freshnessBar).getByText(/Unavailable/i)).toBeTruthy();
    expect(within(freshnessBar).getByText(/Conflicting/i)).toBeTruthy();
    expect(within(freshnessBar).getByText(/Unverified/i)).toBeTruthy();
  });

  it('supports keyboard tablist navigation and loads synthetic sample scenarios', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: 'Guided Navigator' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Documents & Variants' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Documents & Variants' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Official Sources' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Official Sources' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Guided Navigator' }).getAttribute('aria-selected')).toBe('true');

    const sampleSelect = screen.getByLabelText(/Synthetic sample scenario/i);
    fireEvent.change(sampleSelect, { target: { value: 'SAMPLE-DL-PORT-204' } });
    expect(screen.getByText(/Destination Jurisdiction \(Portability Target\)/i)).toBeTruthy();
    expect(screen.getByDisplayValue('SAMPLE-DL-PORT-204')).toBeTruthy();
  });

  it('redacts sensitive IDs and medical records in status diary and announces privacy alert', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: 'Status Milestones' }));

    fireEvent.change(screen.getByLabelText(/Masked reference alias/i), {
      target: { value: 'MH1234567890123456' },
    });
    fireEvent.change(screen.getByLabelText(/Short non-sensitive note/i), {
      target: { value: 'Updated ICD F84.0 note submitted' },
    });
    expect(screen.getByText(/Privacy guard detected sensitive text/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add Diary Entry' }));
    expect(screen.getByText(/Sensitive information redacted before saving/i)).toBeTruthy();
    expect(screen.queryByText('MH1234567890123456')).toBeNull();
    expect(screen.getByText('****3456')).toBeTruthy();
  });

  it('shows empty filter state with reset and triggers segregated exports', () => {
    renderNavigator();
    const createUrlSpy = vi.fn(() => 'blob:mock');
    const revokeSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createUrlSpy, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeSpy, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    fireEvent.click(screen.getByRole('tab', { name: 'Official Sources' }));
    const search = screen.getByLabelText(/Search department or title/i);
    fireEvent.change(search, { target: { value: 'no-such-department-zzz' } });
    expect(screen.getByText(/No official sources matched/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset Source Filters' }));
    expect(screen.getByText(/Unique Disability ID \(UDID\) \/ Swavlamban Portal/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Filter by freshness status/i));
    fireEvent.change(screen.getByLabelText(/Filter by freshness status/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByText(/Empowerment of Persons with Disabilities Dept., Uttar Pradesh/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Download JSON Packet/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download Text Summary/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download Checklist CSV/i }));
    expect(createUrlSpy).toHaveBeenCalledTimes(3);
    expect(clickSpy).toHaveBeenCalledTimes(3);
  });

  it('updates document variants, appointment needs, escalation view, and handles offline event', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: 'Documents & Variants' }));
    fireEvent.click(screen.getByLabelText(/Minor \/ guardian/i));
    expect(screen.getByText(/Parent \/ Legal Guardian ID/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Appointment Prep' }));
    fireEvent.click(screen.getByLabelText(/Hearing \/ Sign-Language Support/i));
    expect(screen.getByText(/Request sign-language interpreter support/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Escalation Routes' }));
    const list = screen.getByRole('list');
    expect(within(list).getByText('L1')).toBeTruthy();
    expect(within(list).getByText('L5')).toBeTruthy();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
  });

  it('toggles session-only mode and clears data cleanly', () => {
    renderNavigator();
    const sessionBtn = screen.getByRole('button', { name: /Session-Only: ON/i });
    fireEvent.click(sessionBtn);
    expect(screen.getByRole('button', { name: /Session-Only: OFF/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Data' }));
    expect(screen.getByText(/Cleared all local preparation notes/i)).toBeTruthy();
  });
});
