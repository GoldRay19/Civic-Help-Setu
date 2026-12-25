// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import GuidePage from './SeniorCitizenTribunalPreparation';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('Senior Citizen Maintenance Tribunal Filing Preparation and Hearing Information', () => {
  it('renders the guide title and jurisdiction selector', () => {
    render(<GuidePage />);
    expect(screen.getByRole('heading', { name: 'Senior Citizen Maintenance Tribunal Filing Preparation and Hearing Information' })).toBeTruthy();
    expect(screen.getByLabelText(/state \/ union territory/i)).toBeTruthy();
  });

  it('records completion of an actual checklist item', () => {
    render(<GuidePage />);
    const checklistItem = screen.getAllByRole('checkbox')[1];
    fireEvent.click(checklistItem);
    expect(checklistItem.checked).toBe(true);
    expect(screen.getByText(/1 of 6 completed/)).toBeTruthy();
  });

  it('filters the checklist to pending items', () => {
    render(<GuidePage />);
    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.queryByText('Identify the tribunal and competent authority for the relevant district/state under the applicable law.')).toBeNull();
  });

  it('rejects a non-HTTPS source URL', () => {
    render(<GuidePage />);
    fireEvent.change(screen.getByLabelText(/source \/ notice title/i), {
      target: { value: 'Department notice' }
    });
    fireEvent.change(screen.getByLabelText(/official https url/i), {
      target: { value: 'http://example.com/notice' }
    });
    fireEvent.click(screen.getByRole('button', { name: /add source record/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/valid HTTPS/i);
  });

  it('stores a user-added HTTPS source as unverified', () => {
    render(<GuidePage />);
    fireEvent.change(screen.getByLabelText(/source \/ notice title/i), {
      target: { value: 'Official department notice' }
    });
    fireEvent.change(screen.getByLabelText(/official https url/i), {
      target: { value: 'https://example.gov.in/notice' }
    });
    fireEvent.click(screen.getByRole('button', { name: /add source record/i }));
    expect(screen.getByText('Official department notice')).toBeTruthy();
    expect(screen.getByText(/user-added; not independently verified/i)).toBeTruthy();
  });

  it('warns against entering sensitive identifiers in notes', () => {
    render(<GuidePage />);
    expect(screen.getByText(/do not enter identity, bank, medical or case identifiers/i)).toBeTruthy();
  });
});
