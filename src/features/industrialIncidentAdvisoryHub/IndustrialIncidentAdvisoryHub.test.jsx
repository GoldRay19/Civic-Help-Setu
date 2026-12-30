// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import IndustrialIncidentAdvisoryHub from './IndustrialIncidentAdvisoryHub.jsx';
import LearnRoutes from '../../learn/LearnRoutes.jsx';

const REF_DATE = '2026-12-30';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('IndustrialIncidentAdvisoryHub UI workflows', () => {
  it('renders emergency numbers, safety boundary, withdrawn, conflicting, stale, and unavailable notices', () => {
    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Industrial Incident Public Advisory & Authority Contact Hub/i,
      })
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /112 — Emergency/i }).getAttribute('href')).toBe('tel:112');
    expect(screen.getByText(/No instructions for handling chemicals/i)).toBeTruthy();
    expect(screen.getByText(/WITHDRAWN ALERT/i)).toBeTruthy();
    expect(screen.getByText(/CONFLICTING OFFICIAL UPDATES/i)).toBeTruthy();
    expect(screen.getByText(/STALE RECORD —/i)).toBeTruthy();
    expect(screen.getByText(/SOURCE OR CONTACT UNAVAILABLE/i)).toBeTruthy();
    expect(screen.getByText(/Dated or stale records detected/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, Home, and End', () => {
    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} />);

    const firstTab = screen.getByRole('tab', { name: /Advisories & Notices/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const authoritiesTab = screen.getByRole('tab', { name: /Authorities & Contacts/i });
    expect(authoritiesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(authoritiesTab);

    fireEvent.keyDown(authoritiesTab, { key: 'End' });
    const privacyTab = screen.getByRole('tab', { name: /Privacy & Storage/i });
    expect(privacyTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(privacyTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(firstTab, { key: 'ArrowLeft' });
    expect(privacyTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches language and toggles low-bandwidth mode and plain-language summary', () => {
    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} />);

    fireEvent.change(screen.getByLabelText(/Display language/i), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', { level: 1, name: /औद्योगिक घटना सार्वजनिक परामर्श/i })
    ).toBeTruthy();

    const compactBtn = screen.getByRole('button', { name: /कम-बैंडविड्थ टेक्स्ट मोड/i });
    fireEvent.click(compactBtn);
    expect(compactBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('renders empty state when filters match zero notices and recovers on reset', () => {
    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} />);

    fireEvent.click(screen.getByLabelText(/Include illustrative lifecycle examples/i));
    expect(screen.getByText(/No advisories match your current filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/WITHDRAWN ALERT/i)).toBeTruthy();
  });

  it('shows unavailable district contact and unconfirmed state SDMA honestly', () => {
    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} initialTab="authorities" />);

    expect(screen.getByText(/Live district contact unavailable in this catalog/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Select State \/ UT/i), { target: { value: 'MP' } });
    expect(screen.getByText(/Official link unavailable or withheld/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open Integrated Government Online Directory/i })).toBeTruthy();
  });

  it('validates correction draft inputs and redacts personal details locally', () => {
    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} initialTab="sources" />);

    fireEvent.change(screen.getByLabelText(/Official HTTPS replacement URL/i), {
      target: { value: 'https://evil.example/fake' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: { value: 'Updated portal notice wording check.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByText(/Rejected URL:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Official HTTPS replacement URL/i), {
      target: { value: 'https://cpcb.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: { value: 'Board page moved; old phone 9876543210 removed.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByText(/Local redacted draft generated/i)).toBeTruthy();
    const draftPre = document.querySelector('.iiah-draft-output pre');
    expect(draftPre).toBeTruthy();
    expect(draftPre.textContent).not.toContain('9876543210');
    expect(draftPre.textContent).toContain('[REDACTED_PHONE]');
    expect(draftPre.textContent).toContain('"isPublicView": false');
  });

  it('supports explicit loading, error boundary, and privacy storage opt-in/clear', () => {
    const { unmount } = render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} forceState="loading" />);
    expect(screen.getByRole('status').textContent).toContain('Loading advisory hub');
    unmount();

    const errorSpy = console.error;
    console.error = () => {};
    try {
      const { unmount: unmountErr } = render(
        <IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} forceState="error" />
      );
      expect(screen.getByRole('alert').textContent).toContain('Unable to display industrial incident advisory hub');
      unmountErr();
    } finally {
      console.error = errorSpy;
    }

    render(<IndustrialIncidentAdvisoryHub referenceDate={REF_DATE} initialTab="privacy" />);
    const optIn = screen.getByLabelText(/Allow saving non-sensitive display preferences/i);
    fireEvent.click(optIn);
    expect(window.localStorage.getItem('chs_industrial_incident_hub_8033_v1')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data now/i }));
    expect(window.localStorage.getItem('chs_industrial_incident_hub_8033_v1')).toBeNull();
  });

  it('mounts cleanly through LearnRoutes at /learn/industrial-incident-advisory-hub', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/industrial-incident-advisory-hub']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /Industrial Incident Public Advisory & Authority Contact Hub/i,
    });
    expect(heading).toBeTruthy();
  });
});
