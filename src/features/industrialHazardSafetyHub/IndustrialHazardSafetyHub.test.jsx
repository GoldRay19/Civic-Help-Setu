// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Hub from './IndustrialHazardSafetyHub.jsx';
import { CONCERNS, CORRECTION_ISSUE_TYPES, REGIONS, RULE_VERSION, SOURCES, STAGES } from './catalog.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function choose(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('industrial hazard workspace', () => {
  it('shows empty guidance initially and urgent guidance without collecting incident details', () => {
    render(<Hub referenceDate="2026-12-30" />);
    expect(screen.getByText(/Start by answering the safety check below/)).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByLabelText(/upload/i)).toBeNull();

    choose('Is anyone in immediate danger?', 'Unsure');
    expect(screen.getByRole('alert').textContent).toContain('Do not wait');
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
    expect(screen.queryByLabelText('State or territory')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Is anyone in immediate danger?').value).toBe('');
  });

  it('validates, routes across governance tiers, and resets an accessible checklist', () => {
    render(<Hub referenceDate="2026-12-30" />);
    choose('Is anyone in immediate danger?', 'No immediate danger');
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByText('Choose a state or territory.')).toBeTruthy();
    choose('State or territory', REGIONS[1]);
    choose('What is the concern?', CONCERNS[0]);
    choose('Current reporting stage', STAGES[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));

    expect(screen.getByRole('heading', { name: '3. Reporting guidance' })).toBe(document.activeElement);
    expect(screen.getAllByRole('link', { name: 'Open Pollution complaint help desk (new tab)' })[0].getAttribute('href')).toContain('tnpcb.gov.in');
    expect(screen.getByText('Central / Union level')).toBeTruthy();
    expect(screen.getByText('State / UT level')).toBeTruthy();
    expect(screen.getByText('District level')).toBeTruthy();
    expect(screen.getByText('Local body level')).toBeTruthy();
    expect(screen.getAllByText(RULE_VERSION).length).toBeGreaterThan(0);
    expect(screen.getByText(/Submitted externally — awaiting authority response/)).toBeTruthy();
    expect(screen.getByText(/Safe escalation options/)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Edit selections' }));
    expect(screen.getByLabelText('State or territory').value).toBe(REGIONS[1]);

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('exposes unavailable, stale, conflicting, and offline/recovery states honestly', () => {
    render(<Hub referenceDate="2026-12-30" conflicts={['mpcb']} />);
    choose('Is anyone in immediate danger?', 'No immediate danger');
    choose('State or territory', 'Other or unknown');
    choose('What is the concern?', CONCERNS[2]);
    choose('Current reporting stage', STAGES[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByText(/matching source is unavailable/)).toBeTruthy();

    choose('State or territory', 'Karnataka');
    choose('What is the concern?', CONCERNS[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByText(/matching source is stale/)).toBeTruthy();
    expect(screen.getAllByText(/Outdated; verify directly before relying/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /Karnataka State Pollution Control Board portal/ })).toBeNull();

    choose('State or territory', 'Maharashtra');
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByText(/matching source is conflicting/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Open Pollution complaints FAQ (new tab)' })).toBeNull();

    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/appear to be offline/)).toBeTruthy();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    fireEvent(window, new Event('online'));
    expect(screen.getByText(/Connection restored/)).toBeTruthy();
    if (descriptor) Object.defineProperty(navigator, 'onLine', descriptor);
    else delete navigator.onLine;
  });

  it('supports loading, error, download fallback, and privacy-safe correction reporting', () => {
    const { rerender } = render(<Hub loading referenceDate="2026-12-30" />);
    expect(screen.getByText(/Loading jurisdiction rules/)).toBeTruthy();

    rerender(<Hub error="Catalog unavailable" referenceDate="2026-12-30" />);
    expect(screen.getByRole('alert').textContent).toContain('Catalog unavailable');

    rerender(<Hub sources={SOURCES} referenceDate="2026-12-30" />);
    choose('Is anyone in immediate danger?', 'No immediate danger');
    choose('State or territory', 'Maharashtra');
    choose('What is the concern?', CONCERNS[0]);
    choose('Current reporting stage', STAGES[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));

    const origCreateObjectUrl = URL.createObjectURL;
    URL.createObjectURL = undefined;
    fireEvent.click(screen.getByRole('button', { name: 'Download checklist' }));
    expect(screen.getByText(/Download unavailable/)).toBeTruthy();
    URL.createObjectURL = origCreateObjectUrl;

    fireEvent.click(screen.getByText('Report an incorrect, broken, outdated, or conflicting source'));
    choose('Public source entry', 'kspcb');
    choose('Issue type', CORRECTION_ISSUE_TYPES[0]);
    expect(screen.getByLabelText('Correction report preview').textContent).toContain('PUBLIC SOURCE CORRECTION REPORT');
    expect(screen.getByLabelText('Correction report preview').textContent).toContain('Source ID: kspcb');
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
