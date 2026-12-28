// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConstructionWorkerBenefitClaimTracker from './ConstructionWorkerBenefitClaimTracker.jsx';
import { clearTrackerState } from './storage.js';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <ConstructionWorkerBenefitClaimTracker {...props} />
    </MemoryRouter>,
  );
}

describe('ConstructionWorkerBenefitClaimTracker UI (#6944)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearTrackerState();
  });

  afterEach(() => {
    cleanup();
    clearTrackerState();
  });

  it('renders single h1, non-service disclaimer, privacy notice, and zero file uploads', () => {
    const { container } = renderTracker();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/independent information and navigation aid/i)).toBeTruthy();
    expect(screen.getAllByText(/Do NOT enter Aadhaar/i).length).toBeGreaterThan(0);
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    renderTracker();
    const firstTab = screen.getByRole('tab', { name: /1\. Scope & Triage/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Authority Map/i }).getAttribute('aria-selected')).toBe('true');

    const secondTab = screen.getByRole('tab', { name: /2\. Authority Map/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /7\. Report Correction/i }).getAttribute('aria-selected')).toBe('true');

    const lastTab = screen.getByRole('tab', { name: /7\. Report Correction/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: /1\. Scope & Triage/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('displays official point-of-use links and degraded source badges on authority map', () => {
    renderTracker({ initialTab: 'authority' });
    const links = screen.getAllByRole('link', { name: /Open official portal/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
    }
    expect(screen.getAllByText(/\[CONFLICT\]/i).length).toBeGreaterThan(0);
  });

  it('previews loading, empty, and error states with retry recovery', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('button', { name: /^Loading$/i }));
    expect(screen.getByText(/Loading BOCW reference catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Empty$/i }));
    expect(screen.getByText(/No matching source records found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Error$/i }));
    expect(screen.getByText(/Could not render local tracker view/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry guide/i }));
    expect(screen.getByRole('heading', { name: /1\. Scope, Jurisdiction/i })).toBeTruthy();
  });

  it('announces offline connectivity changes transparently', () => {
    renderTracker();
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getAllByText(/Offline — working from bundled reference catalog/i).length).toBeGreaterThan(0);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.getByText(/Online — official links reachable/i)).toBeTruthy();
  });

  it('shows emergency banner, validation errors, and blocks sensitive correction drafts', () => {
    renderTracker();
    fireEvent.click(screen.getByLabelText(/Active worksite injury or urgent medical emergency/i));
    expect(screen.getByText(/Immediate Worksite Safety or Medical Emergency/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Worker Age/i), { target: { value: '12' } });
    expect(screen.getByText(/Age must be a whole number between 14 and 100/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/Correction Summary/i), {
      target: { value: 'Link broken for worker phone 9876543210 and Aadhaar 2345 6789 0123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByText(/Blocked for Privacy Protection/i)).toBeTruthy();
    const alerts = screen.getAllByRole('alert');
    for (const alert of alerts) {
      expect(alert.textContent).not.toContain('9876543210');
    }
  });

  it('supports Hindi UI switching and consent-gated local draft save/clear', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/निर्माण श्रमिक कल्याण बोर्ड पंजीकरण और लाभ दावा ट्रैकर/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/भाषा/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Check the consent box first/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I consent to save this redacted draft/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Saved locally via localStorage/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear local draft/i }));
    expect(screen.getByText(/Local draft deleted and tracker reset/i)).toBeTruthy();
  });
});
