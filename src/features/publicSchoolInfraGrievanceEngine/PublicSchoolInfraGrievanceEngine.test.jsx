// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicSchoolInfraGrievanceEngine from './PublicSchoolInfraGrievanceEngine.jsx';
import { purgePersistedState } from './storage.js';

afterEach(() => {
  cleanup();
  purgePersistedState();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <PublicSchoolInfraGrievanceEngine asOfDate="2026-12-29" />
    </MemoryRouter>,
  );
}

describe('PublicSchoolInfraGrievanceEngine UI workflow', () => {
  it('renders single heading, disclaimer, emergency alert, and resolves Delhi split-agency conflict', () => {
    renderPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT affiliated with the Ministry of Education/i)).toBeTruthy();
    expect(screen.getByText(/112 \/ 108/i)).toBeTruthy();

    const workflowPanel = within(document.getElementById('psig-panel-workflow'));
    fireEvent.change(workflowPanel.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'delhi' },
    });
    fireEvent.change(workflowPanel.getByLabelText(/School Management Type/i), {
      target: { value: 'state_govt_urban' },
    });

    const warningsRegion = within(
      workflowPanel.getByRole('region', { name: /Routing warnings and agency conflicts/i }),
    );
    expect(warningsRegion.getByText(/Overlapping agency responsibility in Delhi/i)).toBeTruthy();
    expect(warningsRegion.getByText(/Tie-breaker step:/i)).toBeTruthy();
  });

  it('shows out-of-scope notice for private unaided schools and validates future dates', () => {
    renderPage();
    const workflowPanel = within(document.getElementById('psig-panel-workflow'));
    fireEvent.change(workflowPanel.getByLabelText(/School Management Type/i), {
      target: { value: 'private_unaided' },
    });
    const warningsRegion = within(
      workflowPanel.getByRole('region', { name: /Routing warnings and agency conflicts/i }),
    );
    expect(warningsRegion.getByText(/public repair grant routing does not apply/i)).toBeTruthy();

    fireEvent.change(workflowPanel.getByLabelText(/Date Last Observed/i), {
      target: { value: '2027-02-01' },
    });
    expect(workflowPanel.getAllByText(/cannot be in the future/i).length).toBeGreaterThanOrEqual(1);
  });

  it('switches language to Hindi and handles keyboard tab navigation', () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /सरकारी स्कूल बुनियादी ढाँचा शिकायत एवं प्राधिकरण मैपिंग इंजन/i,
      }),
    ).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /शिकायत और प्राधिकरण मानचित्र/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(document.activeElement.id).toBe('psig-tab-sources');
  });

  it('filters official sources and shows EmptyState reset when no source matches', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources & Freshness/i }));

    const sourcesPanel = within(document.getElementById('psig-panel-sources'));
    expect(sourcesPanel.getByText(/India Code — RTE Act 2009 Statutory Snapshot/i)).toBeTruthy();

    fireEvent.change(sourcesPanel.getByLabelText(/Search official sources/i), {
      target: { value: 'zzz-no-match-term' },
    });
    expect(sourcesPanel.getByText(/No official sources match these filters/i)).toBeTruthy();

    fireEvent.click(sourcesPanel.getByRole('button', { name: /Reset Source Filters/i }));
    expect(sourcesPanel.getAllByText(/CPGRAMS/i).length).toBeGreaterThanOrEqual(1);
  });

  it('saves unverified community reports separately without altering official sources', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources & Freshness/i }));
    const sourcesPanel = within(document.getElementById('psig-panel-sources'));
    const initialTotal = sourcesPanel.getByText(/Total Sources/i).parentElement.textContent;

    fireEvent.click(screen.getByRole('tab', { name: /Unverified Community Reports/i }));
    const communityPanel = within(document.getElementById('psig-panel-community'));
    fireEvent.change(communityPanel.getByLabelText(/General Campus Area/i), {
      target: { value: 'South courtyard tap' },
    });
    fireEvent.change(communityPanel.getByLabelText(/Factual Observation Summary/i), {
      target: { value: 'Tap leaking and low pressure observed near south courtyard.' },
    });
    fireEvent.click(communityPanel.getByLabelText(/I understand this entry is an/i));
    fireEvent.click(communityPanel.getByRole('button', { name: /Save Unverified Local Note/i }));

    expect(communityPanel.getByText(/South courtyard tap/i)).toBeTruthy();

    // Official source counts remain unchanged
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources & Freshness/i }));
    expect(sourcesPanel.getByText(/Total Sources/i).parentElement.textContent).toBe(initialTotal);
  });

  it('supports simulated error recovery on sources tab', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources & Freshness/i }));
    fireEvent.click(screen.getByRole('button', { name: /Test Error State/i }));
    expect(screen.getByText(/Unable to refresh source catalog/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Recover Engine View/i }));
    expect(screen.getByText(/Official Sources, Provenance & Freshness Audit/i)).toBeTruthy();
  });

  it('updates redacted packet preview and keeps personal data out of exports', () => {
    renderPage();
    const workflowPanel = within(document.getElementById('psig-panel-workflow'));
    fireEvent.change(workflowPanel.getByLabelText(/Existing Docket/i), {
      target: { value: 'PGMS-2026-445566' },
    });
    fireEvent.change(workflowPanel.getByLabelText(/Factual Observation Summary/i), {
      target: { value: 'Wall plaster loose. Contact 9876543210.' },
    });

    const preview = workflowPanel.getByLabelText(/Redacted packet preview/i).textContent;
    expect(preview).not.toContain('9876543210');
    expect(preview).not.toContain('PGMS-2026-445566');
    expect(preview).toContain('5566');
  });

  it('persists only with opt-in consent and wipes local storage on purge', () => {
    renderPage();
    const workflowPanel = within(document.getElementById('psig-panel-workflow'));
    fireEvent.click(workflowPanel.getByLabelText(/Remember my draft/i));
    fireEvent.change(workflowPanel.getByLabelText(/General Area \/ Wing/i), {
      target: { value: 'North wing staircase' },
    });

    expect(window.localStorage.getItem('chs_public_school_infra_grievance_v1')).toContain(
      'North wing staircase',
    );

    fireEvent.click(screen.getByRole('tab', { name: /Privacy, Glossary & Notes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent & Wipe Local Data/i }));
    expect(window.localStorage.getItem('chs_public_school_infra_grievance_v1')).toBeNull();
  });
});
