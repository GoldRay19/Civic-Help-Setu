import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import routes from '../../learn/routes/public-hospital-medical-record-guide.js';
import MedicalRecordCopyGuide from './MedicalRecordCopyGuide.jsx';
import { buildDefaultChecklist, createRecordRequestCase } from './guideEngine.js';

describe('MedicalRecordCopyGuide SSR & route contract (#5493)', () => {
  it('exposes a valid auto-discovered learn route entry', () => {
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('public-hospital-medical-record-guide');
    expect(routes[0].path.startsWith('/')).toBe(false);
    expect(routes[0].title).toBeTruthy();
    expect(typeof routes[0].load).toBe('function');
  });

  it('renders emergency disclaimer, privacy notice, policy distinction, 4 core categories, and default redaction without file/credential inputs', () => {
    const seeded = createRecordRequestCase({
      caseId: 'MRG-SSR-01',
      facilityId: 'central_tertiary_aiims',
      scenarioId: 'authorized_representative',
      requestDate: '2026-08-01',
      acknowledgementNumber: 'MRD/2026/771',
      facilityResponse: 'partial_copy_issued',
      patientLabel: 'Rohan Deshmukh',
      requesterLabel: 'Priya Deshmukh',
      hospitalRecordRef: 'UHID-771290',
      missingPagesSummary: 'Missing lab pathology report page 2',
      checklistItems: buildDefaultChecklist(false).map((item) =>
        item.categoryId === 'investigation_reports'
          ? { ...item, status: 'partial_copy_issued', expectedPages: 5, receivedPages: 4 }
          : item,
      ),
    });

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <MedicalRecordCopyGuide
          referenceDate="2026-08-12"
          initialCases={[seeded.requestCase]}
        />
      </MemoryRouter>,
    );

    expect(html).toContain('Public Hospital Medical Record Copy Request');
    expect(html).toContain('This tool is not for urgent clinical decisions');
    expect(html).toContain('Do not upload complete medical files or share portal passwords');
    expect(html).toContain('General Guidance');
    expect(html).toContain('Facility-Specific Policy');
    expect(html).toContain('Applicable Legal Rights');
    expect(html).toContain('Source provenance and review status');
    expect(html).toContain('Publication date: 2002-04-06');
    expect(html).toContain('Last verified: 2026-12-26');
    expect(html).toContain('Follow-up preparation (no default deadline)');
    expect(html).toContain('Discharge Summaries');
    expect(html).toContain('Investigation Reports');
    expect(html).toContain('Prescriptions');
    expect(html).toContain('Billing Records');
    expect(html).toContain('[REDACTED-ACK-REF]');
    expect(html).not.toContain('Rohan Deshmukh');
    expect(html).not.toContain('Priya Deshmukh');
    expect(html).not.toContain('UHID-771290');
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain('type="password"');
  });
});
