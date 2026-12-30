// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WaterQualityIncidentExplainer from './WaterQualityIncidentExplainer.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('WaterQualityIncidentExplainer UI, accessibility, and states', () => {
  it('renders scope disclaimer, keyboard-accessible tabs, and zero persistence side effects', async () => {
    const localSet = vi.spyOn(Storage.prototype, 'setItem');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() => {
      throw new Error('Unexpected network call');
    });

    const user = userEvent.setup();
    render(<WaterQualityIncidentExplainer todayOverride="2026-12-29" />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not a government service, legal determination/i)).toBeTruthy();
    expect(screen.getByText(/112/)).toBeTruthy();

    const tab1 = screen.getByRole('tab', { name: /1\. Route & Jurisdiction/i });
    const tab2 = screen.getByRole('tab', { name: /2\. Lab Result Explainer/i });
    tab1.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(tab2);
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /4\. Sources & Report Error/i }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(tab1.getAttribute('aria-selected')).toBe('true');

    expect(localSet).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('scopes municipal links strictly and withholds links on simulated conflicting/unavailable data', async () => {
    const user = userEvent.setup();
    render(<WaterQualityIncidentExplainer todayOverride="2026-12-29" />);

    const routePanel = screen.getByRole('tabpanel', { name: /1\. Route & Jurisdiction/i });
    expect(
      within(routePanel).getByText(/Delhi Jal Board · Daily Drinking Water Quality/i),
    ).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'maharashtra');
    await user.selectOptions(
      screen.getByLabelText(/Local body \/ service limit/i),
      'maharashtra_other',
    );
    expect(within(routePanel).queryByRole('link', { name: /mcgm\.gov\.in/i })).toBeNull();
    expect(within(routePanel).getByText(/Routing: unavailable/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'delhi');
    await user.selectOptions(
      screen.getByLabelText(/Transparent data-gap handling demo/i),
      'conflicting',
    );
    expect(within(routePanel).getByText(/Routing: conflicting/i)).toBeTruthy();
    expect(
      within(routePanel).getAllByText(/Actionable link withheld \(conflicting\)/i).length,
    ).toBeGreaterThan(0);
  });

  it('supports lab result empty state, validation, unit mismatch, and exceedance explanation', async () => {
    const user = userEvent.setup();
    render(<WaterQualityIncidentExplainer todayOverride="2026-12-29" />);

    await user.click(screen.getByRole('tab', { name: /2\. Lab Result Explainer/i }));
    const labPanel = screen.getByRole('tabpanel', { name: /2\. Lab Result Explainer/i });
    expect(within(labPanel).getByText(/No laboratory readings added yet/i)).toBeTruthy();

    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));
    expect(within(labPanel).getByText(/Enter a reported value/i)).toBeTruthy();

    await user.selectOptions(within(labPanel).getByLabelText(/^Parameter$/i), 'arsenic');
    await user.selectOptions(within(labPanel).getByLabelText(/Unit on report/i), 'µg/L');
    await user.type(within(labPanel).getByLabelText(/Reported reading/i), '10');
    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));
    expect(within(labPanel).getByText(/Unit mismatch \(got µg\/L\)/i)).toBeTruthy();

    await user.selectOptions(within(labPanel).getByLabelText(/^Parameter$/i), 'e_coli');
    await user.type(within(labPanel).getByLabelText(/Reported reading/i), 'Present');
    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));
    expect(within(labPanel).getByText(/Exceeds limit — detectable bacteria/i)).toBeTruthy();

    await user.click(within(labPanel).getByRole('button', { name: /Remove E\. coli reading/i }));
    expect(within(labPanel).queryByText(/Exceeds limit — detectable bacteria/i)).toBeNull();
  });

  it('validates incident packet, flags PII, isolates public preview, and handles clipboard error', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render(<WaterQualityIncidentExplainer todayOverride="2026-12-29" />);

    await user.click(screen.getByRole('tab', { name: /3\. Evidence & Privacy Packet/i }));
    await user.click(screen.getByRole('button', { name: /Generate session packet/i }));
    expect(screen.getByText(/Enter a general area, ward, or village name/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/General area \/ ward \/ village/i), 'Ward 12');
    await user.type(
      screen.getByLabelText(/Non-sensitive factual summary/i),
      'Contact 9876543210 Aadhaar 1234 5678 9012',
    );
    expect(screen.getByText(/Sensitive information detected/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Generate session packet/i }));
    const publicCard = screen.getByLabelText(/Public-view safeguard preview/i);
    expect(publicCard.textContent).not.toContain('9876543210');
    expect(publicCard.textContent).not.toContain('1234 5678 9012');
    expect(publicCard.textContent).not.toContain('Ward 12');

    await user.click(screen.getByRole('button', { name: /Copy packet/i }));
    await waitFor(() => {
      expect(screen.getByText(/Clipboard unavailable\. Select and copy/i)).toBeTruthy();
    });
  });

  it('handles loading, empty source filter, correction redaction, offline, and error states', async () => {
    const user = userEvent.setup();
    render(
      <WaterQualityIncidentExplainer
        todayOverride="2026-12-29"
        initialError="Simulated workspace load failure"
      />,
    );

    expect(screen.getByText(/Simulated workspace load failure/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Dismiss and retry/i }));
    expect(screen.queryByText(/Simulated workspace load failure/i)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Refresh source freshness/i }));
    expect(screen.getByText(/Checking local source registry and freshness dates/i)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByText(/Source freshness check complete/i)).toBeTruthy();
    });

    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/You appear to be offline/i)).toBeNull();

    await user.click(screen.getByRole('tab', { name: /4\. Sources & Report Error/i }));
    const sourcesPanel = screen.getByRole('tabpanel', { name: /4\. Sources & Report Error/i });
    await user.type(within(sourcesPanel).getByLabelText(/Search sources/i), 'zzzz-no-such-source');
    expect(within(sourcesPanel).getByText(/No sources match your current filters/i)).toBeTruthy();
    await user.click(within(sourcesPanel).getByRole('button', { name: /Clear source filters/i }));
    expect(
      within(sourcesPanel).getByRole('article', { name: /Ministry of Jal Shakti \(Department of Water Resources\)/i }),
    ).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Issue category/i), 'Broken link');
    await user.type(
      screen.getByLabelText(/Description of the issue/i),
      'Link failed, email me at test@example.com',
    );
    await user.click(screen.getByRole('button', { name: /Build correction draft/i }));
    expect(screen.getByText(/Sensitive patterns were automatically redacted/i)).toBeTruthy();
    const draft = screen.getByLabelText(/Generated source correction draft/i);
    expect(draft.textContent).not.toContain('test@example.com');
    expect(draft.textContent).toContain('[REDACTED]');
    expect(within(sourcesPanel).getByText(/Showing \d+ of \d+ official sources\./i)).toBeTruthy();
  });

  it('flags stale packets, resets all session state, links field errors via aria-describedby, and honors catalog conflicts', async () => {
    const user = userEvent.setup();
    const { SOURCE_CATALOG } = await import('./catalog.js');
    const conflictedCatalog = SOURCE_CATALOG.map((src) =>
      src.id === 'djb-water-quality' ? { ...src, status: 'conflicting' } : src,
    );
    render(
      <WaterQualityIncidentExplainer
        catalog={conflictedCatalog}
        todayOverride="2026-12-29"
      />,
    );

    const routePanel = screen.getByRole('tabpanel', { name: /1\. Route & Jurisdiction/i });
    expect(within(routePanel).getByText(/Routing: conflicting/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /2\. Lab Result Explainer/i }));
    const labPanel = screen.getByRole('tabpanel', { name: /2\. Lab Result Explainer/i });
    await user.type(within(labPanel).getByLabelText(/Reported reading/i), '2.5');
    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));
    expect(within(labPanel).getByText(/Between acceptable & permissible limit/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /3\. Evidence & Privacy Packet/i }));
    const areaInput = screen.getByLabelText(/General area \/ ward \/ village/i);
    const refInput = screen.getByLabelText(/Complaint \/ lab reference ID/i);
    await user.type(areaInput, 'Ward 12');
    await user.type(refInput, 'X'.repeat(65));
    await user.click(screen.getByRole('button', { name: /Generate session packet/i }));
    const refErrId = refInput.getAttribute('aria-describedby');
    expect(refErrId).toBeTruthy();
    expect(document.getElementById(refErrId)?.textContent).toMatch(/under 60 characters/i);

    await user.clear(refInput);
    expect(refInput.getAttribute('aria-invalid')).toBe('false');
    await user.click(screen.getByRole('button', { name: /Generate session packet/i }));
    await user.type(screen.getByLabelText(/Non-sensitive factual summary/i), 'Cloudy water');
    expect(screen.getByText(/Inputs changed since this packet was generated/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset all/i }));
    expect(areaInput.value).toBe('');
    await user.click(screen.getByRole('tab', { name: /2\. Lab Result Explainer/i }));
    expect(screen.getByText(/No laboratory readings added yet/i)).toBeTruthy();
  });

  it('keeps lab row keys unique after deletions, warns on PII in lab input, avoids cross-field PII false positives, and links correction-category errors', async () => {
    const user = userEvent.setup();
    render(<WaterQualityIncidentExplainer todayOverride="2026-12-29" />);

    await user.click(screen.getByRole('tab', { name: /2\. Lab Result Explainer/i }));
    const labPanel = screen.getByRole('tabpanel', { name: /2\. Lab Result Explainer/i });
    const valueInput = within(labPanel).getByLabelText(/Reported reading/i);

    await user.type(valueInput, '9876543210');
    expect(within(labPanel).getByText(/Possible sensitive data detected/i)).toBeTruthy();
    await user.clear(valueInput);

    // Add turbidity (#1), add E. coli (#2), delete turbidity, then add E. coli (#3) -> both E. coli rows must stay independently removable
    await user.type(valueInput, '2.1');
    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));
    await user.selectOptions(within(labPanel).getByLabelText(/^Parameter$/i), 'e_coli');
    await user.type(valueInput, 'Present');
    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));
    await user.click(within(labPanel).getByRole('button', { name: /Remove Turbidity reading/i }));
    await user.type(valueInput, 'Absent');
    await user.click(within(labPanel).getByRole('button', { name: /Explain & add reading/i }));

    const removeButtons = within(labPanel).getAllByRole('button', { name: /Remove E\. coli reading/i });
    expect(removeButtons).toHaveLength(2);
    await user.click(removeButtons[0]);
    expect(within(labPanel).getAllByRole('button', { name: /Remove E\. coli reading/i })).toHaveLength(1);

    // Cross-field boundary must not trigger a false-positive street-address match
    await user.click(screen.getByRole('tab', { name: /3\. Evidence & Privacy Packet/i }));
    await user.type(screen.getByLabelText(/General area \/ ward \/ village/i), 'Water House');
    await user.type(screen.getByLabelText(/Complaint \/ lab reference ID/i), '42');
    expect(screen.queryByText(/Sensitive information detected/i)).toBeNull();

    // Missing correction issue category links error via aria-invalid and aria-describedby
    await user.click(screen.getByRole('tab', { name: /4\. Sources & Report Error/i }));
    const corrType = screen.getByLabelText(/Issue category/i);
    await user.click(screen.getByRole('button', { name: /Build correction draft/i }));
    expect(corrType.getAttribute('aria-invalid')).toBe('true');
    const corrErrId = corrType.getAttribute('aria-describedby');
    expect(corrErrId).toBeTruthy();
    expect(document.getElementById(corrErrId)?.textContent).toMatch(/Select an issue category/i);
  });
});
