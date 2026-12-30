// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyRailwayStationAssistanceGuide from './EmergencyRailwayStationAssistanceGuide.jsx';

afterEach(() => {
  cleanup();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyRailwayStationAssistanceGuide {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyRailwayStationAssistanceGuide UI', () => {
  it('renders header, disclaimer, stale/unavailable notices, and zero live-staff claims', () => {
    renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT show live staff availability/i)).toBeTruthy();
    expect(screen.getByText(/Some listed station records are outdated/i)).toBeTruthy();
    expect(screen.getAllByText(/Official station source unavailable/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/New Delhi Railway Station \(NDLS\)/i)).toBeTruthy();
  });

  it('filters outdated contacts, missing accessibility, unavailable sources, metro boundary, and empty state', () => {
    renderGuide();
    const search = screen.getByLabelText(/Station name, code, or city/i);

    fireEvent.change(search, { target: { value: 'EX-OUT' } });
    expect(screen.getByText(/Outdated Station Contact Record/i)).toBeTruthy();
    expect(screen.getByText(/Outdated local station contact intentionally withheld/i)).toBeTruthy();

    fireEvent.change(search, { target: { value: 'EX-MIS' } });
    expect(screen.getByText(/Missing Accessibility Details Record/i)).toBeTruthy();
    expect(screen.getAllByText(/7 of 7 accessibility details are missing/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(search, { target: { value: 'EX-UAV' } });
    expect(screen.getByText(/Unavailable Official Source Record/i)).toBeTruthy();
    expect(screen.getAllByText(/SOURCE UNAVAILABLE|Official station source unavailable/i).length).toBeGreaterThan(0);

    fireEvent.change(search, { target: { value: 'EX-MTR' } });
    expect(screen.getByText(/Urban Metro \/ State Rail Station/i)).toBeTruthy();
    expect(screen.getByText(/Outside Indian Railways jurisdiction/i)).toBeTruthy();

    fireEvent.change(search, { target: { value: 'does-not-exist-999' } });
    expect(screen.getByText(/No matching stations found/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(screen.getByText(/New Delhi Railway Station \(NDLS\)/i)).toBeTruthy();
  });

  it('handles loading, error+retry, offline banner, and empty station catalog', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading emergency station guide/i)).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = renderGuide({ simulateLoadError: true });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload guide/i }));
    expect(screen.getByText(/New Delhi Railway Station \(NDLS\)/i)).toBeTruthy();
    unmountErr();

    const { unmount: unmountOff } = renderGuide({ simulateOffline: true });
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    unmountOff();

    renderGuide({ stations: [] });
    expect(screen.getByText(/No matching stations found/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation, Hindi toggle, and passenger group guidance', () => {
    renderGuide();
    const lookupTab = screen.getByRole('tab', { name: /Station lookup/i });
    lookupTab.focus();

    fireEvent.keyDown(lookupTab, { key: 'ArrowRight' });
    const guidanceTab = screen.getByRole('tab', { name: /Assistance by group/i });
    expect(guidanceTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Older adults/i }));
    expect(screen.getByText(/Elderline 14567/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Call 139' }).getAttribute('href')).toBe('tel:139');

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी में देखें/i }));
    expect(screen.getByText(/वरिष्ठ नागरिक सहायता के लिए 14567/i)).toBeTruthy();

    fireEvent.keyDown(screen.getByRole('tab', { name: /समूह अनुसार सहायता/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /सरल शब्दावली/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('redacts sensitive data in emergency card preview and validates gap report form', () => {
    renderGuide({ initialTab: 'card' });
    const note = screen.getByLabelText(/meeting-point note/i);
    fireEvent.change(note, {
      target: { value: 'PNR 1234567890 phone 9876543210 diagnosis: asthma' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Sensitive pattern detected');
    const cardPreview = screen.getByText(/RAILWAY STATION EMERGENCY ASSISTANCE CARD/i);
    expect(cardPreview.textContent).not.toContain('1234567890');
    expect(cardPreview.textContent).not.toContain('9876543210');
    expect(cardPreview.textContent).not.toContain('asthma');

    fireEvent.click(screen.getByRole('tab', { name: /Report data gap/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText(/Station code or name/i), { target: { value: 'MAS' } });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://sr.indianrailways.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/What is outdated/i), {
      target: { value: 'Local contact needs re-verification for passenger: Test User' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const draft = screen.getByText(/^DATA GAP REPORT/i);
    expect(draft.tagName).toBe('PRE');
    expect(draft.textContent).toContain('Station / code: MAS');
    expect(draft.textContent).not.toContain('Test User');
  });
});
