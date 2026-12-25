// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ServiceCharterPortal from './ServiceCharterPortal.jsx';
import { createInitialRegistryState } from './catalog.js';
import { ROLES } from './privacy.js';

afterEach(() => {
  cleanup();
});

function renderPortal(props = {}) {
  return render(
    <MemoryRouter>
      <ServiceCharterPortal initialState={createInitialRegistryState()} {...props} />
    </MemoryRouter>,
  );
}

describe('ServiceCharterPortal UI (#5646)', () => {
  it('displays out-of-scope disclaimers, layer separation, and stale/conflicting/unavailable badges', () => {
    renderPortal();

    expect(screen.getByRole('note', { name: /Out of scope notice/i }).textContent).toContain(
      'NO official accreditation',
    );
    expect(screen.getByRole('note', { name: /No compliance score policy/i }).textContent).toContain(
      'never calculates, infers, ranks',
    );
    expect(screen.getAllByText(/Stale \(Needs Re-verification\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Conflicting Sources/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unavailable at Source/i).length).toBeGreaterThan(0);
  });

  it('filters registry records and opens version comparison diff', () => {
    renderPortal();

    const search = screen.getByLabelText(/Search services, orders, officers, docs/i);
    fireEvent.change(search, { target: { value: 'Domicile' } });
    expect(screen.getByText(/1 matching records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /2\. Version Comparison/i }));
    expect(screen.getByText(/Service Standard Timeline/i)).toBeTruthy();
    expect(screen.getByText(/15 working days/i)).toBeTruthy();
    expect(screen.getByText(/10 working days/i)).toBeTruthy();
    expect(screen.getAllByText(/GAD\/RTS\/2026\/GR-208/i).length).toBeGreaterThan(0);
  });

  it('accepts a public correction submission, redacts PII, and keeps official records separate', () => {
    renderPortal();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Public Corrections/i }));
    fireEvent.change(screen.getByLabelText(/Factual Description/i), {
      target: {
        value: 'Delhi charter FAQ updated; notify citizen@example.com or 9876543210.',
      },
    });
    fireEvent.change(screen.getByLabelText(/Cited Official URL/i), {
      target: { value: 'https://edistrict.delhigovt.nic.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit to Correction Queue/i }));

    expect(screen.getByRole('status').textContent).toContain('Official registry records remain unchanged');
    expect(screen.getByRole('status').textContent).toContain('Privacy Safeguard Active');
    expect(screen.queryByText(/citizen@example\.com/)).toBeNull();
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('enforces role-based editorial boundaries and runs sample ingestion as Editor', () => {
    renderPortal({ defaultRole: ROLES.PUBLIC_VIEWER });

    fireEvent.click(screen.getByRole('tab', { name: /5\. Editorial & Health/i }));
    expect(screen.getByText(/cannot moderate the editorial queue/i)).toBeTruthy();
    const ingestBtn = screen.getByRole('button', { name: /Run Validated Sample Ingestion/i });
    expect(ingestBtn.disabled).toBe(true);

    // Switch preview role to Registry Editor
    fireEvent.change(screen.getByLabelText(/Active Preview Role/i), {
      target: { value: ROLES.EDITOR },
    });
    expect(screen.getByRole('button', { name: /Run Validated Sample Ingestion/i }).disabled).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Run Validated Sample Ingestion/i }));

    const report = screen.getByRole('status').textContent;
    expect(report).toContain('Duplicates skipped: 1');
    expect(report).toContain('Rejected invalid: 1');
    expect(report).toContain('complianceScore');
  });

  it('shows exports and maintainer documentation under Exports & Governance tab', () => {
    renderPortal();

    fireEvent.click(screen.getByRole('tab', { name: /6\. Exports & Governance/i }));
    expect(screen.getByLabelText(/Export preview/i).textContent).toContain('"infersComplianceScore": false');
    expect(screen.getByText(/docs\/issue-5646-state-service-charter-portal\.md/)).toBeTruthy();
    expect(screen.getByText(/All six registered schema entities/i)).toBeTruthy();
  });
});
