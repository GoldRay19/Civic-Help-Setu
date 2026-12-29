// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GovernmentHostelSafetyGrievancePortalGuide from './GovernmentHostelSafetyGrievancePortalGuide.jsx';
import { clearPortalState, STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <GovernmentHostelSafetyGrievancePortalGuide {...props} />
    </MemoryRouter>,
  );
}

describe('GovernmentHostelSafetyGrievancePortalGuide UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearPortalState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, disclaimer, and live online/offline indicator', () => {
    renderGuide({ initialOnline: false });
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(screen.getByText(/Government Hostel Safety & Grievance Escalation Portal Guide/i)).toBeTruthy();
    expect(screen.getByText(/Offline Mode/i)).toBeTruthy();
    expect(screen.getByText(/no live seat or complaint status/i)).toBeTruthy();
  });

  it('supports keyboard tablist navigation (ArrowRight, End, Home)', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Finder & Routing/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /2\. Document Checklist/i })).toBeTruthy();

    const secondTab = screen.getByRole('tab', { name: /2\. Checklist & Prep/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /6\. Administrator Maintenance Console/i })).toBeTruthy();

    const lastTab = screen.getByRole('tab', { name: /6\. Admin Console/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('heading', { name: /1\. Hostel Service Finder/i })).toBeTruthy();
  });

  it('updates routing dynamically, shows immediate safety alert, and validates days waiting', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Institution Variant/i), {
      target: { value: 'residential_school_emrs' },
    });
    fireEvent.change(screen.getByLabelText(/Hostel Workflow Topic/i), {
      target: { value: 'safety' },
    });
    expect(screen.getAllByText(/DCPU/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByLabelText(/Immediate fire, violence, abuse/i));
    expect(screen.getByText(/Immediate Safety Priority:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Days Waiting/i), {
      target: { value: '-5' },
    });
    expect(screen.getByText(/Enter a whole number between 0 and 3650/i)).toBeTruthy();
  });

  it('supports full citizen correction report -> admin triage -> override workflow', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Report Correction/i }));

    // Block PII without echoing
    fireEvent.change(screen.getByLabelText(/Affected Jurisdiction/i), {
      target: { value: 'Maharashtra Welfare Hostels' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'Broken circular link, call 9876543210 for details.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add to Local Review Queue/i }));
    const errAlert = screen.getByRole('alert');
    expect(errAlert.textContent).toContain('phone number');
    expect(errAlert.textContent).not.toContain('9876543210');

    // Submit clean report
    fireEvent.change(screen.getByLabelText(/Official HTTPS Reference URL/i), {
      target: { value: 'https://sjsa.maharashtra.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'The hostel admission link redirected to the department homepage.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add to Local Review Queue/i }));
    expect(screen.getByText(/added to the local Administrator Maintenance Queue/i)).toBeTruthy();

    // Triage in Admin Console
    fireEvent.click(screen.getByRole('tab', { name: /6\. Admin Console/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Approve$/i }));
    expect(screen.getByText(/\[APPROVED\]/i)).toBeTruthy();

    // Save validated metadata override
    fireEvent.change(screen.getByLabelText(/Update Note/i), {
      target: { value: 'Updated verified reference after checking department portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply Local Override/i }));
    expect(screen.getByText(/Validated metadata override applied locally/i)).toBeTruthy();
  });

  it('renders checklist redaction notice and keeps localStorage empty until consent', () => {
    renderGuide();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /2\. Checklist & Prep/i }));
    fireEvent.change(screen.getByLabelText(/Private Offline Notes/i), {
      target: { value: 'Follow up emailed to user@example.org' },
    });
    expect(screen.getByText(/Detected sensitive categories/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByLabelText(/Save redacted progress locally/i));
    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).not.toBeNull();
    expect(saved).not.toContain('user@example.org');
  });

  it('renders loading, empty, and error states with retry recovery', () => {
    const { unmount } = renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading hostel workflow guide/i)).toBeTruthy();
    unmount();

    const { unmount: unmountEmpty } = renderGuide({ initialViewState: 'empty' });
    expect(screen.getByText(/No hostel workflow configured/i)).toBeTruthy();
    unmountEmpty();

    renderGuide({ initialViewState: 'error', initialError: 'Simulated load failure' });
    expect(screen.getByText(/Unable to display hostel guide/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /1\. Hostel Service Finder/i })).toBeTruthy();
  });
});
