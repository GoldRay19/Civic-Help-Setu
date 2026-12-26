import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/cremation-burial-fee-audit.js';
import CremationBurialFeeAudit from './CremationBurialFeeAudit.jsx';
import { createAuditCase } from './auditEngine.js';
import { CHARGE_CATEGORIES } from './catalog.js';

describe('CremationBurialFeeAudit SSR & route contract (#5494)', () => {
  it('exposes a valid auto-discovered learn route entry', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('cremation-burial-fee-audit');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(routes[0].summary).toContain('synthetic and unverified');
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders safely on the server with source provenance, validity dates, and default redaction notice', () => {
    const seeded = createAuditCase({
      caseId: 'CBFA-SSR-01',
      authorityId: 'mcd_delhi',
      facilityId: 'mcd_nigambodh_cng',
      serviceDate: '2026-07-01',
      receiptPresent: true,
      receiptReference: 'MCD/2026/001',
      disputedChargeCategory: 'disputed_optional_service',
      applicantName: 'Kiran Patel',
      deceasedName: 'Mohan Patel',
      lineItems: [
        {
          label: 'CNG furnace cremation',
          billedAmount: 600,
          chargeCategory: CHARGE_CATEGORIES.STATUTORY_FEE,
          scheduleItemCode: 'STAT_CNG_CHAMBER',
        },
        {
          label: 'Unrequested urn kit',
          billedAmount: 200,
          chargeCategory: CHARGE_CATEGORIES.OPTIONAL_SERVICE,
          scheduleItemCode: 'OPT_URN_KIT',
          consentGiven: false,
          billedAsMandatory: true,
        },
      ],
    });

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CremationBurialFeeAudit
          referenceDate="2026-07-01"
          initialCases={[seeded.auditCase]}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Cremation and Burial Fee Receipt Audit');
    expect(html).toContain('Example Source Fields — Not Verified');
    expect(html).toContain('Demonstration catalog — fee and contact details are unverified.');
    expect(html).toContain('MCD/PH/CR/2025/042');
    expect(html).toContain('Print offline summary');
    expect(html).toContain('[REDACTED-NAME]');
    expect(html).not.toContain('Kiran Patel');
    expect(html).not.toContain('Mohan Patel');
  });
});
