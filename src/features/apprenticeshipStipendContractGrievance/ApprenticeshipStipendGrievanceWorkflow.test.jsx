// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ApprenticeshipStipendGrievanceWorkflow from './ApprenticeshipStipendGrievanceWorkflow.jsx';
import { STORAGE_KEY } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <ApprenticeshipStipendGrievanceWorkflow {...props} />
    </MemoryRouter>
  );
}

describe('ApprenticeshipStipendGrievanceWorkflow UI', () => {
  it('renders a single h1, non-government notice, helplines, and inline source metadata', () => {
    const { container } = renderWorkflow();
    expect(container.querySelectorAll('h1').length).toBe(1);
    expect(screen.getByText(/Information & Navigation Aid Only/i)).toBeTruthy();
    expect(screen.getByText(/112/)).toBeTruthy();
    expect(screen.getByText(/15100/)).toBeTruthy();
    expect(screen.getByText(/1930/)).toBeTruthy();
    expect(screen.getByTestId('source-inline-src_naps')).toBeTruthy();
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, End, Home)', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    const firstTab = screen.getByRole('tab', { name: /1\. Decision Points/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: /2\. Authorities/i }).getAttribute('aria-selected')).toBe(
      'true'
    );
    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /7\. Report Correction/i }).getAttribute('aria-selected')
    ).toBe('true');
    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates authority routing when switching to unregistered trainee and unmapped State/UT', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'unmapped_state_ut');
    await user.selectOptions(
      screen.getByLabelText(/Engagement \/ Statutory Pathway/i),
      'unregistered_trainee_or_worker'
    );
    expect(screen.getByText(/\[UNAVAILABLE\]/)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /2\. Authorities/i }));
    expect(screen.getByRole('heading', { name: /SAMADHAN/i })).toBeTruthy();
  });

  it('shows empty state when source filters match nothing and supports reset', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    await user.click(screen.getByRole('tab', { name: /6\. Official Sources/i }));
    await user.selectOptions(screen.getByLabelText(/Filter by Tier/i), 'district');
    await user.selectOptions(screen.getByLabelText(/Filter by Data Status/i), 'outdated');
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Gazette of India/i)).toBeTruthy();
  });

  it('renders loading, offline, and error states with retry recovery', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWorkflow({ initialViewState: 'loading', initialOnline: false });
    expect(screen.getByText(/Preparing guided workflow/i)).toBeTruthy();
    expect(screen.getByText(/Offline — local guidance works/i)).toBeTruthy();
    unmount();

    renderWorkflow({ initialViewState: 'error', initialError: 'Simulated failure' });
    expect(screen.getByRole('alert')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /1\. Decision Points/i })).toBeTruthy();
  });

  it('toggles language (en/hi) and gates localStorage behind explicit consent', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    const consent = screen.getByLabelText(/Save my workflow selections locally/i);
    await user.click(consent);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: /Clear Saved Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(screen.getByRole('button', { name: /हिंदी में देखें/i }));
    expect(screen.getByText(/केवल सूचना एवं मार्गदर्शन सहायता/i)).toBeTruthy();
  });

  it('blocks PII inside correction report drafts without echoing raw sensitive values', async () => {
    const user = userEvent.setup();
    renderWorkflow();

    await user.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/Affected State\/UT/i), {
      target: { value: 'Maharashtra NAPS desk' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Correction Summary/i), {
      target: { value: 'Please call 9876543210 because the official stipend circular changed.' },
    });
    await user.click(screen.getByRole('button', { name: /Generate Local Unsent Draft/i }));

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toMatch(/Privacy check blocked draft/i);
    expect(alert.textContent).not.toContain('9876543210');
  });
});
