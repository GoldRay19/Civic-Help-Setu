// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicHostelSafetyComplaintEscalationGuide from './PublicHostelSafetyComplaintEscalationGuide.jsx';
import { STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <PublicHostelSafetyComplaintEscalationGuide {...props} />
    </MemoryRouter>
  );
}

describe('PublicHostelSafetyComplaintEscalationGuide UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, non-government scope disclaimer, and emergency notice', () => {
    renderGuide();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(screen.getByText(/Not a Government Service/i)).toBeTruthy();
    expect(screen.getByText(/1800-180-5522/)).toBeTruthy();
  });

  it('supports keyboard tablist navigation with ArrowRight, End, Home, and ArrowLeft', () => {
    renderGuide();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(7);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[6], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[6].getAttribute('aria-selected')).toBe('true');
  });

  it('renders loading, empty, and error states with working retry recovery', () => {
    const { unmount } = renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading hostel safety guide/i)).toBeTruthy();
    unmount();

    const { unmount: unmountEmpty } = renderGuide({ initialViewState: 'empty' });
    expect(screen.getByText(/No hostel guidance selected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    unmountEmpty();

    renderGuide({ initialViewState: 'error', initialError: 'Simulated local failure' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry Loading Guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('shows offline banner when offline and switches language to Hindi', () => {
    renderGuide({ initialOnline: false });
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी में देखें/i }));
    expect(screen.getByText(/यह सरकारी सेवा नहीं है/)).toBeTruthy();
  });

  it('enforces explicit consent before writing localStorage and clears on withdrawal', () => {
    renderGuide();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'karnataka' },
    });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const consentBox = screen.getByLabelText(/Save progress in this browser only/i);
    fireEvent.click(consentBox);
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('karnataka');

    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent & Clear/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('shows official links with rel="noopener noreferrer" and freshness metadata at point of use', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Authority Map/i }));
    const links = screen.getAllByRole('link').filter((a) => a.getAttribute('target') === '_blank');
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
    expect(screen.getAllByText(/Last Verified:/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Rule Version:/i).length).toBeGreaterThan(0);
  });

  it('filters Official Sources and shows EmptyState when no match exists', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /6\. Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search Sources/i), {
      target: { value: 'nonexistent-xyz-999' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Filters/i }));
    expect(screen.getByText(/UGC e-Samadhaan/i)).toBeTruthy();
  });

  it('blocks PII inside Correction tab without echoing it and generates clean drafts', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));

    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'Please update portal, call 9876543210 for Room 101 details.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Generate Local Draft/i }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Sensitive personal data detected');
    expect(alert.textContent).not.toContain('9876543210');

    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://grievances.maharashtra.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'District hostel welfare desk moved to the updated portal section.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Generate Local Draft/i }));
    expect(screen.getByText(/Unsent local draft ready/i)).toBeTruthy();
  });
});
