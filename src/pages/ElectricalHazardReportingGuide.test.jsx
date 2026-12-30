// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildFollowUpReference, OFFICIAL_SOURCES } from '../services/electricalHazardGuideService';
import ElectricalHazardReportingGuide from './ElectricalHazardReportingGuide';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <ElectricalHazardReportingGuide {...props} />
    </MemoryRouter>
  );
}

describe('ElectricalHazardReportingGuide (#8035)', () => {
  it('renders urgent safety guidance before the form and omits photo uploads', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ElectricalHazardReportingGuide />
      </MemoryRouter>
    );
    expect(html).toContain('Immediate danger');
    expect(html).toContain('Do not touch');
    expect(html).toContain('role="alert"');
    expect(html.indexOf('Immediate danger')).toBeLessThan(html.indexOf('<form'));
    expect(html).not.toContain('type="file"');
    expect(html.toLowerCase()).not.toContain('upload photo');
  });

  it('displays official source URL, jurisdiction, and last-verified date', () => {
    renderGuide();
    expect(screen.getAllByText('https://112.gov.in/').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/All India/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('2026-12-30').length).toBeGreaterThan(0);
  });

  it('validates missing hazard and location before preparing summary', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: 'Prepare report summary' }));
    expect(screen.getByText('Fix the following before preparing your summary')).toBeTruthy();
    expect(screen.getAllByText(/Select a hazard category first/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Provide an approximate location/i).length).toBeGreaterThan(0);
  });

  it('prepares a safe summary, warns about PII, and handles unclear ownership', () => {
    renderGuide();
    fireEvent.click(screen.getByLabelText(/Fallen or low-hanging electrical wire/i));
    fireEvent.change(screen.getByLabelText('Approximate location'), {
      target: { value: 'Flat 4B near central market, 9876543210' },
    });
    expect(screen.getByText(/Personal or precise details detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Prepare report summary' }));
    const summaryText = screen.getByText(/Prepared report summary/i).parentElement.textContent;
    expect(summaryText).toContain('Fallen or low-hanging electrical wire');
    expect(summaryText).toContain('Not sure who owns this asset');
    expect(summaryText).toContain('NOT an official docket');
    expect(summaryText).not.toContain('9876543210');
    expect(summaryText).toContain('is not dispatching responders');
  });

  it('flags duplicate hazards and lets the user keep a separate hazard report', () => {
    const existing = [
      buildFollowUpReference({
        hazardId: 'fallen-wire',
        jurisdictionId: 'national',
        location: 'Central market east gate',
        seed: 'existing-dup-1',
      }),
    ];
    renderGuide({ initialReports: existing });
    fireEvent.click(screen.getByLabelText(/Fallen or low-hanging electrical wire/i));
    fireEvent.change(screen.getByLabelText('Approximate location'), {
      target: { value: 'Near central market east gate' },
    });

    expect(screen.getByText(/Possible duplicate hazard report detected/i)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/This is a separate hazard/i));
    fireEvent.click(screen.getByRole('button', { name: 'Prepare report summary' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save local follow-up note' }));

    expect(screen.getByText(/Confirmed separate hazard/i)).toBeTruthy();
  });

  it('handles failed contact links with fallback copy and retry without losing draft text', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText('Approximate location'), {
      target: { value: 'East park junction' },
    });

    const flagButtons = screen.getAllByRole('button', { name: "Link didn't open?" });
    fireEvent.click(flagButtons[0]);

    expect(screen.getByText(/Contact link unavailable \(failed_runtime\)/i)).toBeTruthy();
    expect(screen.getByLabelText('Approximate location').value).toBe('East park junction');

    fireEvent.click(screen.getByRole('button', { name: 'Retry link' }));
    expect(screen.getByText(/Link reset for manual retry/i)).toBeTruthy();
  });

  it('renders loading, empty, stale-data, error, and unavailable-source states safely', () => {
    const { unmount: u1 } = renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText('Loading regional routing guidance')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Immediate danger');
    u1();

    const { unmount: u2 } = renderGuide({ initialViewState: 'empty' });
    expect(screen.getByText('No hazard report draft started')).toBeTruthy();
    u2();

    const { unmount: u3 } = renderGuide({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to load regional source records/i)).toBeTruthy();
    expect(
      screen.getAllByRole('alert').some((el) => el.textContent.includes('Immediate danger'))
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry and keep my draft' }));
    expect(screen.getByRole('button', { name: 'Prepare report summary' })).toBeTruthy();
    u3();

    const { unmount: u4 } = renderGuide({ referenceDate: '2028-01-01' });
    expect(screen.getByText(/Stale-data warning:/i)).toBeTruthy();
    u4();

    const { unmount: u5 } = renderGuide({ initialSources: [] });
    expect(screen.getByText(/No regional official source records could be loaded/i)).toBeTruthy();
    u5();

    const { unmount: u6 } = renderGuide({
      initialSources: OFFICIAL_SOURCES,
      simulateContactFailure: true,
    });
    expect(screen.getAllByText(/Contact link unavailable/i).length).toBeGreaterThan(0);
    u6();
  });

  it('supports plain-language toggle and keyboard tab navigation', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to plain language' }));
    expect(screen.getByText(/Report fallen wires or broken transformers safely/i)).toBeTruthy();

    const reportTab = screen.getByRole('tab', { name: /Report safely/i });
    reportTab.focus();
    fireEvent.keyDown(reportTab, { key: 'ArrowRight' });
    const followupTab = screen.getByRole('tab', { name: /Saved notes/i });
    expect(followupTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(followupTab, { key: 'End' });
    const sourcesTab = screen.getByRole('tab', { name: /Sources & dates/i });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Source ownership/i)).toBeTruthy();
  });

  it('shows empty follow-up state and keeps notes memory-only unless opted in', () => {
    const { unmount } = renderGuide({ initialTab: 'followup' });
    expect(screen.getByText('No local follow-up notes yet')).toBeTruthy();
    const optInCheckbox = screen.getByLabelText(/Opt in to save sanitised notes/i);
    expect(optInCheckbox.checked).toBe(false);
    unmount();
  });

  it('keeps urgent safety guidance visible when offline event fires', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText('Approximate location'), {
      target: { value: 'Ward 5 main crossing' },
    });
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: false,
    });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByLabelText('Approximate location').value).toBe('Ward 5 main crossing');
    expect(
      screen.getAllByRole('alert').some((el) => el.textContent.includes('Immediate danger'))
    ).toBe(true);
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      value: true,
    });
    fireEvent(window, new Event('online'));
  });
});
