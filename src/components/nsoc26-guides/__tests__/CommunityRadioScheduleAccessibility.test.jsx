import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import Page from '../CommunityRadioScheduleAccessibility.jsx';
import guide from '../../../data/nsoc26-guides/5873.js';

describe('CommunityRadioScheduleAccessibility', () => {
  it('renders the standalone service workspace', () => {
    render(<Page guide={guide} />);
    expect(screen.getByRole('heading', { level: 1, name: guide.title })).toBeTruthy();
    expect(screen.getByText('Preparation checklist')).toBeTruthy();
  });
  it('filters and completes preparation tasks', () => {
    render(<Page guide={guide} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: guide.checklist[0].label.slice(0, 7) } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete visible' }));
    expect(screen.getByText(/checks completed/)).toBeTruthy();
  });
  it('expands service stages and rejects unsafe source URLs', () => {
    render(<Page guide={guide} />);
    const step = screen.getByRole('button', { name: new RegExp(guide.steps[0].title) });
    fireEvent.click(step);
    expect(step.getAttribute('aria-expanded')).toBe('true');
    fireEvent.change(screen.getByLabelText('Official source URL'), { target: { value: 'javascript:alert(1)' } });
    expect(screen.queryByText(/Open entered source/)).toBeNull();
  });
  it('provides a private notes field', () => {
    render(<Page guide={guide} />);
    expect(screen.getByLabelText(/Notes/)).toBeTruthy();
  });
});
