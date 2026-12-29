// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import PensionDisbursementReconciliation from './PensionDisbursementReconciliation.jsx';

function makeStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
    _data: data,
  };
}

describe('PensionDisbursementReconciliation UI', () => {
  beforeEach(() => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-government disclaimer, and official source links at point of use', () => {
    render(<PensionDisbursementReconciliation storageAdapter={makeStorage()} />);
    expect(screen.getAllByRole('heading', { level: 1 }).length).toBe(1);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();

    const links = screen.getAllByRole('link', { name: /Open official source/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
    }
  });

  it('supports keyboard tab navigation across all five tabs', () => {
    render(<PensionDisbursementReconciliation storageAdapter={makeStorage()} />);
    const navTab = screen.getByRole('tab', { name: 'Guided Navigator' });
    navTab.focus();
    fireEvent.keyDown(navTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Ledger Reconciliation' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Ledger Reconciliation' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Privacy & Storage' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Guided Navigator' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Guided Navigator' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe('true');
  });

  it('updates authorities dynamically for Delhi split-department and Tamil Nadu migrated URL warnings', () => {
    render(<PensionDisbursementReconciliation storageAdapter={makeStorage()} />);

    fireEvent.change(screen.getByLabelText('State / UT / Track profile'), { target: { value: 'delhi_nct' } });
    expect(screen.getAllByText(/socialwelfare\.delhi\.gov\.in/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Welfare scheme subtype'), { target: { value: 'widow' } });
    expect(screen.getAllByText(/wcd\.delhi\.gov\.in/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Pension administration track'), { target: { value: 'state_employee' } });
    fireEvent.change(screen.getByLabelText('State / UT / Track profile'), { target: { value: 'tamil_nadu' } });
    expect(screen.getAllByText(/cag\.gov\.in/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/agae\.tn\.nic\.in/i).length).toBeGreaterThanOrEqual(1);
  });

  it('handles ledger validation errors, empty state, synthetic sample loading, and row removal', () => {
    render(<PensionDisbursementReconciliation initialTab="ledger" storageAdapter={makeStorage()} />);
    expect(screen.getByText(/No payment entries logged yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add month entry' }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Load synthetic example' }));
    expect(screen.getByText('₹9,000')).toBeTruthy();
    expect(screen.getByText(/Returned payment detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove entry for 2026-10' }));
    expect(screen.getByText('₹6,500')).toBeTruthy();
  });

  it('tracks document preparation checklist progress and filters sources with PII-redacted reporting', () => {
    render(<PensionDisbursementReconciliation initialTab="documents" storageAdapter={makeStorage()} />);
    const checkbox = screen.getByLabelText(/Updated bank\/post-office passbook/i);
    expect(checkbox.checked).toBe(false);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText(/1 of \d+ ready/)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Freshness' }));
    fireEvent.change(screen.getByLabelText('Verification status'), { target: { value: 'unavailable' } });
    expect(screen.getByRole('heading', { name: /West Bengal Jai Bangla Social Security Portal/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What changed or conflicts/i), {
      target: { value: 'Portal lookup down; email test@example.com for details please.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Generate redacted draft' }));
    const preview = screen.getByText(/\[REDACTED-EMAIL\]/);
    expect(preview.textContent).toContain('[REDACTED-EMAIL]');
    expect(preview.textContent).not.toContain('test@example.com');
  });

  it('enforces opt-in consent storage and clears local data immediately', () => {
    const store = makeStorage();
    render(<PensionDisbursementReconciliation initialTab="privacy" storageAdapter={store} />);
    const toggle = screen.getByLabelText(/Save my selections/i);
    expect(toggle.checked).toBe(false);
    expect(store._data.size).toBe(0);

    fireEvent.click(toggle);
    expect(toggle.checked).toBe(true);
    expect(store._data.size).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'Clear all local data' }));
    expect(store._data.size).toBe(0);
    expect(toggle.checked).toBe(false);
  });

  it('renders loading, error with retry, and offline states cleanly', () => {
    const first = render(
      <PensionDisbursementReconciliation initialLoading={true} storageAdapter={makeStorage()} />,
    );
    expect(screen.getByText(/Loading pension reconciliation workspace/i)).toBeTruthy();
    first.unmount();

    render(
      <PensionDisbursementReconciliation
        initialLoading={false}
        initialError="Simulated initialization failure."
        storageAdapter={makeStorage()}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Simulated initialization failure.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading workspace' }));
    expect(screen.getByRole('tab', { name: 'Guided Navigator' })).toBeTruthy();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/You are currently offline/i)).toBeNull();
  });
});
