// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import LandMutationInheritanceAppealGuide, {
  GuideErrorBoundary,
} from './LandMutationInheritanceAppealGuide.jsx';
import { STORAGE_KEY } from './schema.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    has: (key) => store.has(key),
    raw: (key) => store.get(key),
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LandMutationInheritanceAppealGuide UI (#6893)', () => {
  it('renders scope notice, accessible tabs, and point-of-use official links with freshness badges', () => {
    const storage = createMemoryStorage();
    render(<LandMutationInheritanceAppealGuide storageOverride={storage} />);

    expect(screen.getByText(/NOT accept applications/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Skip to main workflow content/i })).toBeTruthy();
    expect(screen.getByRole('tablist')).toBeTruthy();

    // Default state MH surfaces aging Mahabhumi warning and HTTPS links
    expect(screen.getAllByText(/Outdated — re-verify/i).length).toBeGreaterThanOrEqual(2);
    const portalLink = screen.getByRole('link', { name: /https:\/\/bhulekh\.mahabhumi\.gov\.in\//i });
    expect(portalLink.getAttribute('rel')).toBe('noopener noreferrer');
    expect(portalLink.getAttribute('href')).toBe('https://bhulekh.mahabhumi.gov.in/');
    // Default is memory-only: nothing persisted without explicit opt-in
    expect(storage.has(STORAGE_KEY)).toBe(false);
  });

  it('supports keyboard tab navigation (ArrowRight, End, Home, ArrowLeft)', () => {
    render(<LandMutationInheritanceAppealGuide storageOverride={createMemoryStorage()} />);
    const navTab = screen.getByRole('tab', { name: /Guided Navigator/i });
    navTab.focus();

    fireEvent.keyDown(navTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /Documents & Checklist/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    const privacyTab = screen.getByRole('tab', { name: /Privacy & Local Notes/i });
    expect(privacyTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(privacyTab, { key: 'Home' });
    expect(navTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(navTab, { key: 'ArrowLeft' });
    expect(privacyTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows validation errors, jurisdiction switches, loading state, offline recovery, and Hindi UI chrome', () => {
    render(<LandMutationInheritanceAppealGuide storageOverride={createMemoryStorage()} />);

    // Invalid date ordering validation
    fireEvent.change(screen.getByLabelText(/Application \/ submission date/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText(/Notice date/i), {
      target: { value: '2026-12-10' },
    });
    expect(screen.getByText(/cannot be earlier than the application date/i)).toBeTruthy();

    // Switch to OTHER fallback and verify honest refusal
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByText(/intentionally refuses to substitute another State/i)).toBeTruthy();

    // Offline and online event announcements
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.getByText(/Connection restored/i)).toBeTruthy();

    // Switch language to Hindi
    fireEvent.change(screen.getByLabelText(/Language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByText(/भूमि अभिलेख नामांतरण/i)).toBeTruthy();
  });

  it('renders loading skeleton state and error boundary fallback cleanly', () => {
    const { unmount } = render(
      <LandMutationInheritanceAppealGuide isLoading storageOverride={createMemoryStorage()} />,
    );
    expect(screen.getByText(/Loading jurisdiction rules/i)).toBeTruthy();
    unmount();

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenChild() {
      throw new Error('simulated crash');
    }
    render(
      <GuideErrorBoundary>
        <BrokenChild />
      </GuideErrorBoundary>,
    );
    expect(screen.getByText(/Something went wrong in this guide/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reload workflow view/i })).toBeTruthy();
    errorSpy.mockRestore();
  });

  it('supports empty source filter reset and sanitized correction-report drafts', () => {
    render(<LandMutationInheritanceAppealGuide storageOverride={createMemoryStorage()} />);

    fireEvent.click(screen.getByRole('tab', { name: /Sources & Freshness/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'does-not-exist-xyz' },
    });
    expect(screen.getByText(/No official sources match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear search and filters/i }));
    expect(screen.getAllByText(/Department of Land Resources/i).length).toBeGreaterThanOrEqual(1);

    // Report issue button routes straight to Correction tab
    const reportButtons = screen.getAllByRole('button', { name: /Report issue/i });
    fireEvent.click(reportButtons[0]);
    expect(screen.getByRole('tab', { name: /Report Correction/i }).getAttribute('aria-selected')).toBe('true');

    // Empty description validation
    fireEvent.click(screen.getByRole('button', { name: /Save redacted local draft/i }));
    expect(screen.getByText(/Describe what is outdated/i)).toBeTruthy();

    // Disallowed URL validation
    fireEvent.change(screen.getByLabelText(/Describe what changed/i), {
      target: { value: 'Phone 9876543210 noticed broken redirect' },
    });
    expect(screen.getByText(/Sensitive data detected:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://evil.example.com/fake' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save redacted local draft/i }));
    expect(screen.getByText(/Suggested URL must be a credential-free HTTPS/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://dolr.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save redacted local draft/i }));
    expect(screen.getByText(/Saved local draft/i)).toBeTruthy();
    expect(screen.queryByText('9876543210')).toBeNull();
  });

  it('enforces opt-in storage, redacts private notes, and clears browser storage immediately', () => {
    const storage = createMemoryStorage();
    render(<LandMutationInheritanceAppealGuide storageOverride={storage} />);

    fireEvent.click(screen.getByRole('tab', { name: /Privacy & Local Notes/i }));

    // Add a sensitive note while in memory-only mode
    fireEvent.change(screen.getByLabelText(/Short label/i), { target: { value: 'Follow-up' } });
    fireEvent.change(screen.getByLabelText(/Official docket/i), { target: { value: 'MUT20269876' } });
    fireEvent.change(screen.getByLabelText(/Factual follow-up note/i), {
      target: { value: 'Shared Aadhaar 1234 5678 9012 accidentally' },
    });
    expect(screen.getByText(/Redaction warning:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Add private note/i }));

    expect(screen.getByText('****9876')).toBeTruthy();
    expect(screen.queryByText('1234 5678 9012')).toBeNull();
    expect(storage.has(STORAGE_KEY)).toBe(false);

    // Explicit opt-in persists redacted note
    fireEvent.click(screen.getByLabelText(/Allow saving redacted drafts/i));
    expect(storage.has(STORAGE_KEY)).toBe(true);
    expect(storage.raw(STORAGE_KEY)).not.toContain('1234 5678 9012');
    expect(storage.raw(STORAGE_KEY)).toContain('****9876');

    // Clear all removes key immediately
    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(storage.has(STORAGE_KEY)).toBe(false);
    expect(screen.getByText(/No private notes added in this session/i)).toBeTruthy();
  });
});
