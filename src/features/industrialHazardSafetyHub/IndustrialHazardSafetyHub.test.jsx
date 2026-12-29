// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Hub from './IndustrialHazardSafetyHub.jsx';
import { CONCERNS, REGIONS, STAGES } from './catalog.js';

afterEach(cleanup);

function choose(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('industrial hazard workspace', () => {
  it('shows urgent guidance without requiring or collecting incident details', () => {
    render(<Hub />);
    choose('Is anyone in immediate danger?', 'Unsure');
    expect(screen.getByRole('alert').textContent).toContain('Do not wait');
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
    expect(screen.queryByLabelText('State or territory')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByLabelText('Is anyone in immediate danger?').value).toBe('');
  });

  it('validates, routes and resets an accessible checklist', () => {
    render(<Hub />);
    choose('Is anyone in immediate danger?', 'No immediate danger');
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByText('Choose a state or territory.')).toBeTruthy();
    choose('State or territory', REGIONS[1]);
    choose('What is the concern?', CONCERNS[0]);
    choose('Current reporting stage', STAGES[1]);
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByRole('heading', { name: '3. Reporting guidance' })).toBe(document.activeElement);
    expect(screen.getByRole('link', { name: 'Open Pollution complaint help desk (new tab)' }).getAttribute('href')).toContain('tnpcb.gov.in');
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('exposes unavailable and offline states without inventing a local contact', () => {
    render(<Hub />);
    choose('Is anyone in immediate danger?', 'No immediate danger');
    choose('State or territory', 'Other or unknown');
    choose('What is the concern?', CONCERNS[2]);
    choose('Current reporting stage', STAGES[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Show reporting guidance' }));
    expect(screen.getByText(/matching source is unavailable/)).toBeTruthy();
    const descriptor = Object.getOwnPropertyDescriptor(navigator, 'onLine');
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/appear to be offline/)).toBeTruthy();
    if (descriptor) Object.defineProperty(navigator, 'onLine', descriptor);
    else delete navigator.onLine;
  });
});
