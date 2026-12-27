import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Workspace from './Workspace.jsx';

describe('voter-id-address-shift-electoral-roll-status workspace', () => {
  it('renders the guide title and official source links', () => {
    render(<Workspace />);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /your checklist/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /primary service portal/i })).toBeTruthy();
  });
  it('updates checklist progress when a task is checked', () => {
    render(<Workspace />);
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of 20 tasks complete/i)).toBeTruthy();
  });
  it('shows a validation message when reference is missing', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: /prepare enquiry draft/i }));
    expect(screen.getByRole('status').textContent).toMatch(/reference/i);
  });
  it('filters the checklist', () => {
    render(<Workspace />);
    fireEvent.change(screen.getByPlaceholderText(/search checklist/i), { target: { value: 'acknowledgement' } });
    expect(screen.getByText(/no checklist tasks match/i) === null).toBe(true);
  });
});
