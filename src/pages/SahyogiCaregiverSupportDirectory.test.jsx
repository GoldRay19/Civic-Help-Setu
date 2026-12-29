import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SahyogiCaregiverSupportDirectory from './SahyogiCaregiverSupportDirectory';

describe('SahyogiCaregiverSupportDirectory', () => {
  it('renders the feature heading and an explicit verification notice', () => {
    render(<SahyogiCaregiverSupportDirectory />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getByText(/research starting points, not confirmed scheme listings/i)).toBeTruthy();
  });

  it('shows source provenance and keeps unverified records visibly labelled', () => {
    render(<SahyogiCaregiverSupportDirectory />);
    expect(screen.getAllByText(/unverified — confirm first/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /official source/i }).length).toBeGreaterThan(0);
  });

  it('filters guidance and can open the personal checklist', () => {
    render(<SahyogiCaregiverSupportDirectory />);
    fireEvent.click(screen.getByRole('button', { name: /open checklist/i }));
    expect(screen.getByRole('heading', { name: /before you rely on a listing/i })).toBeTruthy();
    expect(screen.getByRole('checkbox').checked).toBe(false);
  });

  it('prepares a local correction note without claiming it was submitted', () => {
    render(<SahyogiCaregiverSupportDirectory />);
    fireEvent.change(screen.getByLabelText(/what should maintainers verify/i), { target: { value: 'Please verify the latest notice.' } });
    fireEvent.click(screen.getByRole('button', { name: /prepare correction note/i }));
    expect(screen.getByRole('status').textContent).toMatch(/prepared locally/i);
  });
});
