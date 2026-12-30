// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RailwayDisruptionSupportNavigator from './RailwayDisruptionSupportNavigator.jsx';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <RailwayDisruptionSupportNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('RailwayDisruptionSupportNavigator', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders honest no-live-feed notice, privacy banner, and grouped duplicate notices', () => {
    renderNavigator();

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Railway Disruption & Stranded Passenger Support Navigator/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/No real-time train status feed connected/i)).toBeTruthy();
    expect(screen.getByText(/Privacy & data minimisation/i)).toBeTruthy();

    // Duplicate CSMT notice is grouped by default
    const csmtPrimary = screen.getByTestId('advisory-adv-csmt-cancelled-01');
    expect(within(csmtPrimary).getByText(/Duplicate notice detected/i)).toBeTruthy();
    expect(within(csmtPrimary).getByText(/adv-csmt-cancelled-dup-02/i)).toBeTruthy();
    expect(screen.queryByTestId('advisory-adv-csmt-cancelled-dup-02')).toBeNull();

    // Unchecking grouping reveals both records individually
    fireEvent.click(screen.getByLabelText(/Group duplicate notices/i));
    expect(screen.getByTestId('advisory-adv-csmt-cancelled-dup-02')).toBeTruthy();
  });

  it('supports station/district filters, cancelled service filtering, and unavailable contact fallback', () => {
    renderNavigator();

    fireEvent.change(screen.getByLabelText(/Service status/i), {
      target: { value: 'cancelled' },
    });
    expect(screen.getByTestId('advisory-adv-csmt-cancelled-01')).toBeTruthy();
    expect(screen.getByTestId('advisory-adv-ndls-cancelled-01')).toBeTruthy();
    expect(screen.queryByTestId('advisory-adv-ngp-unavailable-contact-01')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));

    fireEvent.change(screen.getByLabelText(/^State \/ UT$/i), {
      target: { value: 'Maharashtra' },
    });
    fireEvent.change(screen.getByLabelText(/^District$/i), {
      target: { value: 'Nagpur' },
    });
    const ngpCard = screen.getByTestId('advisory-adv-ngp-unavailable-contact-01');
    expect(within(ngpCard).getByText(/Station desk contact unavailable in catalog/i)).toBeTruthy();
    expect(within(ngpCard).getByRole('link', { name: '139' }).getAttribute('href')).toBe('tel:139');
    expect(within(ngpCard).getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
  });

  it('handles loading, empty, stale-data, error (with retry), and unavailable-source states', () => {
    renderNavigator();
    const stateSelect = screen.getByLabelText(/View state/i);

    fireEvent.change(stateSelect, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading railway disruption guidance/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'empty' } });
    expect(screen.getByText(/No matching disruption notices found/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'stale' } });
    expect(screen.getByText(/Stale guidance warning/i)).toBeTruthy();
    expect(screen.getByTestId('advisory-adv-sbc-stale-01')).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'unavailable_source' } });
    expect(screen.getByText(/Official source currently unavailable/i)).toBeTruthy();
    expect(screen.getByTestId('advisory-adv-mas-source-unavailable-01')).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'error' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByTestId('advisory-adv-csmt-cancelled-01')).toBeTruthy();
  });

  it('supports language switching, low-bandwidth mode, and offline detection banner', () => {
    renderNavigator();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /रेलवे व्यवधान एवं फंसे यात्रियों हेतु सहायता मार्गदर्शक/i,
      }),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/भाषा/i), { target: { value: 'mr' } });
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /रेल्वे व्यत्यय व अडकलेल्या प्रवाशांसाठी सहाय्य मार्गदर्शक/i,
      }),
    ).toBeTruthy();

    const lowBwBtn = screen.getByRole('button', { name: /कमी-बँडविड्थ मोड: बंद/i });
    fireEvent.click(lowBwBtn);
    expect(screen.getByRole('main').getAttribute('data-low-bandwidth')).toBe('true');

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/ऑफलाइन स्थिती/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation and offline reference card note validation & redaction', () => {
    renderNavigator();

    const finderTab = screen.getByRole('tab', { name: /Station & Disruption Finder/i });
    finderTab.focus();
    fireEvent.keyDown(finderTab, { key: 'ArrowRight' });
    const channelsTab = screen.getByRole('tab', { name: /Official Channels & Helplines/i });
    expect(channelsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(channelsTab, { key: 'ArrowRight' });
    const offlineTab = screen.getByRole('tab', { name: /Offline Reference Cards/i });
    expect(offlineTab.getAttribute('aria-selected')).toBe('true');

    // Save/remove offline card
    const saveButtons = screen.getAllByRole('button', { name: /Save card offline/i });
    fireEvent.click(saveButtons[0]);
    expect(screen.getByText('Saved offline')).toBeTruthy();

    // Validation on empty note
    fireEvent.click(screen.getByRole('button', { name: /Save redacted note/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Enter a short non-sensitive note/i);

    // Automatic redaction of sensitive PNR and mobile number
    const noteBox = screen.getByLabelText(/Personal stranded-journey checklist note/i);
    fireEvent.change(noteBox, {
      target: { value: 'PNR 4521897630 call 9876543210 carry water' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save redacted note/i }));
    expect(noteBox.value).not.toContain('4521897630');
    expect(noteBox.value).not.toContain('9876543210');
    expect(noteBox.value).toContain('carry water');
    expect(screen.getByText(/automatically redacting sensitive/i)).toBeTruthy();

    // End / Home keys reach Glossary and Finder
    fireEvent.keyDown(offlineTab, { key: 'End' });
    expect(
      screen.getByRole('tab', { name: /Plain-Language Glossary/i }).getAttribute('aria-selected'),
    ).toBe('true');
    const glossaryTab = screen.getByRole('tab', { name: /Plain-Language Glossary/i });
    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(
      screen.getByRole('tab', { name: /Station & Disruption Finder/i }).getAttribute('aria-selected'),
    ).toBe('true');
  });
});
