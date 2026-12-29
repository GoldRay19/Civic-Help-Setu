// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import GovernmentApprenticeshipGrievanceNavigator from './GovernmentApprenticeshipGrievanceNavigator.jsx';
import { clearNavigatorStorage } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <GovernmentApprenticeshipGrievanceNavigator {...props} />
    </MemoryRouter>
  );
}

describe('GovernmentApprenticeshipGrievanceNavigator UI', () => {
  beforeEach(() => {
    clearNavigatorStorage();
  });

  afterEach(() => {
    cleanup();
    clearNavigatorStorage();
  });

  it('renders single H1, safeguards, non-live notice, and helplines', () => {
    const { container } = renderNavigator();
    expect(container.querySelectorAll('h1').length).toBe(1);
    expect(screen.getByText(/Independent Informational Platform/i)).toBeTruthy();
    expect(screen.getByText(/No Live Integration/i)).toBeTruthy();
    expect(screen.getByText('112')).toBeTruthy();
    expect(screen.getByText('15100')).toBeTruthy();
    expect(screen.getByText('1930')).toBeTruthy();
  });

  it('supports keyboard tab navigation and separates portal vs employer obligations', () => {
    renderNavigator();
    const routerTab = screen.getByRole('tab', { name: /1\. Route & Rules/i });
    routerTab.focus();
    fireEvent.keyDown(routerTab, { key: 'ArrowRight' });

    const compareTab = screen.getByRole('tab', { name: /2\. Portal vs Employer/i });
    expect(compareTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Portal Process \(Official Platform Steps\)/i)).toBeTruthy();
    expect(screen.getByText(/Employer \/ Training Provider Obligations/i)).toBeTruthy();
  });

  it('validates stipend inputs and displays G.S.R. 610(E) comparison feedback', () => {
    renderNavigator({ initialTab: 'stipend' });
    const paidInput = screen.getByLabelText(/Monthly Stipend Received/i);
    fireEvent.change(paidInput, { target: { value: '-50' } });
    fireEvent.click(screen.getByRole('button', { name: /Compare Against Reference Floors/i }));
    expect(screen.getByText(/Amount cannot be negative/i)).toBeTruthy();

    fireEvent.change(paidInput, { target: { value: '8000' } });
    fireEvent.click(screen.getByRole('button', { name: /Compare Against Reference Floors/i }));
    expect(screen.getByText(/1,600 below G\.S\.R\. 610\(E\)/i)).toBeTruthy();
  });

  it('supports loading, empty, and error UI state previews with retry recovery', () => {
    renderNavigator({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading Apprenticeship Navigator/i)).toBeTruthy();

    const preview = screen.getByLabelText(/Preview UI State/i);
    fireEvent.change(preview, { target: { value: 'empty' } });
    expect(screen.getByText(/No Matching Guidance Selected/i)).toBeTruthy();

    fireEvent.change(preview, { target: { value: 'error' } });
    expect(screen.getByText(/Unable to Load Guidance Snapshot/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Jurisdiction-Aware Apprenticeship Router/i })).toBeTruthy();
  });

  it('queues a citizen gap report and manages it inside the local Admin Console', () => {
    renderNavigator({ initialTab: 'report' });
    fireEvent.change(screen.getByLabelText(/Affected State \/ Track \/ Authority/i), {
      target: { value: 'Rajasthan State SAA' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'Direct state apprenticeship grievance portal link needs review.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue Local Gap Report/i }));
    expect(screen.getByText(/Gap report queued locally/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Admin Maintenance \(Local\)/i }));
    expect(screen.getByText(/Local Browser Simulation Only/i)).toBeTruthy();
    expect(screen.getByText('Rajasthan State SAA')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Official HTTPS URL \(allowlisted only\)/i), {
      target: { value: 'https://bad-domain.example.com/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Override/i }));
    expect(screen.getByText(/not in the allowlisted official apprenticeship domains/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview Formula-Safe Audit CSV/i }));
    expect(screen.getByText(/Audit CSV Export Preview/i)).toBeTruthy();
  });
});
