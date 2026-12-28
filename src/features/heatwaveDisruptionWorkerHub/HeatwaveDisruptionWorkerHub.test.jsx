// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HeatwaveDisruptionWorkerHub from './HeatwaveDisruptionWorkerHub.jsx';
import { RULE_CATALOG } from './catalog.js';

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <HeatwaveDisruptionWorkerHub today="2026-12-28" {...props} />
    </MemoryRouter>,
  );
}

describe('HeatwaveDisruptionWorkerHub UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows loading state before resolving catalog', async () => {
    let resolveLoader;
    const loader = () =>
      new Promise((resolve) => {
        resolveLoader = resolve;
      });

    renderHub({ loadData: loader });
    expect(screen.getByText(/Loading heatwave guidance/i)).toBeTruthy();

    await waitFor(() => {
      expect(typeof resolveLoader).toBe('function');
    });
    resolveLoader(RULE_CATALOG);
    await waitFor(() => {
      expect(screen.getByText(/1\. Decision Flow/i)).toBeTruthy();
    });
  });

  it('renders error state and recovers on Retry', async () => {
    let calls = 0;
    const loader = async () => {
      calls += 1;
      if (calls === 1) throw new Error('Simulated load failure');
      return RULE_CATALOG;
    };

    renderHub({ loadData: loader });
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Simulated load failure');
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    await waitFor(() => {
      expect(screen.getByText(/1\. Decision Flow/i)).toBeTruthy();
    });
  });

  it('displays offline notice when offline', async () => {
    renderHub({ initialOnline: false });
    await waitFor(() => {
      expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
    });
  });

  it('triggers emergency alert and unlisted-state fallback in guided flow', async () => {
    renderHub();
    await waitFor(() => {
      expect(screen.getByText(/1\. Decision Flow/i)).toBeTruthy();
    });

    const emergencyYes = screen.getAllByLabelText('Yes')[0];
    fireEvent.click(emergencyYes);
    expect(screen.getByRole('alert').textContent).toContain('Call 108 or 112 Immediately');

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'OTHER' } });
    expect(screen.getByText(/No state-specific rules are indexed/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation and empty filter state in Rules & Freshness', async () => {
    renderHub();
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Guided Flow/i })).toBeTruthy();
    });

    const guidedTab = screen.getByRole('tab', { name: /Guided Flow/i });
    fireEvent.keyDown(guidedTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Rules & Freshness/i }).getAttribute('aria-selected')).toBe('true');

    const search = screen.getByLabelText(/Search authority/i);
    fireEvent.change(search, { target: { value: 'no-matching-rule-xyz' } });
    expect(screen.getByText(/No rules match these filters/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(screen.getByText(/NDMA National Heat Wave Guidance Framework/i)).toBeTruthy();
  });

  it('validates and redacts personal data in Notes & Corrections tab', async () => {
    renderHub();
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Notes & Corrections/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Notes & Corrections/i }));

    // Empty submission shows validation alert
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Note/i }));
    expect(screen.getByRole('alert').textContent).toContain('Enter a reference code or a short non-personal note');

    fireEvent.change(screen.getByLabelText(/Official ticket \/ reference code/i), {
      target: { value: 'SAMADHAN-2026-8472' },
    });
    fireEvent.change(screen.getByLabelText(/Short non-personal landmark/i), {
      target: { value: 'Dry kiosk near depot, phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Note/i }));

    expect(screen.getByText('**************8472')).toBeTruthy();
    expect(screen.getAllByText(/\[REDACTED_PHONE\]/).length).toBeGreaterThanOrEqual(2);
    expect(window.localStorage.getItem('chs_heatwave_disruption_worker_notes_v1')).not.toContain('9876543210');

    // Correction draft rejects non-HTTPS URL
    fireEvent.change(screen.getByLabelText(/What needs correction/i), {
      target: { value: 'Updated PDF page number' },
    });
    fireEvent.change(screen.getByLabelText(/Suggested official HTTPS URL/i), {
      target: { value: 'http://unsafe.example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Local Correction Draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('https://');
  });

  it('switches UI language to Hindi cleanly', async () => {
    renderHub();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'हिन्दी' })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByRole('heading', { level: 1 }).textContent,
    ).toContain('लू / हीटवेव सार्वजनिक सेवा व्यवधान एवं कामगार सुरक्षा केंद्र');
  });
});
