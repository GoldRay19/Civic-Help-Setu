// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OneNationOneRationCardPortabilityWorkspace from '../../pages/OneNationOneRationCardPortabilityWorkspace';
import RationPortabilityExceptionGuide from './RationPortabilityExceptionGuide';
import { RATION_EXCEPTION_STORAGE_KEY } from './storage';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RationPortabilityExceptionGuide — integration & accessibility', () => {
  it('mounts inside existing OneNationOneRationCardPortabilityWorkspace without duplicate pages', () => {
    render(
      <MemoryRouter>
        <OneNationOneRationCardPortabilityWorkspace />
      </MemoryRouter>
    );
    expect(screen.getByTestId('ration-portability-exception-guide')).toBeTruthy();
    expect(screen.getByText(/Independent guidance — not a government authority/i)).toBeTruthy();
    expect(screen.getByText(/Migrant Worker Ration Portability Exception Resolution Guide/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all 5 tabs and zero file upload inputs', () => {
    const { container } = render(<RationPortabilityExceptionGuide storage={memoryStorage()} />);
    expect(container.querySelectorAll('input[type="file"]').length).toBe(0);

    const firstTab = screen.getByRole('tab', { name: /Failure Guide & Escalation/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Helplines & Sources/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Helplines & Sources/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Source Review & Audit/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Source Review & Audit/i }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /Failure Guide & Escalation/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('keeps jurisdictions separated, surfaces flagged records, and handles empty search reset', () => {
    render(<RationPortabilityExceptionGuide storage={memoryStorage()} initialTab="sources" />);
    expect(screen.getByTestId('rpe-jurisdiction-national')).toBeTruthy();
    expect(screen.getByTestId('rpe-jurisdiction-state')).toBeTruthy();
    expect(screen.getByTestId('rpe-jurisdiction-district')).toBeTruthy();
    expect(screen.getByTestId('rpe-jurisdiction-municipal')).toBeTruthy();
    expect(screen.getByTestId('rpe-jurisdiction-agency')).toBeTruthy();
    expect(screen.getAllByText(/Flagged for review/i).length).toBeGreaterThanOrEqual(4);

    const search = screen.getByLabelText(/Search sources/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-such-source-999' } });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByTestId('rpe-jurisdiction-national')).toBeTruthy();
  });

  it('warns and redacts sensitive inputs, tracks progress, and recovers consent-gated local drafts', () => {
    const storage = memoryStorage();
    const { unmount } = render(
      <RationPortabilityExceptionGuide storage={storage} initialTab="evidence" />
    );

    const homeInput = screen.getByLabelText(/Home \(issuing\) State \/ UT/i);
    fireEvent.change(homeInput, { target: { value: 'Bihar' } });

    const errorNote = screen.getByLabelText(/Your non-sensitive note/i, {
      selector: '#rpe-note-ev_error_wording',
    });
    fireEvent.change(errorNote, { target: { value: 'Timeout; Aadhaar 1234 5678 9012' } });
    expect(screen.getByTestId('rpe-pii-alert')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Redact sensitive values now/i }));
    expect(errorNote.value).not.toContain('1234 5678 9012');
    expect(errorNote.value).toContain('[REDACTED_ID_NUMBER]');

    const reqCheckbox = document.querySelector('#rpe-chk-ev_visit_date');
    fireEvent.click(reqCheckbox);
    expect(screen.getByRole('progressbar', { name: /Required evidence completion/i }).getAttribute('aria-valuenow')).toBe('25');

    fireEvent.click(screen.getByLabelText(/Allow saving non-sensitive draft in this browser/i));
    fireEvent.click(screen.getByRole('button', { name: /Save draft locally/i }));
    expect(storage.getItem(RATION_EXCEPTION_STORAGE_KEY)).toBeTruthy();

    unmount();
    render(<RationPortabilityExceptionGuide storage={storage} initialTab="evidence" />);
    expect(screen.getByLabelText(/Home \(issuing\) State \/ UT/i).value).toBe('Bihar');
    expect(document.querySelector('#rpe-chk-ev_visit_date').checked).toBe(true);
  });

  it('shows user-entered vs official separation in Printable Summary', () => {
    render(<RationPortabilityExceptionGuide storage={memoryStorage()} initialTab="summary" />);
    const pre = screen.getByTestId('rpe-printable-summary').textContent;
    expect(pre).toContain('NOT an official application');
    expect(pre).toContain('USER-ENTERED CHRONOLOGY (NOT OFFICIALLY CONFIRMED)');
    expect(pre).toContain('VERIFIED OFFICIAL SOURCE REFERENCES');
  });

  it('denies reviewer controls to citizens with admin-like email and allows verified admin metadata', () => {
    const citizen = { id: 'c-1', email: 'admin@nfsa.gov.in', publicMetadata: { role: 'citizen' } };
    const { unmount } = render(
      <RationPortabilityExceptionGuide storage={memoryStorage()} initialTab="review" actorOverride={citizen} />
    );
    expect(screen.getByTestId('rpe-review-restricted')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Record review decision/i })).toBeNull();
    unmount();

    const admin = { id: 'a-1', email: 'ops@example.org', publicMetadata: { role: 'admin' } };
    render(<RationPortabilityExceptionGuide storage={memoryStorage()} initialTab="review" actorOverride={admin} />);
    expect(screen.getByRole('button', { name: /Record review decision/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Reviewer note/i), {
      target: { value: 'Re-verified official NFSA portal directory.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Record review decision/i }));
    expect(screen.getByText(/Updated RPE-NAT-NFSA-001/i)).toBeTruthy();
  });

  it('renders offline, loading, error+retry, multilingual fallback, plain-language, and low-bandwidth states', () => {
    const onRetry = vi.fn();
    const { unmount } = render(<RationPortabilityExceptionGuide storage={memoryStorage()} initialStatus="loading" />);
    expect(screen.getByText(/Loading portability exception guide/i)).toBeTruthy();
    unmount();

    const errView = render(
      <RationPortabilityExceptionGuide storage={memoryStorage()} initialStatus="error" onRetry={onRetry} />
    );
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('ration-portability-exception-guide')).toBeTruthy();
    errView.unmount();

    render(
      <RationPortabilityExceptionGuide
        storage={memoryStorage()}
        offlineOverride
        initialLanguage="hi"
      />
    );
    expect(screen.getByTestId('rpe-network-badge').textContent).toContain('Offline');
    expect(screen.getByText(/मूल आधिकारिक स्रोत विवरण अंग्रेज़ी में ही रखे गए हैं/i)).toBeTruthy();

    const plainBtn = screen.getByRole('button', { name: /सरल भाषा/i });
    fireEvent.click(plainBtn);
    expect(plainBtn.getAttribute('aria-pressed')).toBe('true');

    const lbBtn = screen.getByRole('button', { name: /कम डेटा मोड/i });
    fireEvent.click(lbBtn);
    expect(lbBtn.getAttribute('aria-pressed')).toBe('true');
  });
});
