// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import PensionReconciliationGuide6892 from './PensionReconciliationGuide6892.jsx';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    _map: map,
  };
}

describe('PensionReconciliationGuide6892 UI & accessibility', () => {
  beforeEach(() => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-government notice, skip link, and point-of-use official source metadata', () => {
    render(<PensionReconciliationGuide6892 asOfDate="2026-12-30" storageAdapter={makeStorage()} />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Skip to active workflow panel/i })).toBeTruthy();

    const links = screen.getAllByRole('link', { name: /Open official source/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
    }
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Rule \/ Notice/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tab navigation across all five tabs', () => {
    render(<PensionReconciliationGuide6892 asOfDate="2026-12-30" storageAdapter={makeStorage()} />);
    const guideTab = screen.getByRole('tab', { name: 'Decision Guide' });
    guideTab.focus();

    fireEvent.keyDown(guideTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Reconciliation' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Reconciliation' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Privacy & Storage' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Decision Guide' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Decision Guide' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Privacy & Storage' }).getAttribute('aria-selected')).toBe('true');
  });

  it('updates guidance dynamically for Delhi WCD split, Tamil Nadu migration, and NPS/PFRDA track', () => {
    render(<PensionReconciliationGuide6892 asOfDate="2026-12-30" storageAdapter={makeStorage()} />);
    fireEvent.change(screen.getByLabelText('State / Union Territory'), { target: { value: 'DL' } });
    fireEvent.change(screen.getByLabelText('Social Pension Category'), { target: { value: 'widow' } });
    expect(screen.getByText(/WCD Delhi/i, { selector: 'li' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Pension Track'), { target: { value: 'state_employee' } });
    fireEvent.change(screen.getByLabelText('State / Union Territory'), { target: { value: 'TN' } });
    expect(screen.getAllByText(/agae\.tn\.nic\.in/i, { selector: 'li' }).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Pension Track'), { target: { value: 'nps_pfrda' } });
    expect(screen.getByText(/Pension Sahayak/i, { selector: 'h3' })).toBeTruthy();
  });

  it('supports loading, error with retry, and offline/online state banners', () => {
    const { rerender } = render(
      <PensionReconciliationGuide6892 initialLoading asOfDate="2026-12-30" storageAdapter={makeStorage()} />,
    );
    expect(screen.getByText(/Loading pension reconciliation guide/i)).toBeTruthy();

    rerender(
      <PensionReconciliationGuide6892
        key="err"
        initialError="Simulated failure"
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('Simulated failure');
    fireEvent.click(screen.getByRole('button', { name: /Retry loading workspace/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
    expect(screen.getAllByText(/requires internet/i).length).toBeGreaterThan(0);

    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/You are currently offline/i)).toBeNull();
  });

  it('handles reconciliation empty state, validation errors, valid add, demo cycles, and draft preview', () => {
    render(
      <PensionReconciliationGuide6892
        initialTab="reconcile"
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    expect(screen.getByText(/No payment cycles logged yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Payment Month (YYYY-MM)'), { target: { value: '2026-99' } });
    fireEvent.click(screen.getByRole('button', { name: /Add payment cycle/i }));
    expect(screen.getByRole('alert').textContent).toContain('YYYY-MM');

    fireEvent.click(screen.getByRole('button', { name: /Load synthetic demo cycles/i }));
    expect(screen.getByText(/Synthetic demonstration data loaded/i)).toBeTruthy();
    expect(screen.getByText('Rs 8500.00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview redacted summary draft/i }));
    expect(screen.getByText(/isPublicView: false/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear cycles/i }));
    expect(screen.getByText(/No payment cycles logged yet/i)).toBeTruthy();
  });

  it('updates document checklist progress and status explainer search empty state', () => {
    render(
      <PensionReconciliationGuide6892
        initialTab="prepare"
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    const bar = screen.getByRole('progressbar', { name: /Document preparation progress/i });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(bar.getAttribute('aria-valuenow')).toBe('1');

    fireEvent.change(screen.getByLabelText(/Search status terms/i), { target: { value: 'zzz-nothing' } });
    expect(screen.getByText(/No status explanations match your filter/i)).toBeTruthy();
  });

  it('enforces privacy-minimized storage opt-in/out and redacted correction-report validation', () => {
    const store = makeStorage();
    render(
      <PensionReconciliationGuide6892
        initialTab="privacy"
        asOfDate="2026-12-30"
        storageAdapter={store}
      />,
    );
    const notes = screen.getByLabelText(/Private Reconciliation Notes/i);
    fireEvent.change(notes, { target: { value: 'Call 9876543210, otp: 123456' } });
    expect(screen.getByText(/Sensitive data detected/i)).toBeTruthy();
    expect(store._map.size).toBe(0);

    const optIn = screen.getByRole('checkbox');
    fireEvent.click(optIn);
    expect(store._map.size).toBe(1);
    expect([...store._map.values()][0]).not.toContain('9876543210');

    fireEvent.click(optIn);
    expect(store._map.size).toBe(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Report' }));
    fireEvent.change(screen.getByLabelText(/Optional Replacement Official HTTPS URL/i), {
      target: { value: 'https://untrusted.example.com/pension' },
    });
    fireEvent.change(screen.getByLabelText(/What changed/i), {
      target: { value: 'Updated portal notice; phone 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('allowlisted');

    fireEvent.change(screen.getByLabelText(/Optional Replacement Official HTTPS URL/i), {
      target: { value: 'https://cpao.nic.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const draft = screen.getByText(/Generated Local Draft/i).nextElementSibling.textContent;
    expect(draft).not.toContain('9876543210');
    expect(draft).toContain('isPublicView: false');
  });
});
