// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import SeedQualityComplaintInspectionGuide from './SeedQualityComplaintInspectionGuide.jsx';
import guide from '../../data/nsoc26-guides/agricultural-seed-quality-complaint-sample-testing-referral.js';

afterEach(cleanup);

describe('SeedQualityComplaintInspectionGuide', () => {
  it('renders guide title, privacy boundary, and initial readiness meter', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    expect(screen.getByRole('heading', { name: guide.title })).toBeTruthy();
    expect(screen.getByText(/Privacy & safety boundary/i)).toBeTruthy();
    expect(screen.getByText(/0%/)).toBeTruthy();
  });

  it('shows secondary purchase proof guidance when invoice is missing or refused', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    fireEvent.change(screen.getByLabelText('Overall purchase invoice status'), {
      target: { value: 'missing' },
    });
    const flagsMissing = screen.getByRole('region', { name: 'Case risk and privacy flags' });
    expect(within(flagsMissing).getByText(/Missing or incomplete purchase invoice/i)).toBeTruthy();
    expect(screen.getByText(/Prepare with secondary purchase proof/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Agricultural input type'), {
      target: { value: 'fertilizers' },
    });
    fireEvent.change(screen.getByLabelText('Overall purchase invoice status'), {
      target: { value: 'refused' },
    });
    const flagsRefused = screen.getByRole('region', { name: 'Case risk and privacy flags' });
    expect(within(flagsRefused).getByText(/Dealer refused to issue a purchase receipt/i)).toBeTruthy();
    expect(within(flagsRefused).getByText(/Form M/i)).toBeTruthy();
  });

  it('supports multiple sellers and flags conflicting packet batch numbers', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add another seller' }));
    expect(screen.getByText(/Seller & batch chain \(2\)/)).toBeTruthy();
    const flagsBeforeBatch = screen.getByRole('region', { name: 'Case risk and privacy flags' });
    expect(within(flagsBeforeBatch).getByText(/Multiple sellers involved \(2 entries\)/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Seller 1 packet batch / lot'), {
      target: { value: 'LOT-FIRST-111' },
    });
    fireEvent.change(screen.getByLabelText('Seller 2 packet batch / lot'), {
      target: { value: 'LOT-SECOND-222' },
    });

    const flagsAfterBatch = screen.getByRole('region', { name: 'Case risk and privacy flags' });
    expect(within(flagsAfterBatch).getByText(/Product batch or lot ambiguity detected/i)).toBeTruthy();
    expect(within(flagsAfterBatch).getByText(/different batch numbers appear across sellers/i)).toBeTruthy();
  });

  it('flags missing tag and single-seller packet vs invoice batch mismatch without exposing raw refs', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    fireEvent.change(screen.getByLabelText('Seller 1 packet batch / lot'), {
      target: { value: 'PKT-SECRET-4455' },
    });
    fireEvent.change(screen.getByLabelText('Seller 1 invoice batch / lot'), {
      target: { value: 'INV-SECRET-9911' },
    });

    const flags = screen.getByRole('region', { name: 'Case risk and privacy flags' });
    expect(within(flags).getByText(/Product batch or lot ambiguity detected/i)).toBeTruthy();
    const preview = screen.getByText(/Agricultural Input Quality Complaint & Inspection Outline/);
    expect(preview.textContent).toContain('[MISMATCH: verify separately]');
    expect(preview.textContent).not.toContain('PKT-SECRET-4455');
    expect(preview.textContent).not.toContain('INV-SECRET-9911');
    expect(preview.textContent).toContain('4455');
    expect(preview.textContent).toContain('9911');
  });

  it('redacts sensitive personal data in the complaint outline preview without echoing raw values', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    const rawPhone = '9876543210';
    const rawAadhaar = '2345 6789 0123';
    fireEvent.change(screen.getByLabelText(/Observed issue/i), {
      target: { value: `Call ${rawPhone}, Aadhaar ${rawAadhaar}` },
    });

    const flagsRegion = screen.getByRole('region', { name: 'Case risk and privacy flags' });
    expect(within(flagsRegion).getByText(/Sensitive personal data detected/i)).toBeTruthy();
    expect(flagsRegion.textContent).not.toContain(rawPhone);
    expect(flagsRegion.textContent).not.toContain(rawAadhaar);

    const preview = screen.getByText(/Agricultural Input Quality Complaint & Inspection Outline/);
    expect(preview.textContent).toContain('[REDACTED-PHONE]');
    expect(preview.textContent).toContain('[REDACTED-AADHAAR]');
    expect(preview.textContent).not.toContain(rawPhone);
    expect(preview.textContent).not.toContain(rawAadhaar);
  });

  it('routes state-specific inspection authorities, portals, and helplines', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    fireEvent.click(screen.getByRole('button', { name: 'Authority routing' }));
    fireEvent.change(screen.getByLabelText('Select State / UT'), {
      target: { value: 'MH' },
    });

    expect(screen.getByText(/Maharashtra — Seeds/i)).toBeTruthy();
    expect(screen.getAllByText(/Superintendent Agriculture Officer/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Maharashtra Department of Agriculture/i })).toBeTruthy();
    expect(screen.getByText('1800-180-1551')).toBeTruthy();
    expect(screen.getByText('1915')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Select State / UT'), {
      target: { value: 'OTHER' },
    });
    expect(
      screen.getByRole('link', { name: /National Portal of India — Official State & UT Websites/i }),
    ).toBeTruthy();
  });

  it('displays authoritative timelines, remedies distinction, safe evidence checks, and clears workspace', () => {
    render(<SeedQualityComplaintInspectionGuide guide={guide} />);

    fireEvent.click(screen.getByRole('button', { name: 'Timelines & remedies' }));
    expect(screen.getByText(/Within 1 month from receipt of sample/i)).toBeTruthy();
    expect(screen.getByText(/No fixed statutory day count/i)).toBeTruthy();
    expect(screen.getByText(/Within 2 years from date cause of action arises/i)).toBeTruthy();
    expect(screen.getByText(/Statutory Inspection & Quality-Control Enforcement/i)).toBeTruthy();
    expect(screen.getByText(/Consumer Disputes Redressal Commission \(e-Jagriti\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Safe evidence' }));
    const checkbox = screen.getByLabelText(/Original packet, bag, tag, and stitched seal kept intact/i);
    fireEvent.click(checkbox);
    expect(screen.getByText(/1 \/ 5 safe checks/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear workspace' }));
    expect(screen.getByText(/0 \/ 5 safe checks/)).toBeTruthy();
    expect(screen.getByText(/Local session entries cleared/i)).toBeTruthy();
  });
});
