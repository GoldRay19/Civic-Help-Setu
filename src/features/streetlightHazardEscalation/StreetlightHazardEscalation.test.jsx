// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StreetlightHazardEscalation from './StreetlightHazardEscalation.jsx';
import { clearGuideState } from './storage.js';

afterEach(() => {
  cleanup();
  clearGuideState();
});

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <StreetlightHazardEscalation {...props} />
    </MemoryRouter>
  );
}

describe('StreetlightHazardEscalation interactive UI', () => {
  it('branches on jurisdiction and electrical hazard selection with urgent banner', () => {
    renderWorkflow();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Municipal Streetlight Outage and Electrical Hazard Escalation'
    );

    fireEvent.change(screen.getByLabelText('City / State / Jurisdiction'), {
      target: { value: 'up_state' },
    });
    expect(screen.getByText(/Conflicting guidance noted/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Issue type'), {
      target: { value: 'exposed_wiring' },
    });
    expect(screen.getByText('Life-Safety Electrical Hazard Guidance')).toBeTruthy();
    expect(screen.getAllByText('[URGENT_SAFETY]').length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tablist navigation and duplicate grouping by pole code', () => {
    renderWorkflow();
    const firstTab = screen.getByRole('tab', { name: /1\. Route/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const assetTab = screen.getByRole('tab', { name: /2\. Asset/i });
    expect(assetTab.getAttribute('aria-selected')).toBe('true');

    const input = screen.getByLabelText('Public asset reference (optional)');
    fireEvent.change(input, { target: { value: '9876543210' } });
    expect(screen.getByText(/sensitive data/i)).toBeTruthy();

    fireEvent.change(input, { target: { value: 'demo-pole-12-04' } });
    expect(screen.getByText('DEMO-POLE-12-04')).toBeTruthy();
    expect(screen.getAllByText(/\[HIGH_MATCH\]/).length).toBeGreaterThanOrEqual(1);
  });

  it('toggles evidence checklist items and adds/updates/removes local tracker entries', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Evidence/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of /i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Local Status/i }));
    // Try submitting without asset ref or corridor -> validation error
    fireEvent.click(screen.getByRole('button', { name: /Add to local tracker/i }));
    expect(screen.getByText(/Provide either a public pole\/feeder ID/i)).toBeTruthy();

    // Fill corridor in Asset tab, then add
    fireEvent.click(screen.getByRole('tab', { name: /2\. Asset/i }));
    fireEvent.change(screen.getByLabelText('Public corridor or landmark description'), {
      target: { value: 'School crossing near north park gate' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /4\. Local Status/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add to local tracker/i }));
    expect(screen.getByText(/Local draft added to tracker/i)).toBeTruthy();
    expect(screen.getByText(/School crossing near north park gate/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByText('No local tracking entries yet')).toBeTruthy();
  });

  it('enforces consent-gated local save and withdrawal', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    expect(screen.getByText(/Consent is required/i)).toBeTruthy();

    const consentBox = screen.getByLabelText(/Allow saving my redacted draft/i);
    fireEvent.click(consentBox);
    fireEvent.click(screen.getByRole('button', { name: /Save locally/i }));
    expect(screen.getByText(/Saved locally via/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent/i }));
    expect(screen.getByText(/Consent withdrawn and locally saved data cleared/i)).toBeTruthy();
  });

  it('validates correction reports and generates local unsent JSON drafts', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByText(/Please specify the affected city/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Affected city/i), {
      target: { value: 'Chennai, Tamil Nadu' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://www.chennaicorporation.gov.in/gcc/complaints/' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Streetlight subcategory URL moved under the new GCC portal tab.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByText(/Local correction draft ready/i)).toBeTruthy();
    expect(screen.getByText(/"submitted": false/)).toBeTruthy();
  });

  it('switches cleanly between loading, empty, error, and ready states', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('button', { name: 'Preview loading state' }));
    expect(screen.getByText('Loading streetlight escalation guide')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Preview empty state' }));
    expect(screen.getByText('No matching source records')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Preview error state' }));
    expect(screen.getByText(/Unable to display local guide view/)).toBeTruthy();

    fireEvent.click(
      within(screen.getByRole('alert')).getByRole('button', { name: 'Return to workflow' })
    );
    expect(screen.getByRole('heading', { name: /Jurisdiction & Hazard-Aware Agency Routing/i })).toBeTruthy();
  });
});
