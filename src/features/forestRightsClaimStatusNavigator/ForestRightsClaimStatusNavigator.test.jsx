// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ForestRightsClaimStatusNavigator from './ForestRightsClaimStatusNavigator.jsx';
import { clearNavigatorState } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <ForestRightsClaimStatusNavigator {...props} />
    </MemoryRouter>
  );
}

describe('ForestRightsClaimStatusNavigator UI', () => {
  beforeEach(() => {
    clearNavigatorState();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders scope disclaimer, privacy guardrail, no file uploads, and four authority tiers', () => {
    const { container } = renderNavigator();
    expect(
      screen.getByRole('heading', {
        name: /Forest Rights Claim Status & Gram Sabha Documentation Navigator/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/NOT a government portal/i)).toBeTruthy();
    expect(screen.getByText(/No file uploads are accepted/i)).toBeTruthy();
    expect(container.querySelector('input[type="file"]')).toBeNull();
    expect(screen.getAllByText(/Central \(MoTA \/ GoI\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/State Nodal Dept\. \/ SLMC/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/District \(SDLC \/ DLC\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Local Body \(Gram Sabha \/ FRC\)/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', () => {
    renderNavigator();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.length).toBe(5);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[4], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdictions and exposes point-of-use data-quality flags', () => {
    renderNavigator();
    const select = screen.getByLabelText(/State \/ UT jurisdiction/i);

    fireEvent.change(select, { target: { value: 'odisha' } });
    expect(screen.getAllByText(/outdated/i).length).toBeGreaterThan(0);

    fireEvent.change(select, { target: { value: 'chhattisgarh' } });
    expect(screen.getAllByText(/conflicting/i).length).toBeGreaterThan(0);

    fireEvent.change(select, { target: { value: 'madhya-pradesh' } });
    expect(screen.getAllByText(/unavailable/i).length).toBeGreaterThan(0);
  });

  it('updates checklist progress and renders sources ledger metadata', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Gram Sabha Docs/i }));
    const checkboxes = screen.getAllByRole('checkbox').filter((el) => el.id.startsWith('chk-'));
    expect(checkboxes.length).toBeGreaterThan(3);

    fireEvent.click(checkboxes[0]);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    fireEvent.click(screen.getByRole('tab', { name: /Sources & Freshness/i }));
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getAllByText(/2026-12-28/).length).toBeGreaterThan(0);
  });

  it('validates correction reports and triggers privacy redaction warnings', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Safe Drafts & Corrections/i }));

    const noteInput = screen.getByLabelText(/Procedural note/i);
    fireEvent.change(noteInput, { target: { value: 'Aadhaar 1234 5678 9012 submitted' } });
    expect(screen.getByText(/Privacy protection triggered/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Build safe correction report draft/i }));
    expect(screen.getByText(/Select the source record/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Source record/i), {
      target: { value: 'src-state-od-outdated-note' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS reference URL/i), {
      target: { value: 'https://stsc.odisha.gov.in' },
    });
    fireEvent.change(screen.getByLabelText(/Description of the issue/i), {
      target: { value: 'Updated Odisha circular verified on the official portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Build safe correction report draft/i }));
    expect(screen.getByText(/LOCAL SOURCE CORRECTION REPORT DRAFT/i)).toBeTruthy();
  });

  it('renders loading, empty, error, and offline recovery states', () => {
    renderNavigator({ initialViewMode: 'loading' });
    expect(screen.getByText(/Loading jurisdiction rules/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State view/i), { target: { value: 'empty' } });
    expect(screen.getByText(/No matching local records found/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State view/i), { target: { value: 'error' } });
    expect(screen.getByText(/Unable to load updated guidance right now/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry \/ return to navigator/i }));
    expect(screen.getByLabelText(/State \/ UT jurisdiction/i)).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getAllByText(/Offline mode active/i).length).toBeGreaterThan(0);
  });
});
