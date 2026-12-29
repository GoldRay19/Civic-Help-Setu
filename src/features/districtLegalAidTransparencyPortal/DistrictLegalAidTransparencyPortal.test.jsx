// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DistrictLegalAidTransparencyPortal from './DistrictLegalAidTransparencyPortal.jsx';
import { STORAGE_KEY } from './storage.js';

function renderPortal() {
  return render(
    <MemoryRouter>
      <DistrictLegalAidTransparencyPortal />
    </MemoryRouter>,
  );
}

describe('DistrictLegalAidTransparencyPortal — UI flows, edge cases & accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders accessible landmarks, single h1, skip link, non-submission notice, and safe external links', () => {
    const { container } = renderPortal();

    const headings = container.querySelectorAll('h1');
    expect(headings.length).toBe(1);

    const skipLink = screen.getByRole('link', { name: /skip to main content/i });
    expect(skipLink.getAttribute('href')).toBe('#dlatp-main');
    expect(container.querySelector('#dlatp-main')).not.toBeNull();

    expect(screen.getByText(/does NOT submit applications/i)).toBeTruthy();
    expect(screen.getByText(/does NOT verify legal or financial eligibility/i)).toBeTruthy();

    // Every external link opens safely with noopener noreferrer and HTTPS .gov.in/.nic.in
    const externalLinks = container.querySelectorAll('a[target="_blank"]');
    expect(externalLinks.length).toBeGreaterThan(0);
    externalLinks.forEach((anchor) => {
      expect(anchor.getAttribute('rel')).toContain('noopener');
      expect(anchor.getAttribute('rel')).toContain('noreferrer');
      expect(anchor.getAttribute('href')).toMatch(/^https:\/\/[a-z0-9.-]+\.(gov|nic)\.in/i);
    });

    // Zero raw HTML injection
    expect(container.innerHTML).not.toContain('dangerouslySetInnerHTML');
  });

  it('supports keyboard tab navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    renderPortal();
    const tabAuthority = screen.getByRole('tab', { name: /Authority & Channels/i });
    const tabEligibility = screen.getByRole('tab', { name: /Eligibility & Declarations/i });
    const tabGlossary = screen.getByRole('tab', { name: /Glossary/i });

    tabAuthority.focus();
    fireEvent.keyDown(tabAuthority, { key: 'ArrowRight' });
    expect(tabEligibility.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabEligibility, { key: 'End' });
    expect(tabGlossary.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabGlossary, { key: 'Home' });
    expect(tabAuthority.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabAuthority, { key: 'ArrowLeft' });
    expect(tabGlossary.getAttribute('aria-selected')).toBe('true');
  });

  it('supports custom state/district input and flags High Court / tier mismatch', () => {
    renderPortal();

    fireEvent.change(screen.getByLabelText(/State \/ UT profile/i), { target: { value: 'custom' } });
    fireEvent.change(screen.getByLabelText(/Enter your State \/ UT name/i), { target: { value: 'Assam' } });
    fireEvent.change(screen.getByLabelText(/District \/ Taluk/i), { target: { value: 'Kamrup' } });
    expect(screen.getByText('Assam')).toBeTruthy();
    expect(screen.getByText('Kamrup')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Authority tier/i), { target: { value: 'local' } });
    fireEvent.change(screen.getByLabelText(/Department \/ Court forum/i), { target: { value: 'high_court' } });
    expect(screen.getByRole('alert').textContent).toContain('HCLSC');
  });

  it('shows stale/unavailable source warning banners for Delhi and Uttar Pradesh', () => {
    renderPortal();

    fireEvent.change(screen.getByLabelText(/State \/ UT profile/i), { target: { value: 'delhi' } });
    expect(screen.getAllByText('[STALE]').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/State \/ UT profile/i), { target: { value: 'uttar_pradesh' } });
    expect(screen.getAllByText('[UNAVAILABLE]').length).toBeGreaterThan(0);
  });

  it('shows non-determination Section 12 guide and toggles declarations/documents', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('tab', { name: /Eligibility & Declarations/i }));

    expect(screen.getByText(/NOT A LEGAL DETERMINATION/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Explore a statutory category/i), {
      target: { value: 'income_limit' },
    });
    expect(screen.getByText(/Annual Income Self-Declaration/i)).toBeTruthy();

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(checkboxes[0].checked).toBe(true);
  });

  it('handles milestone masked notes, privacy warning, and demo sample hide toggle', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('tab', { name: /Process Milestones/i }));

    expect(screen.getAllByText('[DEMO SAMPLE]').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByLabelText(/Show synthetic \[DEMO SAMPLE\] rows/i));
    expect(screen.getByText(/No sample records displayed/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked local reference marker/i), {
      target: { value: '9800000001' },
    });
    expect(screen.getByText(/Privacy warning: detected phone number/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short neutral note/i), {
      target: { value: 'Asked for written acknowledgement at desk.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Masked Local Note/i }));
    expect(screen.getByText(/Asked for written acknowledgement at desk\./i)).toBeTruthy();
  });

  it('validates report form errors and generates scrubbed unsent report drafts', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('tab', { name: /Report Delays \/ Barriers/i }));

    // Empty submit triggers validation errors
    fireEvent.click(screen.getByRole('button', { name: /Generate Scrubbed Unsent Draft/i }));
    expect(screen.getByText(/Select a valid issue category/i)).toBeTruthy();
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Issue category/i), {
      target: { value: 'inaccessible_facility' },
    });
    fireEvent.change(screen.getByLabelText(/Neutral factual summary/i), {
      target: { value: 'Ramp entrance locked; phone 9800000001 not answered.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Scrubbed Unsent Draft/i }));

    expect(screen.getByText('UNSENT DRAFT')).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
    expect(screen.queryByText(/9800000001/)).toBeNull();
  });

  it('exercises empty source filter state, reset, and unavailable-source retry fallback', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('tab', { name: /Sources & Freshness/i }));

    fireEvent.change(screen.getByLabelText(/Search sources/i), { target: { value: 'zzzz-none' } });
    expect(screen.getByText(/No official sources match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset Source Filters/i }));
    expect(screen.getAllByText(/National Legal Services Authority \(NALSA\)/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Test Unavailable-Source Fallback/i }));
    expect(screen.getByRole('alert').textContent).toContain('SOURCE_UNAVAILABLE');
    fireEvent.click(screen.getByRole('button', { name: /Restore Verified Local Snapshot/i }));
    expect(screen.getByText(/Official Sources, Verification Dates & Freshness Audit/i)).toBeTruthy();
  });

  it('gates localStorage writes behind explicit opt-in consent and wipes on withdraw', () => {
    renderPortal();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const consentCheckbox = screen.getByLabelText(/Save checklists and scrubbed drafts in this browser/i);
    fireEvent.click(consentCheckbox);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(consentCheckbox);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
