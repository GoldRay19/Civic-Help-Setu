// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ClearCategoryFilterAction from './ClearCategoryFilterAction';

afterEach(cleanup);

describe('ClearCategoryFilterAction', () => {
  it('does not render when no category filter is active', () => {
    const { container } = render(<ClearCategoryFilterAction category="All" onClear={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows the active category and an accessible clear action', () => {
    render(<ClearCategoryFilterAction category="Education" onClear={vi.fn()} />);
    expect(screen.getByText(/category filter active/i).textContent).toContain('Education');
    expect(screen.getByRole('button', { name: /clear category filter: education/i })).toBeTruthy();
  });

  it('clears only through the supplied category callback', () => {
    const onClear = vi.fn();
    render(<ClearCategoryFilterAction category="Health" onClear={onClear} />);
    fireEvent.click(screen.getByRole('button', { name: /clear category filter/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
  it('does not display a control for an empty category value', () => {
    const { container } = render(<ClearCategoryFilterAction category="" onClear={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('does not invoke the callback until the user activates the button', () => {
    const onClear = vi.fn();
    render(<ClearCategoryFilterAction category="Pensions" onClear={onClear} />);
    expect(onClear).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /clear category filter: pensions/i })).toBeTruthy();
  });

  it('keeps the action keyboard operable as a native button', () => {
    render(<ClearCategoryFilterAction category="Health" onClear={vi.fn()} />);
    expect(screen.getByRole('button', { name: /clear category filter/i }).tagName).toBe('BUTTON');
  });

});