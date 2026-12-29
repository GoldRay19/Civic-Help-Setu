// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WomenShgCreditSubsidyNavigator from './WomenShgCreditSubsidyNavigator.jsx';
import { clearNavigatorState } from './storage.js';

afterEach(() => {
  cleanup();
  clearNavigatorState();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <WomenShgCreditSubsidyNavigator {...props} />
    </MemoryRouter>
  );
}

describe('WomenShgCreditSubsidyNavigator UI (#7296)', () => {
  it('renders safeguards, jurisdiction router, loading and error states accessibly', () => {
    const { unmount } = renderNavigator({ initialLoading: true });
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    unmount();

    const errRender = renderNavigator({ initialError: 'Simulated failure' });
    expect(screen.getByRole('alert').textContent).toContain('Simulated failure');
    errRender.unmount();

    renderNavigator();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Women Self-Help Group Credit Linkage and Subsidy Navigator'
    );
    expect(screen.getAllByText(/NOT guaranteed/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('branches cleanly when switching state to Delhi and stage to subsidy', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'DL' },
    });
    expect(screen.getByText(/DAY-NRLM is not implemented in Delhi/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What do you need help with/i), {
      target: { value: 'subsidy' },
    });
    expect(screen.getByText(/PMFME continuation after September 2026 is unconfirmed/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation, checklist progress, grievance redaction, and source empty state', () => {
    renderNavigator();

    const routerTab = screen.getByRole('tab', { name: /Workflow Router/i });
    routerTab.focus();
    fireEvent.keyDown(routerTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /Schemes & Lenders/i }).getAttribute('aria-selected')
    ).toBe('true');
    expect(screen.getByText(/Commercial Banks, RRBs, Cooperative Banks/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Follow-Up/i }));
    const boxes = screen.getAllByRole('checkbox');
    fireEvent.click(boxes[0]);
    expect(screen.getByText(/Readiness: 1 of/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Grievance Draft/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Masked Draft/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/at least 15 characters/i);

    fireEvent.change(screen.getByLabelText(/Describe what happened/i), {
      target: {
        value: 'Loan delayed at branch for 40 days; phone 9876543210 and OTP 998877.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Masked Draft/i }));
    const draft = screen.getByLabelText(/Generated grievance draft/i).textContent;
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('998877');

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'nonexistent-search-xyz' },
    });
    expect(screen.getByText(/No matching records found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/DAY-NRLM Revolving Fund/i).length).toBeGreaterThanOrEqual(2);
  });

  it('supports bilingual Hindi toggle and Admin Maintenance local staging flow', () => {
    renderNavigator();

    fireEvent.change(screen.getByLabelText(/Language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('महिला स्वयं सहायता समूह');

    fireEvent.click(screen.getByRole('button', { name: /एडमिन रखरखाव/i }));
    expect(screen.getByText(/localStorage/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save to Local Staging/i }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Paste exported JSON bundle/i), {
      target: { value: '{invalid json' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Import Bundle/i }));
    expect(screen.getByText(/Invalid JSON syntax/i)).toBeTruthy();
  });
});
