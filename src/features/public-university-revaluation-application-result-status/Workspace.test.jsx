// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FEATURE } from './data.js';
import Workspace from './Workspace.jsx';

describe('feature workspace UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders the feature title, progress and checklist', () => {
    render(<Workspace />);
    expect(screen.getByRole('heading', { name: FEATURE.title })).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: 'Checklist completion' })).toBeTruthy();
    expect(screen.getByText(FEATURE.tasks[0].label)).toBeTruthy();
  });

  it('filters checklist items by search text', () => {
    render(<Workspace />);
    const search = screen.getByPlaceholderText('Search requirements…');
    fireEvent.change(search, { target: { value: FEATURE.tasks[0].label.slice(0, 10) } });
    expect(screen.getByText(FEATURE.tasks[0].label)).toBeTruthy();
  });

  it('shows validation errors for an incomplete source', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Add official source' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save source' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('authority is required.')).toBeTruthy();
  });

  it('rejects an insecure source URL', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Add official source' }));
    fireEvent.change(screen.getByLabelText('Issuing authority'), { target: { value: 'Example department' } });
    fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'Example district' } });
    fireEvent.change(screen.getByLabelText('Source title'), { target: { value: 'Public notice' } });
    fireEvent.change(screen.getByLabelText('HTTPS URL'), { target: { value: 'http://example.gov.in' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save source' }));
    expect(screen.getByText('Use a valid HTTPS URL without embedded credentials.')).toBeTruthy();
  });

  it('stores valid source metadata in the feature-specific local draft', () => {
    render(<Workspace />);
    fireEvent.click(screen.getByRole('button', { name: 'Add official source' }));
    fireEvent.change(screen.getByLabelText('Issuing authority'), { target: { value: 'Example department' } });
    fireEvent.change(screen.getByLabelText('Jurisdiction'), { target: { value: 'Example district' } });
    fireEvent.change(screen.getByLabelText('Source title'), { target: { value: 'Public notice' } });
    fireEvent.change(screen.getByLabelText('HTTPS URL'), { target: { value: 'https://example.gov.in/notice' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save source' }));
    expect(screen.getByText('Public notice')).toBeTruthy();

    const storageKey = [FEATURE.slug, 'draft', 'v1'].join(':');
    const saved = JSON.parse(window.localStorage.getItem(storageKey));
    expect(saved.sources).toHaveLength(1);
  });

  it('renders the responsive workspace grid', () => {
    const { container } = render(<Workspace />);
    expect(container.querySelector('.civic-workspace .workspace-grid')).toBeTruthy();
  });
});
