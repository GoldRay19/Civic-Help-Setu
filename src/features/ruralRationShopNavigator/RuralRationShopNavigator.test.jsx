// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import RuralRationShopNavigator from './RuralRationShopNavigator.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('RuralRationShopNavigator user journeys & edge cases (#7858)', () => {
  it('completes the primary district-aware journey from shop check to complaint draft', () => {
    render(<RuralRationShopNavigator referenceDate="2026-12-30" />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Rural Ration Shop Stock Disclosure/i,
      }),
    ).toBeTruthy();

    const disclosurePanel = screen.getByRole('tabpanel');
    fireEvent.change(within(disclosurePanel).getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'BR' },
    });
    expect(within(disclosurePanel).getByText(/Food & Consumer Protection Department, Bihar/i)).toBeTruthy();

    fireEvent.change(within(disclosurePanel).getByLabelText(/District \(pre-loaded snapshots\)/i), {
      target: { value: 'Muzaffarpur' },
    });
    expect(within(disclosurePanel).getAllByText(/BR-MUZ-R14/i).length).toBeGreaterThan(0);

    fireEvent.click(within(disclosurePanel).getByRole('button', { name: /Continue to Evidence Checklist/i }));
    const evidencePanel = screen.getByRole('tabpanel');
    fireEvent.click(within(evidencePanel).getByText(/Write down the exact date, time of visit/i));
    expect(within(evidencePanel).getByText(/1 of 8 items checked/i)).toBeTruthy();

    fireEvent.click(within(evidencePanel).getByRole('button', { name: /Continue to Offices & Escalation/i }));
    const officesPanel = screen.getByRole('tabpanel');
    expect(within(officesPanel).getAllByText(/Block Supply Officer \(BSO\), Kanti Block Office/i).length).toBeGreaterThanOrEqual(2);
    expect(within(officesPanel).getByText(/NFSA 2013, Section 15/i)).toBeTruthy();

    fireEvent.click(within(officesPanel).getByRole('button', { name: /Prepare draft for Stage 4/i }));
    const complaintPanel = screen.getByRole('tabpanel');
    fireEvent.change(within(complaintPanel).getByLabelText(/Date of visit/i), {
      target: { value: '2026-12-28' },
    });
    fireEvent.change(within(complaintPanel).getByLabelText(/Short factual note/i), {
      target: { value: 'Rice refused citing empty stock. Call 9876543210.' },
    });
    fireEvent.click(within(complaintPanel).getByRole('button', { name: /Generate complaint draft/i }));

    expect(within(complaintPanel).getByText(/DRAFT COMPLAINT FOR REVIEW/i)).toBeTruthy();
    expect(within(complaintPanel).getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(within(complaintPanel).getByText(/does not guarantee complaint acceptance/i)).toBeTruthy();
  });

  it('supports keyboard navigation across workflow tabs (ArrowRight, ArrowLeft, Home, End)', () => {
    render(<RuralRationShopNavigator referenceDate="2026-12-30" />);
    const firstTab = screen.getByRole('tab', { name: /1\. Shop & Stock Check/i });
    const secondTab = screen.getByRole('tab', { name: /2\. Evidence Checklist/i });
    const lastTab = screen.getByRole('tab', { name: /5\. Official Sources/i });

    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(lastTab, { key: 'ArrowRight' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(firstTab, { key: 'ArrowLeft' });
    expect(lastTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('flags stale and missing shop snapshots clearly without inventing data', () => {
    render(
      <RuralRationShopNavigator
        referenceDate="2026-12-30"
        initialStateCode="UP"
        initialDistrict="Lucknow"
        initialShopId="up-lko-sarojini-401"
      />,
    );
    expect(screen.getAllByText(/Stale \(563d old\)/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Data freshness warning/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/District \(pre-loaded snapshots\)/i), {
      target: { value: 'Varanasi' },
    });
    expect(screen.getAllByText(/Missing Data/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Never treat missing data as proof of empty stock/i)).toBeTruthy();
  });

  it('handles unlisted district, empty search results, load error retry, and validation errors', () => {
    render(
      <RuralRationShopNavigator
        referenceDate="2026-12-30"
        simulateLoadError
      />,
    );
    const disclosurePanel = screen.getByRole('tabpanel');
    expect(within(disclosurePanel).getByText(/Unable to load shop disclosure snapshots/i)).toBeTruthy();
    fireEvent.click(within(disclosurePanel).getByRole('button', { name: /Retry loading directory/i }));
    expect(within(disclosurePanel).getAllByText(/BR-MUZ-R14/i).length).toBeGreaterThan(0);

    fireEvent.change(within(disclosurePanel).getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'BR' },
    });
    fireEvent.change(within(disclosurePanel).getByLabelText(/My district is not listed/i), {
      target: { value: 'Supaul' },
    });
    expect(within(disclosurePanel).getByText(/District not pre-loaded/i)).toBeTruthy();
    expect(within(disclosurePanel).getByText(/We do not invent shop codes/i)).toBeTruthy();

    fireEvent.change(within(disclosurePanel).getByLabelText(/Search block or shop code/i), {
      target: { value: 'no-such-block-999' },
    });
    expect(within(disclosurePanel).getByText(/No pre-loaded rural shop snapshot matches/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Complaint Draft/i }));
    const complaintPanel = screen.getByRole('tabpanel');
    fireEvent.change(within(complaintPanel).getByLabelText(/Public FPS shop code/i), {
      target: { value: '123456789012' },
    });
    fireEvent.click(within(complaintPanel).getByRole('button', { name: /Generate complaint draft/i }));
    expect(within(complaintPanel).getByText(/Do not enter Aadhaar-like 12-digit number/i)).toBeTruthy();
    expect(within(complaintPanel).getByText(/Enter a valid visit date/i)).toBeTruthy();
  });

  it('filters official sources and shows source URLs with last-verified dates', () => {
    render(
      <RuralRationShopNavigator
        initialTab="sources"
        referenceDate="2026-12-30"
      />,
    );
    expect(screen.getByText('https://nfsa.gov.in/')).toBeTruthy();
    expect(screen.getByText('https://epos.bihar.gov.in/')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Needs recheck/i }));
    expect(screen.getByText('https://nfs.delhi.gov.in/')).toBeTruthy();
    expect(screen.getByText('https://smartpds.odisha.gov.in/')).toBeTruthy();
    expect(screen.queryByText('https://epos.bihar.gov.in/')).toBeNull();
  });
});
