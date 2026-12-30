// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicCemeteryLandRecordMaintenanceGuide from '../PublicCemeteryLandRecordMaintenanceGuide.jsx';
import guide, { VERIFIED_CONTACTS } from '../../../data/nsoc26-guides/public-cemetery-land-record-maintenance-guide.js';
import {
  assessRecordCompleteness,
  buildCorrectionRequestDraft,
  buildHazardReportDraft,
  classifyHazardPrivacyRisk,
  filterVerifiedContacts,
  resolveAuthorityJurisdiction,
  validateOfficialContactUrl,
} from '../cemetery-land-record-maintenance-tools.js';

describe('PublicCemeteryLandRecordMaintenanceGuide (#7810)', () => {
  afterEach(() => cleanup());

  it('matches NSOC26GuideCatalogue auto-discovery contract', () => {
    const dataModules = import.meta.glob(
      ['../../../data/nsoc26-guides/public-cemetery-land-record-maintenance-guide.js'],
      { eager: true, import: 'default' },
    );
    const componentModules = import.meta.glob(
      '../PublicCemeteryLandRecordMaintenanceGuide.jsx',
      { eager: true },
    );
    const discoveredGuide = Object.values(dataModules)[0];
    const DiscoveredPage = componentModules[`../${discoveredGuide.pageComponent}.jsx`]?.default;
    expect(discoveredGuide.id).toBe('public-cemetery-land-record-maintenance-guide');
    expect(discoveredGuide.title).toBe(guide.title);
    expect(DiscoveredPage).toBe(PublicCemeteryLandRecordMaintenanceGuide);
    render(
      <MemoryRouter initialEntries={[`/nsoc26-guides/${discoveredGuide.id}`]}>
        <Routes>
          <Route
            path="/nsoc26-guides/:issueId"
            element={<DiscoveredPage guide={discoveredGuide} />}
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: guide.title })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Municipal \(Urban Local Body\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Gram Panchayat \(Rural Local Body\)/i })).toBeTruthy();
  });

  it('supports switching between municipal and panchayat variants with distinct offices and contacts', () => {
    render(<PublicCemeteryLandRecordMaintenanceGuide guide={guide} />);
    expect(screen.getAllByText(/Municipal Health \/ Birth & Death/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Gram Panchayat \(Rural Local Body\)/i }));
    expect(screen.getAllByText(/Gram Panchayat Secretary/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: 'Verified Contacts & Grievance' }));
    expect(screen.getByText(/eGramSwaraj Portal/i)).toBeTruthy();
    expect(screen.getByText(/Block Development Officer \(BDO\)/i)).toBeTruthy();
    expect(screen.queryByText(/Municipal Corporation of Delhi \(MCD\)/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Municipal \(Urban Local Body\)/i }));
    expect(screen.getByText(/Municipal Corporation of Delhi \(MCD\)/i)).toBeTruthy();
    expect(screen.getAllByText(/1916/).length).toBeGreaterThanOrEqual(1);
  });

  it('explains which records may be public versus restricted or private', () => {
    render(<PublicCemeteryLandRecordMaintenanceGuide guide={guide} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Public vs Private Records' }));
    expect(screen.getByText(/Underlying land parcel, survey \/ khasra \/ khata number/i)).toBeTruthy();
    expect(screen.getAllByText('May be public').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Restricted / redacted extract')).toBeTruthy();
    expect(screen.getByText('Not public — do not share')).toBeTruthy();
  });

  it('flags incomplete records and missing legacy clues in the UI', () => {
    render(<PublicCemeteryLandRecordMaintenanceGuide guide={guide} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Corrections & Completeness' }));
    expect(screen.getByText(/Record status: INCOMPLETE/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Register condition \/ status/i), {
      target: { value: 'legacy_unindexed' },
    });
    expect(screen.getByText(/Legacy \/ unindexed register/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Cemetery \/ burial ground name/i), {
      target: { value: 'Central Public Burial Ground' },
    });
    fireEvent.change(screen.getByLabelText(/Ward \/ zone & city/i), {
      target: { value: 'Ward 12, City' },
    });
    fireEvent.change(screen.getByLabelText(/Managing authority/i), {
      target: { value: 'Municipal Health Dept' },
    });
    fireEvent.change(screen.getByLabelText(/Survey|Parcel/i), {
      target: { value: 'Survey 108/B' },
    });
    fireEvent.change(screen.getByLabelText(/Official source URL/i), {
      target: { value: 'https://mcdonline.nic.in/portal' },
    });
    fireEvent.change(screen.getByLabelText(/Register condition \/ status/i), {
      target: { value: 'indexed' },
    });
    expect(screen.getByText(/Record status: COMPLETE/i)).toBeTruthy();
  });

  it('detects overlapping management authorities interactively', () => {
    render(<PublicCemeteryLandRecordMaintenanceGuide guide={guide} />);
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Caretaker \/ local body differs from land-owning revenue office/i }),
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Peri-urban village transitioning between Panchayat and Municipality/i }),
    );
    expect(screen.getByText(/Overlapping authorities detected/i)).toBeTruthy();
    expect(screen.getAllByText(/Outgoing Gram Panchayat \/ BDO/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/written transfer memo or custody confirmation/i)).toBeTruthy();
  });

  it('screens hazard reports for private family information and saves a redacted local draft', () => {
    render(<PublicCemeteryLandRecordMaintenanceGuide guide={guide} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Hazards & Access' }));

    fireEvent.change(screen.getByLabelText(/Cemetery \/ burial ground name/i), {
      target: { value: 'East Ward Cemetery' },
    });
    fireEvent.change(screen.getByLabelText(/Public area \/ zone/i), {
      target: { value: 'East entry ramp' },
    });
    fireEvent.change(screen.getByLabelText(/Factual hazard description/i), {
      target: {
        value: 'Broken wall near Deceased Name: Ramesh Kumar, phone 9876543210, photo of mourners at 28.6139, 77.2090',
      },
    });

    expect(screen.getByText(/Privacy check flagged/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_DECEASED_DETAIL\]/)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_LOCATION\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Save local draft' }));
    expect(screen.getByText(/Saved Local Drafts \(1\)/i)).toBeTruthy();
    expect(screen.getByText(/Sensitive fields were redacted automatically/i)).toBeTruthy();
  });
});

describe('cemetery-land-record-maintenance-tools: incomplete records', () => {
  it('classifies empty record enquiries as incomplete with explicit required gaps', () => {
    const result = assessRecordCompleteness({ variant: 'municipal', requestType: 'land_record_enquiry' });
    expect(result.status).toBe('incomplete');
    expect(result.isReady).toBe(false);
    expect(result.missingRequired).toContain('Cemetery / burial ground name');
    expect(result.missingRequired.some((m) => m.includes('Managing authority'))).toBe(true);
    expect(result.missingOptional.some((m) => m.includes('survey number'))).toBe(true);
  });

  it('handles incomplete correction requests and legacy/missing registers', () => {
    const missingReg = assessRecordCompleteness({
      variant: 'panchayat',
      requestType: 'correction_request',
      cemeteryName: 'Village Kabristan',
      locality: 'Block A, District X',
      managingAuthority: 'Gram Panchayat',
      registerStatus: 'missing',
    });
    expect(missingReg.status).toBe('incomplete');
    expect(missingReg.missingRequired).toContain('Approximate burial date or register year/period');
    expect(missingReg.missingRequired.some((m) => m.includes('Exact record field'))).toBe(true);
    expect(missingReg.guidance.some((g) => g.includes('written "record unavailable / not found" reply'))).toBe(true);

    const legacy = assessRecordCompleteness({
      variant: 'panchayat',
      requestType: 'land_record_enquiry',
      cemeteryName: 'North Village Burial Ground',
      locality: 'Rampur, District Y',
      managingAuthority: 'Gram Panchayat',
      landSurveyRef: 'Khasra 412',
      registerStatus: 'legacy_unindexed',
      sourceUrl: 'https://egramswaraj.gov.in/',
    });
    expect(legacy.status).toBe('partial');
    expect(legacy.guidance.some((g) => g.includes('Legacy / unindexed register'))).toBe(true);
  });

  it('rejects unsafe source URLs and flags PII even when required fields are filled', () => {
    const unsafe = assessRecordCompleteness({
      variant: 'municipal',
      requestType: 'land_record_enquiry',
      cemeteryName: 'Zone 2 Cemetery',
      locality: 'Zone 2, Metro',
      managingAuthority: 'Municipality',
      landSurveyRef: 'Parcel 9',
      sourceUrl: 'http://bit.ly/cemetery',
      notes: 'Late Mohan Verma s/o Hari Verma email test@example.com',
    });
    expect(unsafe.isReady).toBe(false);
    expect(unsafe.hasPrivacyRisk).toBe(true);
    expect(unsafe.missingRequired.some((m) => m.includes('Valid official HTTPS source URL'))).toBe(true);
  });

  it('redacts accidental family PII in correction and hazard drafts', () => {
    const correction = buildCorrectionRequestDraft({
      variant: 'panchayat',
      cemeteryName: 'South Village Ground',
      locality: 'Block B',
      fieldToCorrect: 'Deceased Name: Anita Devi cause of death: fever',
      approximatePeriod: '2020',
    });
    expect(correction.privacyRedacted).toBe(true);
    expect(correction.draft).not.toContain('Anita Devi');
    expect(correction.draft).toContain('[REDACTED_DECEASED_DETAIL]');

    const hazard = buildHazardReportDraft({
      variant: 'municipal',
      cemeteryName: 'City Burial Ground',
      publicZone: 'Gate 2 walkway',
      description: 'Headstone reads: John Doe, GPS 12.9716, 77.5946, phone 9876543210',
    });
    expect(hazard.privacyRedacted).toBe(true);
    expect(hazard.draft).not.toContain('12.9716, 77.5946');
    expect(hazard.draft).not.toContain('9876543210');
    expect(hazard.draft).toContain('[REDACTED_LOCATION]');
    expect(hazard.draft).toContain('[REDACTED_PHONE]');
  });

  it('detects mourner photo references and exact grave GPS in privacy scanner', () => {
    const result = classifyHazardPrivacyRisk('Took photo of mourners near 19.0760, 72.8777');
    expect(result.hasPrivacyRisk).toBe(true);
    expect(result.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(['MOURNER_OR_CEREMONY_PHOTO', 'GRAVE_COORDINATES']),
    );
  });
});

describe('cemetery-land-record-maintenance-tools: overlapping authorities', () => {
  it('detects municipal vs revenue land-record overlap', () => {
    const res = resolveAuthorityJurisdiction({
      variant: 'municipal',
      custodyType: 'local_body',
      issueDomain: 'records',
      caretakerDiffersFromLandOwner: true,
    });
    expect(res.hasOverlap).toBe(true);
    expect(res.writtenConfirmationRequired).toBe(true);
    expect(res.overlapReasons).toContain('caretaker_vs_revenue');
    expect(res.coordinatingAuthorities.some((a) => a.includes('Revenue'))).toBe(true);
  });

  it('detects panchayat vs Waqf/trust and external PWD road/drain overlap', () => {
    const res = resolveAuthorityJurisdiction({
      variant: 'panchayat',
      custodyType: 'waqf_or_trust',
      issueDomain: 'hazards',
      externalRoadOrDrain: true,
    });
    expect(res.hasOverlap).toBe(true);
    expect(res.primaryAuthority).toContain('Waqf');
    expect(res.overlapReasons).toEqual(expect.arrayContaining(['waqf_or_trust', 'external_road_drain']));
    expect(res.coordinatingAuthorities.some((a) => a.includes('PWD'))).toBe(true);
    expect(res.coordinatingAuthorities.some((a) => a.includes('Gram Panchayat'))).toBe(true);
  });

  it('detects cantonment border and peri-urban boundary transition overlaps', () => {
    const cantt = resolveAuthorityJurisdiction({
      variant: 'municipal',
      custodyType: 'local_body',
      cantonmentBorder: true,
      periUrbanTransition: true,
    });
    expect(cantt.hasOverlap).toBe(true);
    expect(cantt.overlapReasons).toEqual(
      expect.arrayContaining(['cantonment_overlap', 'peri_urban_transition']),
    );
    expect(cantt.coordinatingAuthorities.some((a) => a.includes('Cantonment'))).toBe(true);
    expect(cantt.coordinatingAuthorities.some((a) => a.includes('SDM'))).toBe(true);
  });

  it('requires written confirmation when custody is unknown even with no checkboxes ticked', () => {
    const res = resolveAuthorityJurisdiction({
      variant: 'panchayat',
      custodyType: 'unknown',
      issueDomain: 'land_records',
    });
    expect(res.hasOverlap).toBe(true);
    expect(res.writtenConfirmationRequired).toBe(true);
  });
});

describe('cemetery-land-record-maintenance-tools: verified contacts & URLs', () => {
  it('ships only verified official HTTPS portal URLs', () => {
    expect(VERIFIED_CONTACTS.length).toBeGreaterThanOrEqual(10);
    for (const contact of VERIFIED_CONTACTS) {
      const check = validateOfficialContactUrl(contact.portalUrl);
      expect(check.ok, `${contact.id} failed HTTPS validation`).toBe(true);
      expect(check.isOfficialDomain, `${contact.id} is not on an official domain`).toBe(true);
    }
  });

  it('filters contacts accurately for municipal and panchayat variants', () => {
    const municipal = filterVerifiedContacts({ variant: 'municipal' });
    const panchayat = filterVerifiedContacts({ variant: 'panchayat' });
    expect(municipal.some((c) => c.id === 'contact-mcd')).toBe(true);
    expect(municipal.some((c) => c.id === 'contact-egramswaraj')).toBe(false);
    expect(panchayat.some((c) => c.id === 'contact-egramswaraj')).toBe(true);
    expect(panchayat.some((c) => c.id === 'contact-mcd')).toBe(false);
    expect(panchayat.some((c) => c.id === 'contact-cpgrams')).toBe(true);
    expect(municipal.some((c) => c.id === 'contact-cpgrams')).toBe(true);
  });

  it('rejects non-HTTPS, shortener, and credentialed URLs', () => {
    expect(validateOfficialContactUrl('http://mcdonline.nic.in/').ok).toBe(false);
    expect(validateOfficialContactUrl('https://bit.ly/abc123').ok).toBe(false);
    expect(validateOfficialContactUrl('https://user:pass@pgportal.gov.in/').ok).toBe(false);
  });
});
