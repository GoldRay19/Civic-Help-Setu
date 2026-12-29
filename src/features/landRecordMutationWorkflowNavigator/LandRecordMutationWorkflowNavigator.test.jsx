// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import LandRecordMutationWorkflowNavigator from './LandRecordMutationWorkflowNavigator.jsx';
import { STORAGE_KEY } from './schema.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LandRecordMutationWorkflowNavigator UI & accessibility', () => {
  it('renders a single h1, non-government boundary notice, and supports keyboard tab navigation', () => {
    render(<LandRecordMutationWorkflowNavigator storageOverride={createMemoryStorage()} />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/does NOT submit, approve, certify/i)).toBeTruthy();

    const workflowTab = screen.getByRole('tab', { name: /1\. Guided Workflow/i });
    const sourcesTab = screen.getByRole('tab', { name: /2\. Sources & Freshness/i });
    const privacyTab = screen.getByRole('tab', { name: /5\. Privacy & Storage/i });

    workflowTab.focus();
    fireEvent.keyDown(workflowTab, { key: 'ArrowRight' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(sourcesTab, { key: 'End' });
    expect(privacyTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(privacyTab, { key: 'Home' });
    expect(workflowTab.getAttribute('aria-selected')).toBe('true');
  });

  it('adapts authorities, conflicts, local-body nuances, and fallback notices by State/UT', () => {
    render(<LandRecordMutationWorkflowNavigator storageOverride={createMemoryStorage()} />);

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'RJ' } });
    expect(screen.getByText(/Portal conflict \/ transition flagged/i)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /apnakhata\.rajasthan\.gov\.in/i })
    ).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'KA' } });
    const landCategory = screen.getByLabelText(/Land \/ Property category/i);
    fireEvent.change(landCategory, { target: { value: 'rural_residential_abadi' } });
    expect(screen.getByText(/Separate local-body check required/i)).toBeTruthy();
    expect(screen.getByTestId('source-card-ka-eswathu')).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'OTHER' } });
    expect(screen.getByText(/State rules not bundled/i)).toBeTruthy();
    expect(screen.getByText(/no universal rules applied/i)).toBeTruthy();
  });

  it('shows loading, error with retry, and offline states cleanly', () => {
    const { rerender } = render(
      <LandRecordMutationWorkflowNavigator
        initialLoading
        storageOverride={createMemoryStorage()}
      />
    );
    expect(screen.getByText(/Loading jurisdiction rules/i)).toBeTruthy();

    const onRetry = vi.fn();
    rerender(
      <LandRecordMutationWorkflowNavigator
        loadError="Synthetic load failure"
        onRetry={onRetry}
        storageOverride={createMemoryStorage()}
      />
    );
    expect(screen.getByRole('alert').textContent).toContain('Synthetic load failure');
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tab', { name: /1\. Guided Workflow/i })).toBeTruthy();

    rerender(
      <LandRecordMutationWorkflowNavigator
        initialOffline
        storageOverride={createMemoryStorage()}
      />
    );
    expect(screen.getByText(/You are offline/i)).toBeTruthy();

    rerender(
      <LandRecordMutationWorkflowNavigator storageOverride={createMemoryStorage()} />
    );
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/You are offline/i)).toBeNull();
  });

  it('handles Sources tab empty state, validation, non-HTTPS URL rejection, and redacted local report draft', () => {
    render(<LandRecordMutationWorkflowNavigator storageOverride={createMemoryStorage()} />);
    fireEvent.click(screen.getByRole('tab', { name: /2\. Sources & Freshness/i }));

    const searchInput = screen.getByLabelText(/Search title, authority, or gap/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz-term' } });
    expect(screen.getByText(/No official sources matched these filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    expect(screen.getByTestId('source-card-central-dolr')).toBeTruthy();

    const desc = screen.getByLabelText(/Describe what changed or looks wrong/i);
    const urlInput = screen.getByLabelText(/Suggested official HTTPS URL/i);
    fireEvent.change(desc, { target: { value: 'short' } });
    fireEvent.change(urlInput, { target: { value: 'http://insecure.example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local draft/i }));
    expect(screen.getByText(/at least 10 characters/i)).toBeTruthy();
    expect(screen.getByText(/must use HTTPS on an allowlisted/i)).toBeTruthy();

    fireEvent.change(urlInput, { target: { value: 'https://dolr.gov.in/' } });
    fireEvent.change(desc, {
      target: { value: 'Circular link moved; contact 9876543210 for screenshot' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Prepare redacted local draft/i }));

    const pre = screen.getByText(/Copy-ready redacted report draft/i).closest('.lmwn-output-box');
    expect(pre.textContent).not.toContain('9876543210');
    expect(pre.textContent).toContain('[REDACTED_PHONE]');
  });

  it('tracks document preparation checklist, language toggle, and escalation boundary links', () => {
    render(<LandRecordMutationWorkflowNavigator storageOverride={createMemoryStorage()} />);

    const langSelect = screen.getByLabelText(/Display language/i);
    fireEvent.change(langSelect, { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('भूमि अभिलेख');

    fireEvent.click(screen.getByRole('tab', { name: /3\. दस्तावेज़ और स्थिति/i }));
    const checkboxes = within(screen.getByRole('tabpanel')).getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByRole('heading', { name: /1 \/ \d+ ready/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear checklist selections/i }));
    expect(screen.getByRole('heading', { name: /0 \/ \d+ ready/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. अपील और एस्केलेशन/i }));
    expect(screen.getByText(/CPGRAMS Scope Limit/i)).toBeTruthy();
    expect(screen.getByTestId('source-card-central-ecourts')).toBeTruthy();
    expect(screen.getByTestId('source-card-central-nalsa')).toBeTruthy();
  });

  it('keeps data out of storage until opt-in, redacts notes, masks references, and deletes on opt-out', () => {
    const storage = createMemoryStorage();
    render(<LandRecordMutationWorkflowNavigator storageOverride={storage} />);

    fireEvent.click(screen.getByRole('tab', { name: /5\. Privacy & Storage/i }));
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    const refInput = screen.getByLabelText(/Official acknowledgement \/ diary ref/i);
    fireEvent.change(refInput, { target: { value: 'MUT-2026-445566' } });
    expect(screen.getByText('****5566')).toBeTruthy();

    const notesInput = screen.getByLabelText(/Checklist questions or hearing notes/i);
    fireEvent.change(notesInput, { target: { value: 'Check Aadhaar 1234 5678 9012 offline' } });
    expect(screen.getByText(/Sensitive information detected/i)).toBeTruthy();

    const optIn = screen.getByLabelText(/Opt in to local browser storage/i);
    fireEvent.click(optIn);
    const saved = storage.getItem(STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(saved).not.toContain('1234 5678 9012');
    expect(saved).toContain('****5566');

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted summary/i }));
    expect(screen.getByText(/Generated preparation summary/i)).toBeTruthy();

    fireEvent.click(optIn);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(screen.queryByText(/Generated preparation summary/i)).toBeNull();
  });

  it('announces graceful clipboard fallback when clipboard API is unavailable', async () => {
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockRejectedValue(new Error('Denied')),
      },
    });
    try {
      render(<LandRecordMutationWorkflowNavigator storageOverride={createMemoryStorage()} />);
      fireEvent.click(screen.getByRole('tab', { name: /5\. Privacy & Storage/i }));
      fireEvent.click(screen.getByRole('button', { name: /Generate redacted summary/i }));
      fireEvent.click(screen.getByRole('button', { name: /Copy summary/i }));
      expect(await screen.findByText(/Clipboard unavailable/i)).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: originalClipboard,
      });
    }
  });
});
