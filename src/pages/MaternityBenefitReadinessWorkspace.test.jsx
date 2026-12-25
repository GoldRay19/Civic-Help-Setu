// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MaternityBenefitReadinessWorkspace from './MaternityBenefitReadinessWorkspace';

const renderPage = () => render(
  <MemoryRouter>
    <MaternityBenefitReadinessWorkspace />
  </MemoryRouter>
);

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

describe('Maternity benefit and workplace return-to-work journey', () => {
  it('shows the limits and private-by-default storage behaviour', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: /Maternity Benefit and Workplace Return-to-Work Rights Journey Planner/i })).toBeTruthy();
    expect(screen.getByText(/does not save them to browser storage/i)).toBeTruthy();
    expect(screen.getByText(/does not decide eligibility, entitlement, or outcome/i)).toBeTruthy();
    expect(screen.getByLabelText('General note')).toBeTruthy();
  });

  it('routes an ESI-possible employee to ESIC and workplace sources', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Employment category'), { target: { value: 'esi_possible' } });

    expect(screen.getByRole('heading', { name: /Check the ESI route and workplace route/i })).toBeTruthy();
    expect(screen.getAllByRole('link', { name: /Open official source/i }).length).toBeGreaterThan(0);
    expect(screen.getByText(/Employees’ State Insurance Corporation/i)).toBeTruthy();
  });

  it('shows state-specific confirmation and historical status for Telangana', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('State or Union Territory'), { target: { value: 'Telangana' } });

    expect(screen.getByText('State information needs confirmation')).toBeTruthy();
    expect(screen.getAllByText(/current status unconfirmed/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/old scheme period ending in 2022/i).length).toBeGreaterThan(0);
  });

  it('marks the public employment source as applying only within its stated scope', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('Employment category'), { target: { value: 'public_employee' } });

    expect(screen.getByText(/State, local, PSU, and other public employers may follow different rules/i)).toBeTruthy();
    expect(screen.getByText(/Department of Personnel and Training/i)).toBeTruthy();
  });

  it('shows the formal and informal routes side by side in plain language', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: /Where formal and informal work routes may differ/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Employee or formal workplace route' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Informal, self-employed, or gig work route' })).toBeTruthy();
  });

  it('tracks user-entered dates and offers a neutral editable communication draft', () => {
    renderPage();
    const applicationDate = screen.getByLabelText('Application or request date');
    fireEvent.change(applicationDate, { target: { value: '2026-12-01' } });
    expect(applicationDate.value).toBe('2026-12-01');

    const message = screen.getByLabelText('Editable message draft');
    fireEvent.change(message, { target: { value: 'Please tell me the current process.' } });
    expect(message.value).toBe('Please tell me the current process.');
  });

  it('keeps checklist interaction and notes in page memory without browser storage', () => {
    renderPage();
    const item = screen.getAllByRole('checkbox')[0];
    fireEvent.click(item);
    fireEvent.change(screen.getByLabelText('General note'), { target: { value: 'Ask which checklist version is current.' } });

    expect(item.checked).toBe(true);
    expect(screen.getByText(/1 checklist item marked complete/i)).toBeTruthy();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('resets checklist ticks when the selected work pathway changes', () => {
    renderPage();
    const category = screen.getByLabelText('Employment category');
    fireEvent.change(category, { target: { value: 'private_employee' } });
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);

    fireEvent.change(category, { target: { value: 'informal_worker' } });
    expect(screen.getAllByRole('checkbox').every((checkbox) => !checkbox.checked)).toBe(true);
  });

  it('clears the page session using the explicit clear action', () => {
    renderPage();
    const category = screen.getByLabelText('Employment category');
    fireEvent.change(category, { target: { value: 'informal_worker' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear page session' }));

    expect(category.value).toBe('');
    expect(screen.getAllByRole('status').some((element) => /cleared/i.test(element.textContent))).toBe(true);
  });
});
