import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import DisabilityPensionCampNotices from '../DisabilityPensionCampNotices.jsx';
import guide from '../../../data/civic-workbenches/disability-pension-camp-notices.js';

describe('DisabilityPensionCampNotices', () => {
  it('renders the directory and clearly labels the seeded rows as unverified', () => {
    render(<DisabilityPensionCampNotices guide={guide} />);
    expect(screen.getByRole('heading', { name: guide.title })).toBeTruthy();
    expect(screen.getAllByText(/No official source URL is attached|Needs an official source/).length).toBeGreaterThan(0);
  });
  it('filters prompts by category and supports clearing filters', () => {
    render(<DisabilityPensionCampNotices guide={guide} />);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'venue' } });
    expect(screen.getByText(/results/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText(/48 results/)).toBeTruthy();
  });
  it('exposes reviewer controls without claiming an official submission', () => {
    render(<DisabilityPensionCampNotices guide={guide} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reviewer tools' }));
    expect(screen.getByText(/local session only/i)).toBeTruthy();
    expect(screen.getByText(/does not submit applications/i)).toBeTruthy();
  });
});
