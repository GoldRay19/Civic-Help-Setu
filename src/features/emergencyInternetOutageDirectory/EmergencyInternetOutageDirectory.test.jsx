// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyInternetOutageDirectory from './EmergencyInternetOutageDirectory.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDirectory(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyInternetOutageDirectory referenceDate="2026-12-30T12:00:00Z" {...props} />
    </MemoryRouter>
  );
}

describe('EmergencyInternetOutageDirectory UI', () => {
  it('renders single h1, non-government notice, and honest empty/unconnected live outage state by default', () => {
    renderDirectory();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Independent directory — not a government service/i)).toBeTruthy();
    expect(screen.getByText(/No live district outage notices connected/i)).toBeTruthy();
    expect(screen.getByText(/Never interpret an empty list as confirmation/i)).toBeTruthy();
  });

  it('shows stale outage notices, conflicting operator updates, superseded notices, and unavailable sources when illustrative scenarios are enabled', () => {
    renderDirectory();
    fireEvent.click(screen.getByLabelText(/Show illustrative sample scenarios/i));

    expect(screen.getByText(/Conflicting operator \/ authority updates detected/i)).toBeTruthy();
    expect(screen.getByText(/Reports restored/i)).toBeTruthy();
    expect(screen.getByText(/Reports disrupted/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(10d since last check/i)).toBeTruthy();
    expect(screen.getAllByText(/Source unavailable/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Missing verification timestamp — do not assume current/i)).toBeTruthy();
    expect(screen.getAllByText(/Superseded by newer notice/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText(/Only conflicting operator updates/i));
    expect(
      screen.getByRole('heading', { name: /Operator C update claims voice and data restored/i })
    ).toBeTruthy();
    expect(screen.queryByText(/Landslide-damaged fibre link/i)).toBeNull();
  });

  it('renders empty filter state honestly when search matches nothing', () => {
    renderDirectory({ initialIncludeExamples: true });
    fireEvent.change(screen.getByLabelText(/Search/i), {
      target: { value: 'zzzz-no-such-record-9999' },
    });
    expect(screen.getByText(/No outage notices match your current filters/i)).toBeTruthy();
  });

  it('supports keyboard tablist navigation and shows alternative channels and strict public Wi-Fi verification', () => {
    renderDirectory({ initialIncludeExamples: true });
    const outagesTab = screen.getByRole('tab', { name: /Outage Notices/i });
    outagesTab.focus();
    fireEvent.keyDown(outagesTab, { key: 'ArrowRight' });

    const altTab = screen.getByRole('tab', { name: /Alternative Channels/i });
    expect(document.activeElement).toBe(altTab);
    expect(screen.getByText(/Emergency Response Support System \(112\)/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Akashvani/i })).toBeTruthy();
    expect(screen.getAllByText(/Unconfirmed — do not assume working/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Sample District Overflow Helpline \(Unavailable\)/i)).toBeTruthy();

    fireEvent.keyDown(altTab, { key: 'ArrowRight' });
    const wifiTab = screen.getByRole('tab', { name: /Public Wi-Fi/i });
    expect(document.activeElement).toBe(wifiTab);
    expect(screen.getByText(/Directory pointer only — live hotspot status unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Excluded — not published by an official authority/i)).toBeTruthy();
    expect(screen.getByText(/Stale confirmation \(12d ago\)/i)).toBeTruthy();

    fireEvent.keyDown(wifiTab, { key: 'End' });
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Sources & Privacy/i }));

    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(document.activeElement).toBe(outagesTab);
  });

  it('renders offline contact card, handles clipboard fallback, download, and safe print preview', async () => {
    const mockPrintDoc = { title: '', body: { style: { cssText: '' }, textContent: '' } };
    const mockPrintWin = {
      document: mockPrintDoc,
      focus: vi.fn(),
      print: vi.fn(),
    };
    vi.spyOn(window, 'open').mockReturnValue(mockPrintWin);
    const originalCreateObjectUrl = URL.createObjectURL;
    const originalRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-offline-card');
    URL.revokeObjectURL = vi.fn();

    try {
      renderDirectory({ initialTab: 'offline-card' });
      const card = screen.getByLabelText(/Plain-text offline contact card/i);
      expect(card.textContent).toContain('OFFLINE EMERGENCY COMMUNICATION CARD');
      expect(card.textContent).toContain('112');
      expect(card.textContent).toContain('1077');

      fireEvent.click(screen.getByRole('button', { name: /Print plain-text card/i }));
      expect(mockPrintWin.print).toHaveBeenCalledTimes(1);
      expect(mockPrintDoc.body.textContent).toContain('OFFLINE EMERGENCY COMMUNICATION CARD');

      fireEvent.click(screen.getByRole('button', { name: /Download offline card/i }));
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Downloaded plain-text offline contact card/i)).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: /Copy text card/i }));
      expect(await screen.findByText(/Clipboard unavailable|copied as plain text/i)).toBeTruthy();
    } finally {
      URL.createObjectURL = originalCreateObjectUrl;
      URL.revokeObjectURL = originalRevokeObjectUrl;
    }
  });

  it('displays loading, error with retry, unavailable-source, and invalid-dataset states', () => {
    const { unmount: u1 } = renderDirectory({ initialLoading: true });
    expect(screen.getByText(/Loading outage directory/i)).toBeTruthy();
    u1();

    const onRetryLoad = vi.fn();
    const { unmount: u2 } = renderDirectory({
      initialError: 'Upstream gateway timed out',
      onRetryLoad,
    });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Upstream gateway timed out/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Try loading directory again/i }));
    expect(onRetryLoad).toHaveBeenCalledTimes(1);
    u2();

    const { unmount: u3 } = renderDirectory({ sourceStatus: 'unavailable' });
    expect(screen.getByText(/Upstream outage feed unavailable/i)).toBeTruthy();
    u3();

    renderDirectory({ initialDataset: { broken: true } });
    expect(screen.getByText(/Directory data could not be loaded/i)).toBeTruthy();
  });

  it('blocks credentials/private messages in local correction draft and manages opt-in storage', () => {
    const memory = new Map();
    const customStorage = {
      getItem: (k) => (memory.has(k) ? memory.get(k) : null),
      setItem: (k, v) => memory.set(k, v),
      removeItem: (k) => memory.delete(k),
    };

    renderDirectory({ initialTab: 'sources', customStorage });
    const textarea = screen.getByLabelText(/What looks outdated or conflicting/i);
    fireEvent.change(textarea, { target: { value: 'My Wi-Fi password: SecretValue123' } });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));
    expect(screen.getByText(/Blocked sensitive content/i)).toBeTruthy();

    fireEvent.change(textarea, {
      target: { value: 'Official portal URL appears stale for over 48 hours.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));
    expect(screen.getByText(/Local redacted draft only/i)).toBeTruthy();
    const draftRegion = screen.getByText(/Public view allowed: no/i);
    expect(draftRegion).toBeTruthy();

    const consentCheckbox = screen.getByLabelText(/Remember non-sensitive filter preferences/i);
    fireEvent.click(consentCheckbox);
    expect(memory.size).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: /Clear all saved data/i }));
    expect(memory.size).toBe(0);
    expect(within(document.body).getByText(/All saved preferences and current session filters were cleared/i)).toBeTruthy();
  });
});
