// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyDrainageSewageNavigator from './EmergencyDrainageSewageNavigator.jsx';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyDrainageSewageNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyDrainageSewageNavigator UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders loading, error with retry recovery, offline, and stale-data states', () => {
    renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading drainage and sewage reporting navigator/i)).toBeTruthy();
    cleanup();

    renderWorkspace({ simulateLoadError: true, simulateOffline: true });
    expect(screen.getByRole('alert').textContent).toContain('EDSN_INIT_ERROR');
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/Some sources need re-verification:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('supports keyboard tab switching and toggles plain-language and low-bandwidth modes', () => {
    renderWorkspace();
    const triageTab = screen.getByRole('tab', { name: 'Report & Triage' });
    triageTab.focus();
    fireEvent.keyDown(triageTab, { key: 'ArrowRight' });
    const routingTab = screen.getByRole('tab', { name: 'Routing & Escalation' });
    expect(routingTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(routingTab, { key: 'End' });
    const sourcesTab = screen.getByRole('tab', { name: 'Sources & Status' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Unavailable live feeds:/i)).toBeTruthy();

    const plainBtn = screen.getByRole('button', { name: /Plain language:/i });
    fireEvent.click(plainBtn);
    expect(plainBtn.getAttribute('aria-pressed')).toBe('false');

    const lowBwBtn = screen.getByRole('button', { name: /Low-bandwidth mode:/i });
    fireEvent.click(lowBwBtn);
    expect(lowBwBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('escalates urgency immediately on hazard flags and allows saving an incomplete local draft', () => {
    renderWorkspace();
    const manholeFlag = screen.getByLabelText(/Open, broken, or missing manhole/i);
    fireEvent.click(manholeFlag);
    expect(screen.getByRole('alert').textContent).toContain('Immediate life-safety emergency');

    fireEvent.change(screen.getByLabelText(/Short report title/i), {
      target: { value: 'Missing cover outside bus stop' },
    });
    // City, ward, and landmark left blank -> incomplete draft allowed locally
    fireEvent.click(screen.getByRole('button', { name: /Save incomplete draft locally/i }));
    expect(screen.getByRole('heading', { name: /Missing cover outside bus stop/i })).toBeTruthy();
    expect(screen.getByText('Incomplete location')).toBeTruthy();
    expect(screen.getByText('Not submitted')).toBeTruthy();
  });

  it('surfaces duplicate matches, links follow-ups, updates status history, and gates exports', () => {
    renderWorkspace({ initialTab: 'reports' });
    expect(screen.getByText(/No local drainage reports saved yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load synthetic samples/i }));
    expect(
      screen.getByRole('heading', { name: /Illustrative Sample — Market Road manhole overflow/i }),
    ).toBeTruthy();

    // Export buttons stay disabled until user acknowledges non-submission & privacy
    const copyBtn = screen.getByRole('button', { name: /Copy draft text/i });
    expect(copyBtn.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/I understand this export is a local draft/i));
    expect(copyBtn.disabled).toBe(false);

    // Go back to triage and enter matching report details to trigger duplicate detection
    fireEvent.click(screen.getByRole('tab', { name: 'Report & Triage' }));
    fireEvent.change(screen.getByLabelText(/State \/ UT/i), { target: { value: 'DL' } });
    fireEvent.change(screen.getByLabelText(/City \/ District/i), {
      target: { value: 'Central Delhi (Synthetic)' },
    });
    fireEvent.change(screen.getByLabelText(/Ward, Zone, or Panchayat label/i), {
      target: { value: 'Sample Ward 12' },
    });
    fireEvent.change(screen.getByLabelText(/Nearest public landmark/i), {
      target: { value: 'East Bus Stand Junction' },
    });
    fireEvent.change(screen.getByLabelText(/Short report title/i), {
      target: { value: 'Market Road manhole overflow again' },
    });

    expect(screen.getByText(/Possible duplicate or recurring report found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Log as follow-up on this report/i }));
    // Switched to reports tab and appended reopened event to existing sample report
    expect(screen.getByText(/Status history \(3 events\)/i)).toBeTruthy();
  });

  it('rejects unsafe SVG/double-extension photo attachments in Safety & Evidence tab', async () => {
    renderWorkspace({ initialTab: 'evidence' });
    expect(screen.getByText(/Never do these \(no DIY cleanup\)/i)).toBeTruthy();

    const fileInput = screen.getByLabelText(/Select a photo to inspect locally/i);
    const badFile = new File(['<svg></svg>'], 'drain.jpg.svg', { type: 'image/svg+xml' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/blocked/i);
  });

  it('shows empty state when source filters match nothing and allows resetting', () => {
    renderWorkspace({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search sources or jurisdictions/i), {
      target: { value: 'zzzz-nonexistent-portal' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getByText(/Emergency Response Support System/i)).toBeTruthy();
  });
});
