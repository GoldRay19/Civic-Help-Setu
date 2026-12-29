// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InformalWorkerEShramHub from './InformalWorkerEShramHub.jsx';
import { STORAGE_KEY, clearHubStorage } from './storage.js';

function renderHub() {
  return render(
    <MemoryRouter>
      <InformalWorkerEShramHub />
    </MemoryRouter>
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearHubStorage();
});

afterEach(() => {
  cleanup();
});

describe('InformalWorkerEShramHub workspace', () => {
  it('renders single h1, safeguards, zero initial localStorage writes, and supports keyboard tabs', () => {
    const { container } = renderHub();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Registration Alone Does Not Guarantee Benefits/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const firstTab = screen.getByRole('tab', { name: /1\. Route & Guidance/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Where to Correct Each Field/i })).toBeTruthy();

    const secondTab = screen.getByRole('tab', { name: /2\. e-Shram vs Upstream/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(
      screen.getByRole('heading', { name: /Administrator Maintenance Console/i })
    ).toBeTruthy();
  });

  it('supports bilingual switch, UI state previews, and fraud alert branching', () => {
    renderHub();

    fireEvent.click(screen.getByLabelText(/Someone asked for OTP, APK install/i));
    expect(screen.getByRole('alert').textContent).toContain('1930');

    fireEvent.click(screen.getByRole('button', { name: 'Loading' }));
    expect(screen.getByText(/Loading official-source catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Empty' }));
    expect(screen.getByText(/No active profile selected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Error' }));
    expect(screen.getByText(/NO_LIVE_INTEGRATION/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Ready' }));
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', { name: /असंगठित श्रमिक ई-श्रम प्रोफ़ाइल सुधार/i })
    ).toBeTruthy();
  });

  it('filters schemes, queues a gap report, and surfaces it inside the Admin Console', () => {
    renderHub();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Benefit Discovery/i }));
    fireEvent.change(screen.getByLabelText(/Search scheme/i), { target: { value: 'zzz_none' } });
    expect(screen.getByText(/No schemes match this filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset scheme filters/i }));
    expect(screen.getByRole('heading', { name: /PM-SYM/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Gap/i }));
    fireEvent.change(screen.getByLabelText(/Affected State\/UT/i), { target: { value: 'Bihar' } });
    fireEvent.change(screen.getByLabelText(/Summary/i), {
      target: { value: 'Need verified Bihar State board URL from official labour portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue Local Gap Report/i }));
    expect(screen.getByText(/Gap report queued locally/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /9\. Admin Console/i }));
    expect(screen.getByText(/Need verified Bihar State board URL/i)).toBeTruthy();
  });

  it('writes to localStorage only after opt-in consent and clears via wipe button', () => {
    renderHub();
    const consent = screen.getByLabelText(/Save my non-sensitive workspace progress/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(consent);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear all saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
