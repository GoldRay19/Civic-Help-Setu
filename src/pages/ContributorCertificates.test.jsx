import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ContributorCertificateCard from '../components/certificates/ContributorCertificateCard.jsx';
import CertificateVerificationPage from './CertificateVerificationPage.jsx';
import ContributorCertificatesPage from './ContributorCertificatesPage.jsx';
import {
  createSampleCertificateRegistry,
  DEMO_CERTIFICATE_IDS
} from '../data/contributorCertificatesData.js';
import {
  CERTIFICATE_STATUS,
  DISPLAY_PREFERENCES,
  createCertificatePreview
} from '../services/contributorCertificateService.js';

describe('Contributor Certificate UI and Verification Pages (#6556)', () => {
  it('renders ContributorCertificateCard with QR code, GitHub link, and non-accreditation notice', () => {
    const { preview } = createCertificatePreview(
      { githubUsername: 'ui-test-user', mergedFeaturePRs: 3 },
      { issueDate: '2026-12-27' }
    );

    const html = renderToStaticMarkup(<ContributorCertificateCard certificate={preview} />);

    expect(html).toContain('Preview Draft — Not Yet Published');
    expect(html).toContain('Active Contributor');
    expect(html).toContain('@ui-test-user');
    expect(html).toContain('role="img"');
    expect(html).toContain('QR code linking to verification page');
    expect(html).toContain('not a government-accredited qualification');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('renders opt-in display name cleanly alongside GitHub identity when consented', () => {
    const { preview } = createCertificatePreview(
      { githubUsername: 'optin-dev', mergedFeaturePRs: 6 },
      {
        issueDate: '2026-12-27',
        displayPreference: DISPLAY_PREFERENCES.CUSTOM_NAME,
        preferredDisplayName: 'Priya Dev',
        consentToPublishName: true
      }
    );

    const html = renderToStaticMarkup(
      <ContributorCertificateCard certificate={{ ...preview, status: CERTIFICATE_STATUS.VALID }} />
    );

    expect(html).toContain('Priya Dev');
    expect(html).toContain('@optin-dev');
    expect(html).toContain('Core Contributor');
    expect(html).not.toContain('Preview Draft');
  });

  it('verifies a VALID certificate and displays only approved public info', () => {
    const registry = createSampleCertificateRegistry();
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/verify-certificate/${DEMO_CERTIFICATE_IDS.VALID_OUTSTANDING}`]}>
        <Routes>
          <Route
            path="/verify-certificate/:certificateId"
            element={<CertificateVerificationPage registryOverride={registry} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(html).toContain('Certificate Verified (Valid)');
    expect(html).toContain('Outstanding Contributor');
    expect(html).toContain('Download PDF');
    expect(html).toContain('Print Certificate');
    expect(html).toContain('Public Audit History');
  });

  it('verifies a REVOKED certificate and shows recorded reason', () => {
    const registry = createSampleCertificateRegistry();
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/verify-certificate/${DEMO_CERTIFICATE_IDS.REVOKED}`]}>
        <Routes>
          <Route
            path="/verify-certificate/:certificateId"
            element={<CertificateVerificationPage registryOverride={registry} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(html).toContain('Certificate Revoked (Invalid)');
    expect(html).toContain('reverted after review');
    expect(html).toContain('Revoked — No Longer Valid');
  });

  it('verifies a SUPERSEDED certificate and renders link button to replacement ID', () => {
    const registry = createSampleCertificateRegistry();
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/verify-certificate/${DEMO_CERTIFICATE_IDS.SUPERSEDED_ORIGINAL}`]}>
        <Routes>
          <Route
            path="/verify-certificate/:certificateId"
            element={<CertificateVerificationPage registryOverride={registry} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(html).toContain('Certificate Superseded (Corrected)');
    expect(html).toContain(DEMO_CERTIFICATE_IDS.VALID_ACTIVE_REPLACEMENT);
  });

  it('shows Unknown status for non-existent certificate IDs', () => {
    const registry = createSampleCertificateRegistry();
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/verify-certificate/${DEMO_CERTIFICATE_IDS.UNKNOWN}`]}>
        <Routes>
          <Route
            path="/verify-certificate/:certificateId"
            element={<CertificateVerificationPage registryOverride={registry} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(html).toContain('Certificate Not Found');
  });

  it('renders ContributorCertificatesPage with accessible tabs, privacy defaults, and preview', () => {
    const registry = createSampleCertificateRegistry();
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/contributor-certificates']}>
        <Routes>
          <Route
            path="/contributor-certificates"
            element={<ContributorCertificatesPage registryOverride={registry} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(html).toContain('Rank-Based Contributor Certificates');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Preview &amp; Download');
    expect(html).toContain('Rank Thresholds &amp; Rules');
    expect(html).toContain('Verify Certificate');
    expect(html).toContain('Disputes &amp; Manual Review');
    expect(html).toContain('@sample-outstanding-dev');
    expect(html).toContain('GitHub Username Only (Default &amp; Recommended)');
    expect(html).toContain('Download Print-Ready PDF');
    expect(html).toContain('not a government-accredited qualification');
  });
});
