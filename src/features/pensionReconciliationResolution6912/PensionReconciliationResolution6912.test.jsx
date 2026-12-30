// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PensionReconciliationResolution6912 from './PensionReconciliationResolution6912.jsx';
import { STORAGE_KEY } from './adapter.js';

function makeStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
    dump: () => Object.fromEntries(map.entries()),
  };
}

afterEach(() => {
  cleanup();
});

describe('PensionReconciliationResolution6912 UI', () => {
  it('renders landmarks, single h1, non-government notice, 4-tier matrix, and point-of-use links', () => {
    render(
      <PensionReconciliationResolution6912 asOfDate="2026-12-30" storageAdapter={makeStorage()} />,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getByRole('table', { name: /jurisdiction tier comparison matrix/i })).toBeTruthy();
    expect(screen.getByText(/Rule version:/i)).toBeTruthy();
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /open official portal/i }).length).toBeGreaterThan(0);
  });

  it('supports keyboard navigation across the guided workflow stepper', async () => {
    const user = userEvent.setup();
    render(
      <PensionReconciliationResolution6912 asOfDate="2026-12-30" storageAdapter={makeStorage()} />,
    );
    const firstTab = screen.getByRole('tab', { name: /decision guide/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('heading', { name: /step 2 — reconcile payment cycles/i })).toBeTruthy();
    await user.keyboard('{End}');
    expect(screen.getByRole('heading', { name: /step 5 — privacy & local storage/i })).toBeTruthy();
    await user.keyboard('{Home}');
    expect(screen.getByRole('heading', { name: /step 1 — identify your authority/i })).toBeTruthy();
  });

  it('switches jurisdiction rules dynamically (Delhi widow split and SPARSH warning)', async () => {
    const user = userEvent.setup();
    render(
      <PensionReconciliationResolution6912 asOfDate="2026-12-30" storageAdapter={makeStorage()} />,
    );
    await user.selectOptions(screen.getByLabelText(/state \/ union territory/i), 'DL');
    await user.selectOptions(screen.getByLabelText(/social pension sub-scheme/i), 'widow');
    expect(screen.getAllByText(/WCD Delhi/i).length).toBeGreaterThan(0);

    await user.selectOptions(screen.getByLabelText(/pension track/i), 'defence_sparsh');
    expect(screen.getAllByText(/Migration split/i).length).toBeGreaterThan(0);
  });

  it('renders loading and error recovery states cleanly', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <PensionReconciliationResolution6912
        initialLoading
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    expect(screen.getByRole('status', { name: /loading workflow/i })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /show workflow now/i }));
    expect(screen.getByRole('heading', { name: /step 1/i })).toBeTruthy();

    rerender(
      <PensionReconciliationResolution6912
        key="err"
        initialError="Simulated load failure"
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    expect(screen.getByRole('alert', { name: /workflow load error/i })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /retry in memory-only mode/i }));
    expect(screen.getByRole('heading', { name: /step 1/i })).toBeTruthy();
  });

  it('validates cycle entries, handles empty state, synthetic demo, and removal', async () => {
    const user = userEvent.setup();
    render(
      <PensionReconciliationResolution6912
        initialTab="reconcile"
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    expect(screen.getByText(/no payment cycles logged yet/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /add payment cycle/i }));
    expect(screen.getByText(/valid payment month/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/payment month/i), '2026-10');
    await user.type(screen.getByLabelText(/expected amount/i), '2500');
    await user.type(screen.getByLabelText(/optional ppo/i), 'PPO99887766');
    await user.click(screen.getByRole('button', { name: /add payment cycle/i }));
    expect(screen.getByText('****7766')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /remove cycle 2026-10/i }));
    expect(screen.getByText(/no payment cycles logged yet/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /load synthetic demo cycles/i }));
    expect(screen.getByText(/synthetic demo rows are loaded/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/optional notes/i), 'My OTP: 123456');
    expect(screen.getByRole('alert').textContent).toMatch(/sensitive pattern detected/i);
    await user.click(screen.getByRole('tab', { name: /sources & report/i }));
    const packet = screen.getByLabelText(/redacted escalation packet preview/i);
    expect(packet.textContent).toContain('[REDACTED-SECRET]');
    expect(packet.textContent).not.toContain('123456');
  });

  it('responds to offline events and filters status explainers including empty match', async () => {
    const user = userEvent.setup();
    render(
      <PensionReconciliationResolution6912
        initialTab="docs"
        asOfDate="2026-12-30"
        storageAdapter={makeStorage()}
      />,
    );
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getAllByText(/you are offline/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/offline — reconnect/i).length).toBeGreaterThan(0);

    await user.type(screen.getByLabelText(/search status code/i), 'no-such-code-999');
    expect(screen.getByText(/no matching status explanation found/i)).toBeTruthy();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
  });

  it('generates redacted correction draft and enforces opt-in local storage', async () => {
    const user = userEvent.setup();
    const store = makeStorage();
    render(
      <PensionReconciliationResolution6912
        initialTab="sources"
        asOfDate="2026-12-30"
        storageAdapter={store}
      />,
    );
    await user.selectOptions(screen.getByLabelText(/official source entry/i), 'doppw-pensioners-portal');
    await user.type(
      screen.getByLabelText(/what changed/i),
      'Circular version refreshed; contact test@example.com for typo.',
    );
    await user.click(screen.getByRole('button', { name: /generate redacted correction draft/i }));
    const draft = screen.getByLabelText(/generated redacted correction draft/i);
    expect(draft.textContent).toContain('Issue #6912');
    expect(draft.textContent).not.toContain('test@example.com');

    await user.click(screen.getByRole('tab', { name: /privacy & storage/i }));
    expect(store.dump()[STORAGE_KEY]).toBeUndefined();
    await user.click(screen.getByLabelText(/allow storing a redacted copy/i));
    expect(store.dump()[STORAGE_KEY]).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /clear all local data/i }));
    expect(store.dump()[STORAGE_KEY]).toBeUndefined();
  });
});
