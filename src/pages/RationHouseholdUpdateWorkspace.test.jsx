import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RationHouseholdUpdateWorkspace from './RationHouseholdUpdateWorkspace';

function renderWorkspace() {
  return render(
    <MemoryRouter>
      <RationHouseholdUpdateWorkspace />
    </MemoryRouter>
  );
}

describe('Ration Card Household Member Update Guide', () => {
  it('renders the dedicated workspace heading and privacy reminder', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { name: 'Ration Card Household Member Update Guide' })).toBeTruthy();
    expect(screen.getByText(/Do not enter Aadhaar numbers/i)).toBeTruthy();
  });

  it('accepts non-sensitive details in the preparation form', () => {
    renderWorkspace();
    const field = screen.getByLabelText('Issuing State or UT');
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
