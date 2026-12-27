import { describe, it, expect } from 'vitest';
import {
  ECourtsState,
  ECourtsStateLabels,
  ECourtsCaseType,
  ECourtsCaseTypeLabels,
  ECourtsListingStatus,
  ECourtsListingStatusLabels,
  ECourtComplex,
  ECourtComplexLabels,
  createCauseListEntry,
  createCauseListSearchConfig,
  ECourtsListingTermsExplanation,
  getECourtsSourceUrl,
  getRetrievalStatus,
  isSearchConfigComplete,
  listUnavailableCauseListFields,
} from './index.js';

describe('eCourts Cause List Model', () => {
  describe('ECourtsState enum', () => {
    it('has expected state values as enum entries', () => {
      // Verify enum has expected keys and value format
      expect(ECourtsState.ANDHRA_PRADESH).toBe('andhra_pradesh');
      expect(ECourtsState.ARUNACHAL_PRADESH).toBe('arunachal_pradesh');
      expect(ECourtsState.ASSAM).toBe('assam');
      expect(ECourtsState.BIHAR).toBe('bihar');
      expect(ECourtsState.CHHATISGARH).toBe('chhattisgarh');
      expect(ECourtsState.GOA).toBe('goa');
      expect(ECourtsState.GUJARAT).toBe('gujarat');
      expect(ECourtsState.HARYANA).toBe('haryana');
      expect(ECourtsState.HIMACHAL_PRADESH).toBe('himachal_pradesh');
      expect(ECourtsState.JHARKHAND).toBe('jharkhand');
      expect(ECourtsState.KARNATAKA).toBe('karnataka');
      expect(ECourtsState.KERALA).toBe('kerala');
      expect(ECourtsState.MADHYA_PRADESH).toBe('madhya_pradesh');
      expect(ECourtsState.MAHARASHTRA).toBe('maharashtra');
      expect(ECourtsState.MANIPUR).toBe('manipur');
      expect(ECourtsState.MEGHALAYA).toBe('meghalaya');
      expect(ECourtsState.MIZORAM).toBe('mizoram');
      expect(ECourtsState.NAGALAND).toBe('nagaland');
      expect(ECourtsState.ODISHA).toBe('odisha');
      expect(ECourtsState.PUNJAB).toBe('punjab');
      expect(ECourtsState.RAJASTHAN).toBe('rajasthan');
      expect(ECourtsState.SIKKIM).toBe('sikkim');
      expect(ECourtsState.TAMIL_NADU).toBe('tamil_nadu');
      expect(ECourtsState.TELANGANA).toBe('telangana');
      expect(ECourtsState.TRIPURA).toBe('tripura');
      expect(ECourtsState.UTTAR_PRADESH).toBe('uttar_pradesh');
      expect(ECourtsState.UTTARAKHAND).toBe('uttarakhand');
      expect(ECourtsState.WEST_BENGAL).toBe('west_bengal');
    });

    it('state labels are defined', () => {
      const sampleState = ECourtsState.UTTAR_PRADESH;
      expect(ECourtsStateLabels[sampleState]).toBeDefined();
      expect(ECourtsStateLabels[sampleState].label).toBe('Uttar Pradesh');
    });
  });

  describe('ECourtsCaseType enum', () => {
    it('has expected case type values as enum entries', () => {
      expect(ECourtsCaseType.CIVIL_ORIGINAL).toBe('civil_original');
      expect(ECourtsCaseType.CIVIL_FIRST_APPEAL).toBe('civil_first_appeal');
      expect(ECourtsCaseType.CIVIL_SECOND_APPEAL).toBe('civil_second_appeal');
      expect(ECourtsCaseType.CRIMINAL_ORIGINAL).toBe('criminal_original');
      expect(ECourtsCaseType.CRIMINAL_REVISION).toBe('criminal_revision');
      expect(ECourtsCaseType.CRIMINAL_APPEAL).toBe('criminal_appeal');
      expect(ECourtsCaseType.COMPANY).toBe('company');
      expect(ECourtsCaseType.FAMILY).toBe('family');
      expect(ECourtsCaseType.PUBLIC_INTEREST).toBe('public_interest');
      expect(ECourtsCaseType.PIL).toBe('pil');
      expect(ECourtsCaseType.SUMMONS).toBe('summons');
      expect(ECourtsCaseType.WARRANT).toBe('warrant');
    });

    it('case type labels are defined', () => {
      const sampleType = ECourtsCaseType.CIVIL_ORIGINAL;
      expect(ECourtsCaseTypeLabels[sampleType]).toBeDefined();
      expect(ECourtsCaseTypeLabels[sampleType].label).toBe('Civil (Original)');
    });
  });

  describe('ECourtsListingStatus enum', () => {
    it('has expected listing status values as enum entries', () => {
      expect(ECourtsListingStatus.LISTED).toBe('listed');
      expect(ECourtsListingStatus.HEARING_SCHEDULED).toBe('hearing_scheduled');
      expect(ECourtsListingStatus.ADJOURNED).toBe('adjourned');
      expect(ECourtsListingStatus.POSTED).toBe('posted');
      expect(ECourtsListingStatus.DISPOSED).toBe('disposed');
      expect(ECourtsListingStatus.DISMISSED).toBe('dismissed');
      expect(ECourtsListingStatus.TRANSFERRED).toBe('transferred');
      expect(ECourtsListingStatus.BAIL_APPLICATION).toBe('bail_application');
      expect(ECourtsListingStatus.ANTICIPATORY_BAIL).toBe('anticipatory_bail');
      expect(ECourtsListingStatus.BAIL_REJECTION).toBe('bail_rejection');
      expect(ECourtsListingStatus.ARGUMENTS).toBe('arguments');
      expect(ECourtsListingStatus.EVIDENCE).toBe('evidence');
      expect(ECourtsListingStatus.ORDER_RESERVED).toBe('order_reserved');
      expect(ECourtsListingStatus.ORDER_DELIVERED).toBe('order_delivered');
    });

    it('listing status labels are defined', () => {
      const sampleStatus = ECourtsListingStatus.LISTED;
      expect(ECourtsListingStatusLabels[sampleStatus]).toBeDefined();
      expect(ECourtsListingStatusLabels[sampleStatus].label).toBe('Listed');
    });
  });

  describe('ECourtComplex enum', () => {
    it('has expected court complex values as enum entries', () => {
      expect(ECourtComplex.MAIN).toBe('main');
      expect(ECourtComplex.CIVIL).toBe('civil');
      expect(ECourtComplex.CRIMINAL).toBe('criminal');
      expect(ECourtComplex.FAMILY).toBe('family');
      expect(ECourtComplex.COMPOUND).toBe('compound');
      expect(ECourtComplex.SUB_DIVISIONAL).toBe('sub_divisional');
      expect(ECourtComplex.MAHBHOOT).toBe('mahabhoot');
      expect(ECourtComplex.OTHER).toBe('other');
    });

    it('court complex labels are defined', () => {
      const sampleComplex = ECourtComplex.MAIN;
      expect(ECourtComplexLabels[sampleComplex]).toBeDefined();
      expect(ECourtComplexLabels[sampleComplex].label).toBe('Main Court');
    });
  });

  describe('createCauseListEntry', () => {
    it('creates a cause list entry with default values', () => {
      const entry = createCauseListEntry();
      
      expect(entry.court).toBeNull();
      expect(entry.caseType).toBeNull();
      expect(entry.listingDate).toBeNull();
      expect(entry.courtroom).toBeNull();
      expect(entry.listedPurpose).toBeNull();
      expect(entry.caseNumber).toBeNull();
      expect(entry.listingStatus).toBeNull();
      expect(entry.sourceUrl).toBeNull();
      expect(entry.retrievalTime).toBeNull();
      expect(entry.retrievalStatus).toBe('unavailable');
    });

    it('creates a cause list entry with provided values', () => {
      const entry = createCauseListEntry({
        court: 'District Court',
        caseType: ECourtsCaseType.CIVIL_ORIGINAL,
        listingDate: '2024-01-15',
        courtroom: 'Courtroom 3',
        listedPurpose: 'Arguments',
        caseNumber: 'CS/123/2024',
        listingStatus: ECourtsListingStatus.LISTED,
        sourceUrl: 'https://example.com',
        retrievalTime: new Date().toISOString(),
        retrievalStatus: 'available',
      });
      
      expect(entry.court).toBe('District Court');
      expect(entry.caseType).toBe(ECourtsCaseType.CIVIL_ORIGINAL);
      expect(entry.listingDate).toBe('2024-01-15');
      expect(entry.courtroom).toBe('Courtroom 3');
      expect(entry.listedPurpose).toBe('Arguments');
      expect(entry.caseNumber).toBe('CS/123/2024');
      expect(entry.listingStatus).toBe(ECourtsListingStatus.LISTED);
      expect(entry.sourceUrl).toBe('https://example.com');
      expect(entry.retrievalTime).toBeDefined();
      expect(entry.retrievalStatus).toBe('available');
    });
  });

  describe('createCauseListSearchConfig', () => {
    it('creates a search config with default values', () => {
      const config = createCauseListSearchConfig();
      
      expect(config.state).toBe(ECourtsState.UTTAR_PRADESH);
      expect(config.district).toBeNull();
      expect(config.courtComplex).toBe(ECourtComplex.MAIN);
      expect(config.selectedDate).toBeNull();
      expect(config.caseTypeFilter).toBeNull();
    });

    it('creates a search config with provided values', () => {
      const config = createCauseListSearchConfig({
        state: ECourtsState.MAHARASHTRA,
        district: 'Mumbai',
        courtComplex: ECourtComplex.CIVIL,
        selectedDate: '2024-06-15',
        caseTypeFilter: ECourtsCaseType.CIVIL_ORIGINAL,
      });
      
      expect(config.state).toBe(ECourtsState.MAHARASHTRA);
      expect(config.district).toBe('Mumbai');
      expect(config.courtComplex).toBe(ECourtComplex.CIVIL);
      expect(config.selectedDate).toBe('2024-06-15');
      expect(config.caseTypeFilter).toBe(ECourtsCaseType.CIVIL_ORIGINAL);
    });
  });

  describe('ECourtsListingTermsExplanation', () => {
    it('listingVsHearing explanation exists', () => {
      expect(ECourtsListingTermsExplanation.listingVsHearing).toBeDefined();
      expect(ECourtsListingTermsExplanation.listingVsHearing.title).toBe('Listing vs. Hearing');
      expect(typeof ECourtsListingTermsExplanation.listingVsHearing.content).toBe('string');
    });

    it('commonListingTerms explanation exists', () => {
      expect(ECourtsListingTermsExplanation.commonListingTerms).toBeDefined();
      expect(ECourtsListingTermsExplanation.commonListingTerms.title).toBe('Common Listing Terms Explained');
    });

    it('hearingNotGuaranteed explanation exists', () => {
      expect(ECourtsListingTermsExplanation.hearingNotGuaranteed).toBeDefined();
      expect(ECourtsListingTermsExplanation.hearingNotGuaranteed.title).toBe('Important: Listing Does Not Guarantee a Hearing');
    });

    it('retrieveFromSource explanation exists', () => {
      expect(ECourtsListingTermsExplanation.retrieveFromSource).toBeDefined();
      expect(ECourtsListingTermsExplanation.retrieveFromSource.title).toBe('How to Access the Official eCourts Cause List');
    });
  });

  describe('getECourtsSourceUrl', () => {
    it('returns a source URL', () => {
      const url = getECourtsSourceUrl(ECourtsState.UTTAR_PRADESH, 'Lucknow', ECourtComplex.MAIN);
      expect(typeof url).toBe('string');
    });
  });

  describe('getRetrievalStatus', () => {
    it('returns available status with recent retrieval time', () => {
      const status = getRetrievalStatus(new Date().toISOString(), 'available');
      expect(status).toBeDefined();
      expect(status.label).toBeDefined();
    });

    it('returns unavailable status', () => {
      const status = getRetrievalStatus(null, 'unavailable');
      expect(status.label).toBe('Data unavailable');
      expect(status.class).toBe('status-unavailable');
    });
  });

  describe('isSearchConfigComplete', () => {
    it('returns true when state is selected', () => {
      const config = createCauseListSearchConfig({ state: ECourtsState.MAHARASHTRA });
      expect(isSearchConfigComplete(config)).toBe(true);
    });

    it('returns false when state is not selected (empty string)', () => {
      const config = createCauseListSearchConfig({ state: '' });
      expect(isSearchConfigComplete(config)).toBe(false);
    });

    it('returns false when config is empty', () => {
      expect(isSearchConfigComplete({})).toBe(false);
    });

    it('returns false when config is null', () => {
      expect(isSearchConfigComplete(null)).toBe(false);
    });
  });

  describe('listUnavailableCauseListFields', () => {
    it('lists all fields as unavailable for null entry', () => {
      const fields = listUnavailableCauseListFields(null);
      expect(fields).toContain('court');
      expect(fields).toContain('caseType');
      expect(fields).toContain('listingDate');
      expect(fields).toContain('sourceUrl');
    });

    it('lists missing fields for partial entry', () => {
      const entry = createCauseListEntry({ court: 'Test Court' });
      const fields = listUnavailableCauseListFields(entry);
      expect(fields).toContain('caseType');
      expect(fields).toContain('listingDate');
      expect(fields).toContain('sourceUrl');
    });

    it('returns empty array for complete entry', () => {
      const entry = createCauseListEntry({
        court: 'Test Court',
        caseType: ECourtsCaseType.CIVIL_ORIGINAL,
        listingDate: '2024-01-15',
        courtroom: 'Courtroom 1',
        listedPurpose: 'Arguments',
        caseNumber: 'CS/123/2024',
        listingStatus: ECourtsListingStatus.LISTED,
        sourceUrl: 'https://example.com',
        retrievalTime: new Date().toISOString(),
        retrievalStatus: 'available',
      });
      const fields = listUnavailableCauseListFields(entry);
      expect(fields).toHaveLength(0);
    });
  });
});