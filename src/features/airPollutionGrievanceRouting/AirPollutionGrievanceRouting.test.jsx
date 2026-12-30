// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import AirPollutionGrievanceRouting from './AirPollutionGrievanceRouting.jsx';
import { GrievanceRoutingErrorBoundary } from './Workspace.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AirPollutionGrievanceRouting UI', () => {
  it('shows validation errors with focusable jump links when submitting empty required fields', () => {
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-28" />);
    fireEvent.click(screen.getByRole('button', { name: 'Find official authorities' }));
    const summary = screen.getByRole('alert');
    expect(within(summary).getByRole('heading', { name: 'Please complete required selections' })).toBeTruthy();
    const errorLink = within(summary).getByRole('link', {
      name: 'Select whether anyone is in immediate danger.',
    });
    expect(errorLink.getAttribute('href')).toBe('#apgr-field-urgency');
    expect(document.getElementById('apgr-field-urgency')).toBeTruthy();
  });

  it('switches immediately to emergency 112 guidance across tabs without asking for incident text', () => {
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-28" />);
    fireEvent.click(screen.getByLabelText(/Immediate health or safety danger right now/i));
    expect(screen.getByRole('heading', { name: /Immediate Safety First/i })).toBeTruthy();
    expect(screen.queryByPlaceholderText(/Ward 14/i)).toBeNull();
    const emergencyLinks = screen.getAllByRole('link', { name: '112' });
    expect(emergencyLinks.some((a) => a.getAttribute('href') === 'tel:112')).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: '2. Evidence & Packet' }));
    const evidencePanel = screen.getByRole('tabpanel', { name: /2\. Evidence & Packet/i });
    expect(within(evidencePanel).getByRole('alert').textContent).toContain(
      'Emergency safety check active'
    );
    expect(within(evidencePanel).getByText(/Emergency safety check active:/i)).toBeTruthy();
    expect(within(evidencePanel).getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
  });

  it('renders multi-authority comparison table and jurisdiction-specific authority cards with metadata', () => {
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-28" />);
    const matrixTable = screen.getByRole('table', {
      name: 'Multi-authority air pollution grievance routing tiers',
    });
    expect(within(matrixTable).getByText('Local / Field')).toBeTruthy();
    expect(within(matrixTable).getByText('District')).toBeTruthy();
    expect(within(matrixTable).getByText('State')).toBeTruthy();
    expect(within(matrixTable).getByText('National')).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/No immediate danger/i));
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), {
      target: { value: 'maharashtra' },
    });
    fireEvent.change(screen.getByLabelText(/Local body \/ area type/i), {
      target: { value: 'mumbai_bmc' },
    });
    fireEvent.change(screen.getByLabelText(/Air pollution issue category/i), {
      target: { value: 'construction_dust' },
    });
    fireEvent.change(screen.getByLabelText(/Current grievance stage/i), {
      target: { value: 'preparing' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Find official authorities' }));

    const resultRegion = screen.getByRole('region', { name: 'Routing guidance result' });
    expect(within(resultRegion).getByRole('heading', { name: /Verified Routing Pathway — Maharashtra/i })).toBeTruthy();
    expect(within(resultRegion).getByRole('heading', { name: /BMC Citizen Complaints Portal/i })).toBeTruthy();
    expect(within(resultRegion).getByRole('heading', { name: /Maharashtra Pollution Control Board/i })).toBeTruthy();
    expect(within(resultRegion).getByRole('link', { name: /Open BMC Citizen Complaints Portal/i }).getAttribute('href')).toBe(
      'https://portal.mcgm.gov.in/complaints'
    );
    expect(within(resultRegion).queryByText(/Commission for Air Quality Management/i)).toBeNull();
  });

  it('warns on sensitive input, redacts on request, and isolates public-view preview', () => {
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-28" />);

    fireEvent.click(screen.getByLabelText(/No immediate danger/i));
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), {
      target: { value: 'delhi' },
    });
    fireEvent.change(screen.getByLabelText(/Air pollution issue category/i), {
      target: { value: 'industrial_emission' },
    });
    fireEvent.change(screen.getByLabelText(/Current grievance stage/i), {
      target: { value: 'submitted_pending' },
    });
    fireEvent.change(screen.getByLabelText(/Official portal reference ID/i), {
      target: { value: 'PRIV-REF-777' },
    });
    fireEvent.change(screen.getByLabelText(/Brief non-sensitive factual observations/i), {
      target: { value: 'Email me at user@example.com or call 9876543210' },
    });

    expect(screen.getByText(/Sensitive data detected:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Find official authorities' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue to Evidence & Packet' }));

    const evidencePanel = screen.getByRole('tabpanel', { name: /2\. Evidence & Packet/i });
    const privatePacketPre = evidencePanel.querySelector('pre.apgr-pre');
    const publicPreviewDl = evidencePanel.querySelector('dl.apgr-public-dl');
    expect(privatePacketPre.textContent).not.toContain('user@example.com');
    expect(privatePacketPre.textContent).not.toContain('9876543210');
    expect(privatePacketPre.textContent).toContain('[REDACTED_EMAIL]');
    expect(privatePacketPre.textContent).toContain('[REDACTED_PHONE]');
    expect(publicPreviewDl.textContent).not.toContain('user@example.com');
    expect(publicPreviewDl.textContent).not.toContain('9876543210');
    expect(publicPreviewDl.textContent).not.toContain('PRIV-REF-777');
    expect(publicPreviewDl.textContent).toContain('public-safe-aggregate-preview');
    expect(publicPreviewDl.textContent).toContain('NCR overlay applied');
    expect(publicPreviewDl.textContent).toContain('Official sources linked');

    fireEvent.click(screen.getByRole('tab', { name: '1. Guided Routing' }));
    fireEvent.click(screen.getByRole('button', { name: 'Redact sensitive text now' }));
    expect(screen.getByLabelText(/Brief non-sensitive factual observations/i).value).toContain(
      '[REDACTED_EMAIL]'
    );
  });

  it('supports keyboard tab switching, source filtering empty state, and correction draft builder', async () => {
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-28" />);
    const routeTab = screen.getByRole('tab', { name: '1. Guided Routing' });
    routeTab.focus();

    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: '2. Evidence & Packet' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: '2. Evidence & Packet' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: '3. Sources & Report Issue' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Showing \d+ of \d+ official sources/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Build correction draft' }));
    expect(
      screen.getByText(/Select an official source entry or describe the discrepancy/i)
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search sources'), { target: { value: 'no-such-authority-xyz' } });
    expect(screen.getByText(/Showing 0 of \d+ official sources/i)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'No matching official sources' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear source filters' }));
    expect(screen.queryByRole('heading', { name: 'No matching official sources' })).toBeNull();

    const matrixSection = screen.getByRole('region', { name: 'Multi-authority tier matrix' });
    expect(within(matrixSection).getByRole('table')).toBeTruthy();
    expect(within(matrixSection).getByText(/Regional \(if applicable\)/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'Report issue' })[0]);
    expect(screen.getByLabelText('Source entry').value).toBeTruthy();

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const copyBtn = screen.getByRole('button', {
      name: /Copy official citation for Central Pollution Control Board \(CPCB\)/i,
    });
    fireEvent.click(copyBtn);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toContain('https://cpcb.gov.in/');
    expect(writeText.mock.calls[0][0]).toContain('Last verified:');
    expect(await screen.findByText(/Copied official citation for Central Pollution Control Board/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Discrepancy notes/i), {
      target: { value: 'Moved link, reply to bad@example.com' },
    });
    expect(screen.getByText(/Sensitive data detected in correction notes:/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Build correction draft' }));
    expect(screen.getByText(/Draft generated with sensitive text redacted/i)).toBeTruthy();
    const sourcesPanel = screen.getByRole('tabpanel', { name: /3\. Sources & Report Issue/i });
    const draftPre = sourcesPanel.querySelector('pre.apgr-pre');
    expect(draftPre.textContent).toContain('SOURCE CORRECTION REPORT');
    expect(draftPre.textContent).toContain('[REDACTED_EMAIL]');
    expect(draftPre.textContent).not.toContain('bad@example.com');

    fireEvent.click(screen.getByRole('button', { name: 'Redact correction notes' }));
    expect(screen.getByLabelText(/Discrepancy notes/i).value).toContain('[REDACTED_EMAIL]');
  });

  it('shows district tier sources, stale/conflicting warnings, unavailable fallback, and offline link warning', () => {
    render(
      <AirPollutionGrievanceRouting
        initialTab="sources"
        initialOffline={true}
        referenceDate="2027-08-01"
        conflictingIds={['mpcb-main']}
      />
    );
    expect(screen.getByText(/Offline mode detected:/i)).toBeTruthy();
    expect(
      screen.getAllByText(/past the 180-day review window/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(/You appear to be offline\. Reconnect before opening/i).length
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Link withheld:/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Authority tier'), {
      target: { value: 'district' },
    });
    expect(
      screen.getByRole('heading', { name: /District Collector \/ SDM \/ Transport & Block Office/i })
    ).toBeTruthy();

    cleanup();
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-29" />);
    fireEvent.click(screen.getByLabelText(/No immediate danger/i));
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), {
      target: { value: 'other_unknown' },
    });
    fireEvent.change(screen.getByLabelText(/Air pollution issue category/i), {
      target: { value: 'industrial_emission' },
    });
    fireEvent.change(screen.getByLabelText(/Current grievance stage/i), {
      target: { value: 'preparing' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Find official authorities' }));
    expect(
      screen.getByRole('heading', { name: /State-Specific Portal Unavailable/i })
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Maharashtra Pollution Control Board/i })).toBeNull();
  });

  it('strips query parameters and fragments from rendered official portal links', () => {
    render(
      <AirPollutionGrievanceRouting
        initialTab="sources"
        referenceDate="2026-12-29"
        sources={[
          {
            id: 'cpcb-query-test',
            title: 'CPCB Query Strip Test',
            authority: 'Central Pollution Control Board',
            tier: 'central',
            geography: 'All India',
            url: 'https://cpcb.gov.in/air-quality-standard/?token=secret#frag',
            publishedDate: null,
            lastVerifiedDate: '2026-12-28',
            ruleVersion: 'v1',
            status: 'active',
            notes: 'Query/hash should be stripped from rendered links.',
          },
        ]}
      />
    );
    const link = screen.getByRole('link', { name: /Open CPCB Query Strip Test/i });
    expect(link.getAttribute('href')).toBe('https://cpcb.gov.in/air-quality-standard/');
    expect(screen.queryByText(/token=secret/)).toBeNull();
  });

  it('keeps the Evidence & Packet preview synchronized after editing state or urgency', () => {
    render(<AirPollutionGrievanceRouting referenceDate="2026-12-29" />);
    fireEvent.click(screen.getByLabelText(/No immediate danger/i));
    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), {
      target: { value: 'delhi' },
    });
    fireEvent.change(screen.getByLabelText(/Air pollution issue category/i), {
      target: { value: 'industrial_emission' },
    });
    fireEvent.change(screen.getByLabelText(/Current grievance stage/i), {
      target: { value: 'preparing' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Find official authorities' }));

    fireEvent.change(screen.getByLabelText(/State or Union Territory/i), {
      target: { value: 'rajasthan' },
    });
    fireEvent.click(screen.getByRole('tab', { name: '2. Evidence & Packet' }));

    const evidencePanel = screen.getByRole('tabpanel', { name: /2\. Evidence & Packet/i });
    const privatePacketPre = evidencePanel.querySelector('pre.apgr-pre');
    expect(privatePacketPre.textContent).toContain('State / UT: Rajasthan');
    expect(privatePacketPre.textContent).not.toContain('State / UT: Delhi (NCT)');
    expect(privatePacketPre.textContent).toContain('https://rpcb.rajasthan.gov.in/');
  });

  it('handles loading, empty, error with retry, and offline events', () => {
    render(<AirPollutionGrievanceRouting initialViewState="loading" referenceDate="2026-12-28" />);
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');

    cleanup();
    render(<AirPollutionGrievanceRouting initialViewState="empty" referenceDate="2026-12-28" />);
    expect(screen.getByRole('heading', { name: 'No jurisdiction sources loaded' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load default catalog' }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    cleanup();
    render(<AirPollutionGrievanceRouting initialViewState="error" referenceDate="2026-12-28" />);
    expect(screen.getByRole('alert').textContent).toContain('Unable to load routing guidance');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode detected:/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/Offline mode detected:/i)).toBeNull();
  });

  it('loads via LearnRoutes and catches crashes in GrievanceRoutingErrorBoundary', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/air-pollution-grievance-routing']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );
    expect(
      await screen.findByRole('heading', {
        name: 'Air Pollution Grievance Evidence and Multi-Authority Routing System',
      })
    ).toBeTruthy();

    cleanup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    function Broken() {
      throw new Error('boom');
    }
    render(
      <GrievanceRoutingErrorBoundary>
        <Broken />
      </GrievanceRoutingErrorBoundary>
    );
    expect(screen.getByRole('alert').textContent).toContain('could not be loaded');
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
  });
});