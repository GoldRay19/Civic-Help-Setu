// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OlderAdultWelfareCheckNavigator from './OlderAdultWelfareCheckNavigator.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <OlderAdultWelfareCheckNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('OlderAdultWelfareCheckNavigator', () => {
  it('renders urgent vs routine guidance, privacy notice, and stale/unavailable summary counts', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Immediate danger\? Call 112 now/i)).toBeTruthy();
    expect(screen.getByText(/Routine support\? Call Elderline 14567/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(re-verify\)/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable local sources/i)).toBeTruthy();
    expect(screen.getByText(/never collects medical details/i)).toBeTruthy();
  });

  it('switches routing cleanly between urgent danger and routine support', () => {
    renderNavigator();
    fireEvent.click(screen.getByLabelText(/Immediate danger or urgent safety risk/i));
    expect(
      screen.getByRole('heading', { level: 3, name: /Urgent safety route — call 112 first/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Routine support, isolation, or office lookup/i));
    expect(
      screen.getByRole('heading', { level: 3, name: /Routine senior citizen support/i }),
    ).toBeTruthy();
  });

  it('supports keyboard tab navigation, large-text toggle, and printable cards', () => {
    renderNavigator();
    const largeBtn = screen.getByRole('button', { name: /Larger text/i });
    fireEvent.click(largeBtn);
    expect(largeBtn.getAttribute('aria-pressed')).toBe('true');

    const routerTab = screen.getByRole('tab', { name: /Quick Router/i });
    fireEvent.keyDown(routerTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Official Directory/i }).getAttribute('aria-selected')).toBe(
      'true',
    );

    const printTab = screen.getByRole('tab', { name: /Printable Cards/i });
    fireEvent.click(printTab);
    expect(screen.getByText(/Private local contacts \(fill in by hand after printing\)/i)).toBeTruthy();
  });

  it('shows empty state, stale filter results, unavailable badge, and privacy guard in directory', () => {
    renderNavigator({ initialTab: 'directory' });
    const search = screen.getByLabelText(/Search official channels/i);

    fireEvent.change(search, { target: { value: 'zzznomatch999' } });
    expect(screen.getByText(/No official channels match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    fireEvent.change(search, { target: { value: 'Flat No 12 insulin prescription' } });
    expect(screen.getByText(/Personal or medical details detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear search safely/i }));

    const statusSelect = screen.getByLabelText(/Source status/i);
    fireEvent.change(statusSelect, { target: { value: 'stale' } });
    expect(screen.getByText(/MHA Disaster Management Division/i)).toBeTruthy();

    fireEvent.change(statusSelect, { target: { value: 'unavailable' } });
    expect(screen.getByText(/District Social Welfare Officer \(DSWO\) Local Contact Feed/i)).toBeTruthy();
  });

  it('renders loading state and error state with retry and emergency fallback', () => {
    const { unmount } = renderNavigator({ initialState: 'loading' });
    expect(screen.getByText(/Loading official channel directory/i)).toBeTruthy();
    unmount();

    renderNavigator({ simulatedError: 'Directory dataset unavailable.' });
    expect(screen.getByText(/Unable to display the channel directory/i)).toBeTruthy();
    expect(screen.getByText(/Direct emergency fallback/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByText(/Quick urgency & local authority router/i)).toBeTruthy();
  });

  it('degrades gracefully when speech synthesis is unavailable', () => {
    renderNavigator({ simulateSpeechUnavailable: true });
    expect(screen.getByText(/Audio playback unavailable in this browser/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Read guidance aloud/i }));
    expect(
      screen.getByText(/Voice readout is not available in this browser/i),
    ).toBeTruthy();
  });
});
