// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PublicGrievanceEscalationTracker6909 from './PublicGrievanceEscalationTracker6909.jsx';

afterEach(() => {
  cleanup();
});

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('PublicGrievanceEscalationTracker6909 UI & Accessibility', () => {
  it('renders scope notice, keyboard-navigable tabs, and moves focus on Arrow/Home/End keys', async () => {
    const user = userEvent.setup();
    render(<PublicGrievanceEscalationTracker6909 storageAdapter={createMemoryStorage()} />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Time-Bound Public Grievance Escalation and Appeal Tracker'
    );
    expect(document.body.textContent).toMatch(/not a government service/i);

    const triageTab = screen.getByRole('tab', { name: '1. Triage' });
    triageTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: '2. Authorities' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: '2. Authorities' }));

    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: '6. Sources & Corrections' }).getAttribute('aria-selected')
    ).toBe('true');

    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: '1. Triage' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows accessible validation errors with focus management on incomplete triage submit', async () => {
    const user = userEvent.setup();
    render(<PublicGrievanceEscalationTracker6909 storageAdapter={createMemoryStorage()} />);

    const stateSelect = screen.getByLabelText('State / Union Territory *');
    await user.selectOptions(stateSelect, '');
    await user.click(screen.getByRole('button', { name: /View authority pathway/i }));

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/Select a State\/UT/i);
    expect(document.activeElement).toBe(alert);
    expect(stateSelect.getAttribute('aria-invalid')).toBe('true');
    expect(stateSelect.getAttribute('aria-describedby')).toBe('pgt-err-state');
  });

  it('supports offline banner and loading skeleton with aria-busy', () => {
    const { rerender } = render(
      <PublicGrievanceEscalationTracker6909
        initialOnline={false}
        storageAdapter={createMemoryStorage()}
      />
    );
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    rerender(
      <PublicGrievanceEscalationTracker6909
        isLoading
        storageAdapter={createMemoryStorage()}
      />
    );
    expect(screen.getByRole('tabpanel').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText(/Loading grievance workflow guidance/i)).toBeTruthy();
  });

  it('handles timeline empty state, working-day warning, and validation errors', async () => {
    const user = userEvent.setup();
    render(
      <PublicGrievanceEscalationTracker6909
        storageAdapter={createMemoryStorage()}
        initialStep="triage"
      />
    );

    await user.click(screen.getByLabelText(/State \/ Union Territory department/i));
    await user.selectOptions(screen.getByLabelText('State / Union Territory *'), 'BR');
    await user.click(screen.getByRole('button', { name: /View authority pathway/i }));

    expect(screen.getAllByText(/Bihar Lokshikayat/i).length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: /Continue to process stages/i }));

    expect(screen.getByText(/Enter a filing date or closure date above/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Calculate illustrative windows/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Enter a filing date or a closure/i);

    fireEvent.change(screen.getByLabelText(/Filing date/i), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: /Calculate illustrative windows/i }));
    expect(
      screen.getAllByText(/working days/i).some((el) => el.tagName === 'LI')
    ).toBe(true);
  });

  it('builds redacted local packet and handles opt-in local storage & clear action', async () => {
    const user = userEvent.setup();
    const storage = createMemoryStorage();
    render(
      <PublicGrievanceEscalationTracker6909
        initialStep="documents"
        storageAdapter={storage}
      />
    );

    await user.click(screen.getByLabelText(/Optional: remember non-sensitive selections/i));
    await user.type(
      screen.getByLabelText(/Short factual summary/i),
      'Contact 9876543210 about DARPG/E/2026/12345'
    );
    await user.click(screen.getByRole('button', { name: /Generate redacted preparation packet/i }));

    const preview = screen.getByText(/LOCAL PREPARATION NOTE ONLY/i);
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('DARPG/E/2026/12345');
    expect(screen.getAllByText('isPublicView: false').length).toBeGreaterThanOrEqual(2);

    await user.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(screen.queryByText(/LOCAL PREPARATION NOTE ONLY/i)).toBeNull();
  });

  it('supports empty search states in Status Decoder and Sources, plus correction prefill & URL check', async () => {
    const user = userEvent.setup();
    render(
      <PublicGrievanceEscalationTracker6909
        initialStep="status"
        storageAdapter={createMemoryStorage()}
      />
    );

    await user.type(screen.getByLabelText(/Search status remarks/i), 'nonexistent-xyz');
    expect(screen.getByText(/No status explanations matched/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reset status filter/i }));
    expect(screen.getByText(/Closed — "Does not pertain"/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: '6. Sources & Corrections' }));
    await user.type(screen.getByLabelText(/Search state, authority, or circular/i), 'zzzz-none');
    expect(screen.getByText(/No official source entries match/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Show all sources/i }));

    const haryanaCard = document.querySelector('[data-source-id="state-hr-cmwindow"]');
    const reportBtn = haryanaCard.querySelector('button');
    await user.click(reportBtn);
    const sourceSelect = screen.getByLabelText(/Source record ID/i);
    expect(sourceSelect.value).toBe('state-hr-cmwindow');
    expect(document.activeElement).toBe(sourceSelect);

    await user.type(screen.getByLabelText(/Official HTTPS URL/i), 'https://example.org/bad');
    await user.type(
      screen.getByLabelText(/Describe what changed/i),
      'Verified new URL notice with no PII. Phone 9876543210.'
    );
    await user.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => /not in the verified official source allowlist/i.test(el.textContent))).toBe(true);

    await user.clear(screen.getByLabelText(/Official HTTPS URL/i));
    await user.type(screen.getByLabelText(/Official HTTPS URL/i), 'https://www.india.gov.in/');
    await user.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const draftBox = screen.getByText(/Prepared locally with automatic redaction/i);
    expect(draftBox.textContent).not.toContain('9876543210');
  });

  it('recovers gracefully in session-only mode when localStorage access throws', () => {
    const badStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {},
      removeItem: () => {},
    };
    render(<PublicGrievanceEscalationTracker6909 storageAdapter={badStorage} />);
    expect(screen.getByText(/Local browser storage is blocked/i)).toBeTruthy();
  });
});
