import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import VikaasDayCareCentreFinder from './VikaasDayCareCentreFinder';

describe('VikaasDayCareCentreFinder', () => {
  it('renders its feature heading and verification warning', () => {
    render(<VikaasDayCareCentreFinder />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getByText(/research starting points, not confirmed scheme listings/i)).toBeTruthy();
  });
  it('shows official-source links and unverified status', () => {
    render(<VikaasDayCareCentreFinder />);
    expect(screen.getAllByText(/unverified — confirm first/i).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /official source/i }).length).toBeGreaterThan(0);
  });
  it('opens the preparation checklist and supports checklist interaction', () => {
    render(<VikaasDayCareCentreFinder />);
    fireEvent.click(screen.getByRole('button', { name: /open checklist/i }));
    expect(screen.getByRole('heading', { name: /before you rely on a listing/i })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);
  });
  it('keeps correction notes local and does not claim authority submission', () => {
    render(<VikaasDayCareCentreFinder />);
    fireEvent.change(screen.getByLabelText(/what should maintainers verify/i), { target: { value: 'Check the latest official notice.' } });
    fireEvent.click(screen.getByRole('button', { name: /prepare correction note/i }));
    expect(screen.getByRole('status').textContent).toMatch(/prepared locally/i);
  });
});
