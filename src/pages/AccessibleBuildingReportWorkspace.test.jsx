import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AccessibleBuildingReportWorkspace from './AccessibleBuildingReportWorkspace';

function renderWorkspace() {
  return render(
    <MemoryRouter>
      <AccessibleBuildingReportWorkspace />
    </MemoryRouter>
  );
}

describe('Accessible Public Building Report Workspace', () => {
  it('renders the dedicated workspace heading and privacy reminder', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { name: 'Accessible Public Building Report Workspace' })).toBeTruthy();
    expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();
  });

  it('accepts non-sensitive details in the preparation form', () => {
    renderWorkspace();
    const field = screen.getByLabelText('Building or facility name');
    fireEvent.change(field, { target: { value: 'Example entry' } });
    expect(field.value).toBe('Example entry');
  });

  it('updates checklist progress when an action is marked complete', () => {
    renderWorkspace();
    const checkbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(screen.getByRole('progressbar', { name: 'Checklist completion' }).getAttribute('aria-valuenow')).toBe('13');
  });
});
