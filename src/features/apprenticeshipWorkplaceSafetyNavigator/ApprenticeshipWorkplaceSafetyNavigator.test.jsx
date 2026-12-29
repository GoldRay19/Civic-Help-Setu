// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { render, fireEvent, screen, cleanup } from '@testing-library/react';
import ApprenticeshipWorkplaceSafetyNavigator from './ApprenticeshipWorkplaceSafetyNavigator.jsx';
import { clearWorkspaceState, STORAGE_KEY } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkspaceState();
  window.localStorage.clear();
});

describe('ApprenticeshipWorkplaceSafetyNavigator UI', () => {
  it('renders a single h1, informational boundary, and zero file or password inputs', () => {
    const { container } = render(<ApprenticeshipWorkplaceSafetyNavigator />);
    expect(container.querySelectorAll('h1').length).toBe(1);
    expect(container.querySelectorAll('input[type="file"]').length).toBe(0);
    expect(container.querySelectorAll('input[type="password"]').length).toBe(0);
    expect(screen.getAllByText(/Informational Guidance Only/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard arrow navigation across tabs', () => {
    render(<ApprenticeshipWorkplaceSafetyNavigator />);
    const intakeTab = screen.getByRole('tab', { name: /1\. Safety Intake/i });
    intakeTab.focus();
    fireEvent.keyDown(intakeTab, { key: 'ArrowRight' });
    const authTab = screen.getByRole('tab', { name: /2\. Authorities/i });
    expect(authTab.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(authTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /7\. Privacy & Export/i }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(screen.getByRole('tab', { name: /7\. Privacy & Export/i }), { key: 'Home' });
    expect(intakeTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows emergency banner, DGMS authority, and blocking gate on Practice Case B', () => {
    render(<ApprenticeshipWorkplaceSafetyNavigator />);
    fireEvent.click(screen.getByRole('button', { name: /Practice Case B/i }));
    expect(screen.getByText(/Immediate Danger \/ Medical Emergency Flagged/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /2\. Authorities/i }));
    expect(screen.getByText(/Directorate General of Mines Safety/i)).toBeTruthy();
    const links = screen.getAllByRole('link');
    links.forEach((link) => {
      if (link.getAttribute('href')?.startsWith('http')) {
        expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      }
    });

    fireEvent.click(screen.getByRole('tab', { name: /3\. Workflow/i }));
    expect(screen.getByText(/Official Handoff Gate Active/i)).toBeTruthy();
  });

  it('warns and redacts sensitive text pasted into notes', () => {
    render(<ApprenticeshipWorkplaceSafetyNavigator />);
    const textarea = screen.getByLabelText(/Non-sensitive working notes/i);
    fireEvent.change(textarea, {
      target: { value: 'Contact me on 9876543210 or test@example.com' },
    });
    expect(screen.getByText(/Privacy warning/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Redact sensitive text now/i }));
    expect(textarea.value).not.toContain('9876543210');
    expect(textarea.value).not.toContain('test@example.com');
  });

  it('enforces steward role guard on config override and blocks save without consent', () => {
    render(<ApprenticeshipWorkplaceSafetyNavigator />);
    fireEvent.click(screen.getByRole('tab', { name: /4\. Roles & Config/i }));
    fireEvent.click(screen.getByRole('button', { name: /Apply config override/i }));
    expect(screen.getByText(/not permitted to modify jurisdiction configuration/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Active Workspace Role/i), {
      target: { value: 'source_steward' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply config override/i }));
    expect(screen.getByText(/Applied validated MH config override/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /7\. Privacy & Export/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/Save blocked/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I consent to store redacted/i));
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('toggles Hindi language and recovers from simulated error state', () => {
    render(<ApprenticeshipWorkplaceSafetyNavigator />);
    fireEvent.click(screen.getByRole('button', { name: /भाषा: हिन्दी/i }));
    expect(screen.getByText(/अप्रेंटिसशिप कार्यस्थल सुरक्षा/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/वर्कस्पेस स्थिति पूर्वावलोकन/i), {
      target: { value: 'error' },
    });
    expect(screen.getByText(/simulated error/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry workspace/i }));
    expect(screen.getByText(/1\. Safety Triage/i)).toBeTruthy();
  });
});
