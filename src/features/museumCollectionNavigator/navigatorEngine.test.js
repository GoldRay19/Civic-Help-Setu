import { describe, expect, it } from 'vitest';
import {
  buildInstitutionCatalog,
  buildMetadataCorrectionReport,
  buildPrintablePrepSheet,
  compareInstitutionPolicies,
  createAcknowledgementEntry,
  exportAcknowledgementsCsv,
  filterInstitutions,
  generateRequestChecklist,
  loadNavigatorData,
  updateAcknowledgementStage,
} from './navigatorEngine.js';
import { COLLECTION_ACCESS_TIERS, JURISDICTION_LEVELS, REPRODUCTION_USE_TYPES } from './schemas.js';

describe('navigatorEngine — catalog, filtering & policy comparison (#6213)', () => {
  const catalog = buildInstitutionCatalog({ asOfDate: '2026-12-27' });

  it('filters by jurisdiction (central vs state), collection area, stale, suspension, and superseded records', () => {
    const stateOnly = filterInstitutions(catalog, {
      jurisdictionLevel: JURISDICTION_LEVELS.STATE,
    });
    expect(stateOnly.map((i) => i.id)).toEqual(['govt-museum-chennai']);

    const manuscripts = filterInstitutions(catalog, { query: 'manuscripts' });
    expect(manuscripts.some((i) => i.id === 'salar-jung-museum-hyderabad')).toBe(true);

    const suspensions = filterInstitutions(catalog, { issueFilter: 'has_suspension' });
    expect(suspensions.map((i) => i.id)).toContain('indian-museum-kolkata');

    const stale = filterInstitutions(catalog, { issueFilter: 'has_stale' });
    expect(stale.map((i) => i.id)).toContain('victoria-memorial-kolkata');

    const superseded = filterInstitutions(catalog, { issueFilter: 'has_superseded' });
    expect(superseded.map((i) => i.id)).toContain('salar-jung-museum-hyderabad');

    const restricted = filterInstitutions(catalog, {
      accessTier: COLLECTION_ACCESS_TIERS.RESTRICTED_COLLECTION,
    });
    expect(restricted.length).toBeGreaterThan(0);
  });

  it('highlights jurisdiction and policy differences across institutions', () => {
    const nationalMuseum = catalog.find((i) => i.id === 'national-museum-delhi');
    const chennaiMuseum = catalog.find((i) => i.id === 'govt-museum-chennai');
    const nai = catalog.find((i) => i.id === 'national-archives-india');

    const diffStateVsCentral = compareInstitutionPolicies(nationalMuseum, chennaiMuseum);
    expect(diffStateVsCentral.comparable).toBe(true);
    expect(diffStateVsCentral.differencesCount).toBeGreaterThan(0);
    expect(
      diffStateVsCentral.rows.find((r) => r.field === 'Jurisdiction level')?.differs
    ).toBe(true);

    const diffMuseumVsArchives = compareInstitutionPolicies(nationalMuseum, nai);
    expect(
      diffMuseumVsArchives.rows.find((r) => r.field === 'Foreign researcher requirement')?.differs
    ).toBe(true);
  });
});

describe('navigatorEngine — checklists, tracking, correction reports & print sheet (#6213)', () => {
  const catalog = buildInstitutionCatalog({ asOfDate: '2026-12-27' });
  const nai = catalog.find((i) => i.id === 'national-archives-india');
  const indianMuseum = catalog.find((i) => i.id === 'indian-museum-kolkata');

  it('generates institution-specific checklists with suspension, foreign researcher, and accessibility steps', () => {
    const reproList = generateRequestChecklist({
      institution: nai,
      requestType: 'reproduction_permission',
      intendedUse: REPRODUCTION_USE_TYPES.PUBLICATION,
      itemIdentifier: 'NAI-FILE-1942-07',
      isForeignResearcher: true,
      needsAccessibleVisit: true,
    });

    expect(reproList.valid).toBe(true);
    const ids = reproList.items.map((i) => i.id);
    expect(ids).toContain('nai-form-8');
    expect(ids).toContain('specify-use-category');
    expect(ids).toContain('verify-fee-channel');
    expect(ids).toContain('credit-line-signoff');
    expect(ids).toContain('foreign-researcher-clearance');
    expect(ids).toContain('accessibility-request');
    expect(reproList.attributionTemplate).toContain('written permission');

    const suspensionList = generateRequestChecklist({
      institution: indianMuseum,
      requestType: 'research_appointment',
    });
    expect(suspensionList.items.some((i) => i.id === 'verify-suspension-notice')).toBe(true);
  });

  it('tracks application stages strictly from user-entered acknowledgements and neutralizes CSV export', () => {
    const created = createAcknowledgementEntry({
      institutionId: 'national-museum-delhi',
      requestType: 'reproduction_permission',
      acknowledgementRef: 'nm-2026-009',
      submittedDate: '2026-12-20',
      stage: 'submitted_ack_received',
      notes: '=SUM(1,2) contact test@example.org',
    });
    expect(created.ok).toBe(true);
    expect(created.entry.acknowledgementRef).toBe('NM-2026-009');
    expect(created.entry.trackingBasis).toBe('user_entered_only');
    expect(created.entry.serverVerified).toBe(false);
    expect(created.entry.notes).not.toContain('test@example.org');

    const updated = updateAcknowledgementStage(
      [created.entry],
      created.entry.id,
      'under_curatorial_review',
      'Confirmed receipt slip'
    );
    expect(updated[0].stage).toBe('under_curatorial_review');

    const csv = exportAcknowledgementsCsv(updated, catalog);
    expect(csv).toContain('user_entered_only');
    expect(csv).toContain('NM-2026-009');
  });

  it('validates metadata error reports and blocks restricted location disclosures', () => {
    const blocked = buildMetadataCorrectionReport({
      institutionId: 'national-museum-delhi',
      catalogueItemId: 'ACC-101',
      errorCategory: 'incorrect_title_or_date',
      observedText: '19th century bronze',
      proposedCorrection: 'Located in vault no: B-99 instead of gallery',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.errors.some((e) => e.includes('restricted storage'))).toBe(true);

    const valid = buildMetadataCorrectionReport({
      institutionId: 'national-museum-delhi',
      catalogueItemId: 'ACC-101',
      errorCategory: 'incorrect_title_or_date',
      publicPageUrl: 'https://museumsofindia.gov.in',
      observedText: 'Dated 19th century',
      proposedCorrection: 'Published catalogue lists 18th century',
      sourceReference: 'Catalogue Vol. II',
    });
    expect(valid.ok).toBe(true);
    expect(valid.report.status).toBe('draft_local_only');
    expect(valid.report.submittedToInstitution).toBe(false);
  });

  it('builds a printable preparation sheet plain-text summary', () => {
    const checklist = generateRequestChecklist({
      institution: indianMuseum,
      requestType: 'research_appointment',
    });
    const sheet = buildPrintablePrepSheet({
      institution: indianMuseum,
      checklist,
      acknowledgementEntries: [],
      checkedItems: {},
      asOfDate: '2026-12-27',
    });
    expect(sheet.hasSuspensionWarning).toBe(true);
    expect(sheet.plainText).toContain('Indian Museum, Kolkata');
    expect(sheet.plainText).toContain('not a government booking confirmation');
  });
});

describe('navigatorEngine — async loader states (#6213)', () => {
  it('handles ready, empty, unavailable, stale, and error states with recovery guidance', async () => {
    const ready = await loadNavigatorData({ asOfDate: '2026-12-27' });
    expect(ready.status).toBe('ready');
    expect(ready.catalog.length).toBeGreaterThanOrEqual(7);

    const empty = await loadNavigatorData({
      fetcher: async () => ({ institutions: [], sourceRecords: [], editorialGuides: {} }),
    });
    expect(empty.status).toBe('empty');
    expect(empty.recoveryGuidance).toBeTruthy();

    const unavailable = await loadNavigatorData({
      fetcher: async () => ({ unavailable: true }),
    });
    expect(unavailable.status).toBe('unavailable');
    expect(unavailable.recoveryGuidance).toContain('museumsofindia.gov.in');

    const error = await loadNavigatorData({
      fetcher: async () => {
        throw new Error('Network timeout');
      },
    });
    expect(error.status).toBe('error');
    expect(error.error).toBe('Network timeout');
    expect(error.recoveryGuidance).toBeTruthy();

    const stale = await loadNavigatorData({ asOfDate: '2028-01-01' });
    expect(stale.status).toBe('stale');
    expect(stale.recoveryGuidance).toContain('180-day');
  });
});
