import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ConsumerCommissionCaseStatus from '../ConsumerCommissionCaseStatus.jsx';
import guide from '../../../data/nsoc26-guides/5888.js';

describe('ConsumerCommissionCaseStatus', () => {
  it('renders a standalone service workspace with the guide title', () => {
    render(<ConsumerCommissionCaseStatus guide={guide} />);
    expect(screen.getByRole('heading', { level: 1, name: guide.title })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Preparation checklist' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Service journey' })).toBeTruthy();
  });

  it('filters preparation tasks and updates completion progress', () => {
    render(<ConsumerCommissionCaseStatus guide={guide} />);
    const search = screen.getByRole('searchbox', { name: 'Search checklist' });
    fireEvent.change(search, { target: { value: guide.checklist[0].label.slice(0, 8) } });
    expect(screen.getByText(guide.checklist[0].label)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Complete visible' }));
    expect(screen.getByText(/1 of .* checks completed/)).toBeTruthy();
  });

  it('expands journey steps and records source verification details', () => {
    render(<ConsumerCommissionCaseStatus guide={guide} />);
    const first = screen.getByRole('button', { name: new RegExp(guide.steps[0].title) });
    fireEvent.click(first);
    expect(first.getAttribute('aria-expanded')).toBe('true');
    fireEvent.change(screen.getByLabelText('Official source URL'), { target: { value: 'https://example.gov.in/notice' } });
    expect(screen.getByText(/verification date is still missing/i)).toBeTruthy();
  });

  it('provides safe source URL handling and a private notes area', () => {
    render(<ConsumerCommissionCaseStatus guide={guide} />);
    fireEvent.change(screen.getByLabelText('Official source URL'), { target: { value: 'javascript:alert(1)' } });
    expect(screen.queryByText(/Open entered source in a new tab/)).toBeNull();
    expect(screen.getByLabelText(/Notes/)).toBeTruthy();
  });
});
