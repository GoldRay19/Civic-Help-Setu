import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import FacilityAccessibilitySummary from './FacilityAccessibilitySummary';

describe('FacilityAccessibilitySummary', () => {
  it('labels missing accessibility fields as not yet verified', () => {
    render(<FacilityAccessibilitySummary facility={{ name: 'Community Hall' }} />);
    expect(screen.getAllByText('Not yet verified')).toHaveLength(5);
    expect(screen.getByText('0 of 5 details recorded')).toBeTruthy();
  });

  it('distinguishes available, not-listed and unknown values', () => {
    render(<FacilityAccessibilitySummary facility={{
      name: 'Community Hall',
      accessibility: { wheelchairAccessible: true, accessibleWashroom: false },
    }} />);
    expect(screen.getByText('Listed as available')).toBeTruthy();
    expect(screen.getByText('Not listed as available')).toBeTruthy();
    expect(screen.getAllByText('Not yet verified')).toHaveLength(3);
    expect(screen.getByText('2 of 5 details recorded')).toBeTruthy();
  });

  it('shows source freshness context without claiming live verification', () => {
    render(<FacilityAccessibilitySummary facility={{
      name: 'Community Hall',
      auditMetadata: { lastVerified: '2026-12-01', sourceUrl: 'https://example.gov.in/facility' },
    }} />);
    expect(screen.getByText(/Record date: 2026-12-01/)).toBeTruthy();
    expect(screen.getByText(/confirm it before travel/)).toBeTruthy();
  });
});
