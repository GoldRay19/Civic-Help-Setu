// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import DisabilityUdidNavigator from './DisabilityUdidNavigator.jsx';
import { clearNavigatorState } from './storage.js';

function renderNavigator() {
  return render(
    <MemoryRouter>
      <DisabilityUdidNavigator />
    </MemoryRouter>,
  );
}

describe('DisabilityUdidNavigator UI & accessibility', () => {
  beforeEach(() => {
    clearNavigatorState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders heading, safeguard disclaimer, and cross-state portability guidance', () => {
    renderNavigator();
    expect(
      screen.getByRole('heading', { level: 1, name: /Disability Certificate & UDID Cross-State Service Navigator/i }),
    ).toBeTruthy();
    expect(screen.getByText(/not affiliated with DEPwD/i)).toBeTruthy();
    expect(screen.getByText(/Section 58\(3\) of the RPwD Act, 2016/i)).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs (ArrowRight, End, Home)', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Checklist/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /2\. Document Variants/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /7\. Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Plain-Language Glossary/i })).toBeTruthy();

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates same-state cross-state move and announces inline error', () => {
    renderNavigator();
    const destSelect = screen.getByLabelText(/Destination State or UT/i);
    fireEvent.change(destSelect, { target: { value: 'MH' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Route & Checklist/i }));

    expect(screen.getAllByText(/Origin and destination states match/i).length).toBeGreaterThanOrEqual(1);
    expect(destSelect.getAttribute('aria-invalid')).toBe('true');
    expect(destSelect.getAttribute('aria-describedby')).toBe('dun-dest-err');
  });

  it('switches to appeal journey and calculates Section 59 deadline', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/What do you need help with\?/i), {
      target: { value: 'appeal_rejection' },
    });
    fireEvent.change(screen.getByLabelText(/Form-VIII rejection notice date/i), {
      target: { value: '2026-11-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Route & Checklist/i }));

    expect(screen.getByText(/2027-02-13/i)).toBeTruthy();
  });

  it('demonstrates loading, empty, error with retry, and success recovery states', () => {
    renderNavigator();
    const modeSelect = screen.getByLabelText(/Preview UI states/i);

    fireEvent.change(modeSelect, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading official jurisdiction guidance/i)).toBeTruthy();

    fireEvent.change(modeSelect, { target: { value: 'empty' } });
    expect(screen.getByText(/No checklist steps loaded/i)).toBeTruthy();

    fireEvent.change(modeSelect, { target: { value: 'error' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Restore Offline Guide/i }));
    expect(screen.getByText(/Recovered view/i)).toBeTruthy();
  });

  it('filters sources register and displays empty state when nothing matches', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Sources & Freshness/i }));
    const search = screen.getByLabelText(/Search sources/i);
    fireEvent.change(search, { target: { value: 'zzzz-nonexistent-query' } });
    expect(screen.getByText(/No matching sources found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(screen.getByText(/Swavlamban Portal/i)).toBeTruthy();
  });

  it('validates and redacts gap-report drafts without network submission', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Gap/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Sanitized Draft/i }));
    expect(screen.getByText(/at least 5 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Affected rule, form, or portal/i), {
      target: { value: 'State portal link' },
    });
    fireEvent.change(screen.getByLabelText(/Factual details/i), {
      target: { value: 'Portal link changed; phone 9876543210 Aadhaar 2345 6789 0123.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Sanitized Draft/i }));

    expect(screen.getByText(/Sanitized Draft Ready/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_AADHAAR\]/)).toBeTruthy();
  });

  it('toggles language to Hindi and saves progress locally', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/दिव्यांगता प्रमाण-पत्र और UDID अंतर-राज्यीय सेवा नेविगेटर/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /स्थानीय रूप से सहेजें/i }));
    expect(screen.getByText(/saved locally/i)).toBeTruthy();
  });
});
