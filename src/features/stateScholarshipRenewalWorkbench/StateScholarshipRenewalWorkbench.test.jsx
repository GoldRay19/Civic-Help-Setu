// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StateScholarshipRenewalWorkbench from './StateScholarshipRenewalWorkbench.jsx';
import { DEFAULT_WORKSPACE_KEY } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWorkbench(props = {}) {
  return render(
    <MemoryRouter>
      <StateScholarshipRenewalWorkbench
        workspaceKey="test-ssrw-key"
        now="2026-12-29T00:00:00Z"
        {...props}
      />
    </MemoryRouter>
  );
}

describe('StateScholarshipRenewalWorkbench (#6440)', () => {
  it('renders accessible headings, disclaimer, progressbar, and keyboard-navigable tablist', () => {
    renderWorkbench();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('note').textContent).toContain('does not submit scholarship applications');
    expect(screen.getByRole('progressbar')).toBeTruthy();

    const overviewTab = screen.getByRole('tab', { name: 'Overview & Triage' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    const deadlinesTab = screen.getByRole('tab', { name: 'Renewal Deadlines' });
    expect(deadlinesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(deadlinesTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Sources & Export' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Sources & Export' }), { key: 'Home' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles empty filter state with reset and surfaces stale/unavailable/conflicting/unverified alerts', () => {
    renderWorkbench();

    const search = screen.getByLabelText(/Search scheme/i);
    fireEvent.change(search, { target: { value: 'does-not-exist-xyz' } });
    expect(screen.getByText(/No scheme records match/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(screen.getByRole('button', { name: /UP-SCHOL/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /UP-SCHOL/i }));
    expect(screen.getByRole('alert').textContent).toContain('Stale');

    fireEvent.click(screen.getByRole('button', { name: /BR-PMS/i }));
    expect(screen.getByRole('alert').textContent).toContain('Source unavailable');

    fireEvent.click(screen.getByRole('button', { name: /OD-SSP/i }));
    expect(screen.getByRole('alert').textContent).toContain('Conflicting notices');

    fireEvent.click(screen.getByRole('button', { name: /TS-EPASS/i }));
    expect(screen.getByRole('alert').textContent).toContain('Unverified date');
  });

  it('loads synthetic sample case, validates attendance shortfall, and updates checklist progress', () => {
    renderWorkbench();

    fireEvent.click(screen.getByRole('button', { name: /Sample A — NSP Medical Attendance Shortfall/i }));
    expect(screen.getByDisplayValue('SAMPLE-NSP-ATT-104')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Attendance Exception' }));
    expect(screen.getByText('68%')).toBeTruthy();
    expect(screen.getByText('11')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Classes attended'), { target: { value: '200' } });
    expect(screen.getByRole('alert').textContent).toContain('cannot exceed total classes held');

    fireEvent.change(screen.getByLabelText('Classes attended'), { target: { value: '120' } });
    expect(screen.getByText('80%')).toBeTruthy();
  });

  it('shows official bank/DBT links and manages chronology entries with duplicate warnings', () => {
    renderWorkbench({ initialTab: 'institution' });
    const pfmsLink = screen.getByRole('link', { name: /PFMS Payment Tracking/i });
    expect(pfmsLink.getAttribute('href')).toBe('https://pfms.nic.in/');
    expect(pfmsLink.getAttribute('rel')).toContain('noopener');

    fireEvent.click(screen.getByRole('tab', { name: 'Correction & Escalation' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add dated entry' }));
    expect(screen.getByRole('alert').textContent).toContain('valid YYYY-MM-DD date');

    fireEvent.change(screen.getByLabelText(/Date \(YYYY-MM-DD\)/i), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText(/Short factual note/i), {
      target: { value: 'Submitted inward renewal copy' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add dated entry' }));
    expect(screen.getByText('Submitted inward renewal copy')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Date \(YYYY-MM-DD\)/i), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText(/Short factual note/i), {
      target: { value: 'Submitted inward renewal copy' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add dated entry' }));
    expect(screen.getByText(/Duplicate chronology entry detected/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    expect(screen.getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
  });

  it('auto-redacts PII in case alias and private notes, and respects session-only mode', () => {
    renderWorkbench();

    fireEvent.change(screen.getByLabelText(/Masked reference alias/i), {
      target: { value: '1234 5678 9012' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Privacy protection');
    expect(screen.getByLabelText(/Masked reference alias/i).value).not.toContain('1234 5678 9012');

    fireEvent.click(screen.getByLabelText(/Session-only/i));
    window.localStorage.removeItem('test-ssrw-key');
    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Export' }));
    fireEvent.change(screen.getByLabelText(/Private notes/i), {
      target: { value: 'Contact me at test@example.com' },
    });
    expect(screen.getByLabelText(/Private notes/i).value).toContain('[REDACTED-EMAIL]');
    expect(window.localStorage.getItem('test-ssrw-key')).toBeNull();
  });

  it('recovers gracefully from corrupt localStorage payload and clears drafts cleanly', () => {
    window.localStorage.setItem(DEFAULT_WORKSPACE_KEY, '{corrupt-json');
    renderWorkbench({ workspaceKey: DEFAULT_WORKSPACE_KEY });
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Export' }));
    fireEvent.change(screen.getByLabelText(/Private notes/i), { target: { value: 'Temp note' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear local draft' }));
    expect(screen.getByLabelText(/Private notes/i).value).toBe('');
  });
});
