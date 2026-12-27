import { describe, it, expect } from 'vitest';
import {
  buildCertificatePdfBytes,
  escapePdfText
} from './contributorCertificatePdf.js';
import {
  ContributorCertificateRegistry,
  DISPLAY_PREFERENCES
} from './contributorCertificateService.js';

function decodePdfText(bytes) {
  return new TextDecoder('latin1').decode(bytes);
}

describe('contributorCertificatePdf', () => {
  it('escapes PDF literal characters and strips unsupported control chars', () => {
    expect(escapePdfText('Asha (Dev) \\ Test')).toBe('Asha \\(Dev\\) \\\\ Test');
    expect(escapePdfText('“Smart Quotes” — ok')).toBe('"Smart Quotes" - ok');
  });

  it('produces a valid PDF 1.4 binary containing approved certificate fields', () => {
    const registry = new ContributorCertificateRegistry();
    const cert = registry.issueCertificate(
      {
        githubUsername: 'pdf-tester',
        mergedFeaturePRs: 4,
        email: 'private@example.com'
      },
      {
        displayPreference: DISPLAY_PREFERENCES.CUSTOM_NAME,
        preferredDisplayName: 'Priya (Builder)',
        consentToPublishName: true,
        issueDate: '2026-12-20',
        randomHexGenerator: () => 'A1B2C3D4'
      }
    );

    const bytes = buildCertificatePdfBytes(
      cert,
      `https://civic-help-setu.org/verify-certificate/${cert.certificateId}`
    );
    const pdf = decodePdfText(bytes);

    expect(pdf.startsWith('%PDF-1.4\n')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf).toContain('CIVIC HELP SETU');
    expect(pdf).toContain('Priya \\(Builder\\)');
    expect(pdf).toContain('ACTIVE CONTRIBUTOR');
    expect(pdf).toContain('CHS-CERT-2026-A1B2C3D4');
    expect(pdf).toContain('2026-12-20');
    expect(pdf).toContain('not a government-accredited qualification');
    expect(pdf).not.toContain('private@example.com');
  });

  it('marks revoked certificates clearly inside the PDF stream', () => {
    const registry = new ContributorCertificateRegistry();
    const cert = registry.issueCertificate(
      { githubUsername: 'revoked-pdf-user', mergedFeaturePRs: 2 },
      { issueDate: '2026-12-10', randomHexGenerator: () => 'DEAD5678' }
    );
    const revoked = registry.revokeCertificate(cert.certificateId, {
      reason: 'Reverted PR'
    });

    const pdf = decodePdfText(buildCertificatePdfBytes(revoked));
    expect(pdf).toContain('REVOKED - NO LONGER VALID');
  });
});
