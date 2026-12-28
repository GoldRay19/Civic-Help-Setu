// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import MigrantBenefitPortabilityRecoveryGuide from './MigrantBenefitPortabilityRecoveryGuide.jsx';
import { STORAGE_KEY, clearGuideState } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <MigrantBenefitPortabilityRecoveryGuide {...props} />
    </MemoryRouter>,
  );
}

describe('MigrantBenefitPortabilityRecoveryGuide UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearGuideState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-determination disclaimer, and accessible tablist', () => {
    renderGuide();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Independent Information & Navigation Aid Only/i)).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(7);
  });

  it('supports keyboard navigation across tabs (ArrowRight, ArrowLeft, Home, End)', async () => {
    const user = userEvent.setup();
    renderGuide();

    const firstTab = screen.getByRole('tab', { name: /1\. Decision Triage/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /2\. Authorities & Portability/i }).getAttribute('aria-selected'),
    ).toBe('true');

    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /7\. Report Correction/i }).getAttribute('aria-selected'),
    ).toBe('true');

    await user.keyboard('{Home}');
    expect(
      screen.getByRole('tab', { name: /1\. Decision Triage/i }).getAttribute('aria-selected'),
    ).toBe('true');
  });

  it('shows official links with rel="noopener noreferrer" and freshness metadata at point of use', () => {
    renderGuide({ initialTab: 'authority' });
    const links = document.querySelectorAll('a[target="_blank"]');
    expect(links.length).toBeGreaterThan(0);
    links.forEach((link) => {
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    });
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Rule /i).length).toBeGreaterThan(0);
  });

  it('supports loading, empty, and error states with retry action', async () => {
    const user = userEvent.setup();

    const { unmount } = renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading portability & recovery rules/i)).toBeTruthy();
    unmount();

    const emptyView = renderGuide({ initialViewState: 'empty' });
    expect(screen.getByText(/No matching benefits or documents selected/i)).toBeTruthy();
    emptyView.unmount();

    renderGuide({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to display guidance/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('shows offline banner when navigator.onLine becomes false', async () => {
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
    try {
      renderGuide();
      expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    } finally {
      if (original) {
        Object.defineProperty(window.navigator, 'onLine', original);
      } else {
        delete window.navigator.onLine;
      }
    }
  });

  it('validates invalid dates and shows live sensitive-data warning in notes', async () => {
    const user = userEvent.setup();
    renderGuide();

    const dateInput = screen.getByLabelText(/Last Known Record Update Date/i);
    await user.type(dateInput, '2026-02-30');
    expect(screen.getByText(/Enter a valid calendar date/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /3\. Document Recovery/i }));
    const notes = screen.getByLabelText(/Personal Preparation Notes/i);
    await user.type(notes, 'Phone 9876543210');
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/i)).toBeTruthy();
  });

  it('gates localStorage behind explicit consent and clears cleanly', async () => {
    const user = userEvent.setup();
    renderGuide();

    const consent = screen.getByLabelText(/Allow saving redacted workflow progress/i);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(consent);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: /Clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('switches language to Hindi cleanly and generates local correction draft', async () => {
    const user = userEvent.setup();
    renderGuide({ initialTab: 'correction' });

    await user.type(screen.getByLabelText(/Affected Geography/i), 'Delhi (NCT)');
    await user.type(
      screen.getByLabelText(/Issue Summary/i),
      'Delhi labour portal snapshot is older than 180 days and needs review.',
    );
    await user.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByTestId('correction-draft-output')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Language/i), 'hi');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /प्रवासी श्रमिक अंतर-राज्यीय लाभ पोर्टेबिलिटी/i,
      }),
    ).toBeTruthy();
  });
});
