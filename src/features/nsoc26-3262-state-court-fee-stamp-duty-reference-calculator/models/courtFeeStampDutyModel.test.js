/**
 * src/features/nsoc26-3262-state-court-fee-stamp-duty-reference-calculator/models/courtFeeStampDutyModel.test.js
 * 
 * Tests for the Court Fee and Stamp-Duty Reference Calculator model.
 */

import { describe, it, expect } from 'vitest';
import {
  STATE,
  INSTRUMENT_TYPE,
  SCHEDULES,
  getScheduleEntry,
  calculateFee,
  isExempt,
  isScheduleStale,
} from '../models/courtFeeStampDutyModel';

describe('State Court Fee and Stamp-Duty Model', () => {
  describe('STATE enum', () => {
    it('should have all expected states as values', () => {
      // STATE is an enum where keys are the constant names and values are state name strings
      // So STATE.ANDHRA_PRADESH === 'Andhra Pradesh'
      const expectedStateValues = [
        'Andhra Pradesh',
        'Arunachal Pradesh',
        'Assam',
        'Bihar',
        'Chhattisgarh',
        'Goa',
        'Gujarat',
        'Haryana',
        'Himachal Pradesh',
        'Jharkhand',
        'Karnataka',
        'Kerala',
        'Madhya Pradesh',
        'Maharashtra',
        'Manipur',
        'Meghalaya',
        'Mizoram',
        'Nagaland',
        'Odisha',
        'Punjab',
        'Rajasthan',
        'Sikkim',
        'Tamil Nadu',
        'Telangana',
        'Tripura',
        'Uttar Pradesh',
        'Uttarakhand',
        'West Bengal',
      ];

      expectedStateValues.forEach((stateValue) => {
        // Find the key that maps to this state value
        const foundKey = Object.keys(STATE).find(
          (key) => STATE[key] === stateValue
        );
        expect(foundKey).toBeDefined();
        expect(STATE[foundKey]).toBe(stateValue);
      });
    });
  });

  describe('INSTRUMENT_TYPE enum', () => {
    it('should have all expected instrument types as values', () => {
      const expectedTypeValues = [
        'plaintiff_fees',
        'petition_fees',
        'appeal_fees',
        'execution_fees',
        'registration_fees',
        'property_sale',
        'property_mortgage',
        'property_gift',
        'property_exchange',
        'lease_agreement',
        'partnership_deed',
        'memorandum_of_association',
        'articles_of_association',
        'power_of_attorney',
        'will',
        'trust_deed',
        'bond',
        'insurance_policy',
        'copy_charge',
        'protest_charge',
      ];

      expectedTypeValues.forEach((typeValue) => {
        const foundKey = Object.keys(INSTRUMENT_TYPE).find(
          (key) => INSTRUMENT_TYPE[key] === typeValue
        );
        expect(foundKey).toBeDefined();
        expect(INSTRUMENT_TYPE[foundKey]).toBe(typeValue);
      });
    });
  });

  describe('SCHEDULES', () => {
    it('should have schedules for multiple states', () => {
      expect(SCHEDULES.length).toBeGreaterThan(0);
      
      // Check Maharashtra schedule exists
      const maharashtraSchedule = SCHEDULES.find(s => s.state === STATE.MAHARASHTRA);
      expect(maharashtraSchedule).toBeDefined();
      
      // Check Tamil Nadu schedule exists
      const tamilNaduSchedule = SCHEDULES.find(s => s.state === STATE.TAMIL_NADU);
      expect(tamilNaduSchedule).toBeDefined();
      
      // Check Karnataka schedule exists
      const karnatakaSchedule = SCHEDULES.find(s => s.state === STATE.KARNATAKA);
      expect(karnatakaSchedule).toBeDefined();
      
      // Check Kerala schedule exists
      const keralaSchedule = SCHEDULES.find(s => s.state === STATE.KERALA);
      expect(keralaSchedule).toBeDefined();
    });

    it('Maharashtra property sale schedule should have correct properties', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PROPERTY_SALE);
      expect(entry).toBeDefined();
      
      if (entry) {
        expect(entry.category).toBe(INSTRUMENT_TYPE.PROPERTY_SALE);
        expect(entry.minimum).toBe(20000);
        expect(entry.maximum).toBe(300000);
        expect(entry.adValoremRate).toBe(1);
        expect(entry.effectiveDate).toBe('2024-01-01');
        expect(entry.sourceUrl).toBe('https://igrmaharashtra.gov.in');
        expect(entry.exemptionsAvailable).toBe(true);
        expect(Array.isArray(entry.exemptedCategories)).toBe(true);
      }
    });

    it('Maharashtra plaintiff fees schedule should have correct properties', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PLAINTIFF_FEES);
      expect(entry).toBeDefined();
      
      if (entry) {
        expect(entry.category).toBe(INSTRUMENT_TYPE.PLAINTIFF_FEES);
        expect(entry.adValoremRate).toBe(0.2);
        expect(entry.exemptionsAvailable).toBe(true);
        expect(Array.isArray(entry.exemptedCategories)).toBe(true);
        expect(entry.exemptedCategories).toContain('BPL_cardholders');
        expect(entry.exemptedCategories).toContain('women_litigants');
      }
    });

    it('Kerala will schedule should have correct properties', () => {
      const entry = getScheduleEntry(STATE.KERALA, INSTRUMENT_TYPE.WILL);
      expect(entry).toBeDefined();
      
      if (entry) {
        expect(entry.category).toBe(INSTRUMENT_TYPE.WILL);
        expect(entry.adValoremRate).toBe(0.15);
        expect(entry.exemptionsAvailable).toBe(false);
      }
    });
  });

  describe('getScheduleEntry', () => {
    it('should return schedule entry for known state and instrument type', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PROPERTY_SALE);
      expect(entry).toBeDefined();
      expect(entry.category).toBe(INSTRUMENT_TYPE.PROPERTY_SALE);
    });

    it('should return null for unknown state', () => {
      const entry = getScheduleEntry('UnknownState', INSTRUMENT_TYPE.PROPERTY_SALE);
      expect(entry).toBeNull();
    });

    it('should return null for unknown instrument type in known state', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, 'unknown_type');
      expect(entry).toBeNull();
    });
  });

  describe('calculateFee', () => {
    it('should calculate ad valorem fee with minimum', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PROPERTY_SALE);
      const result = calculateFee(entry, 5000000); // 50 lakhs
      
      expect(result.fee).toBeDefined();
      expect(typeof result.fee).toBe('number');
      // 1% of 5000000 = 50000, minimum is 20000, so fee should be 50000
      expect(result.fee).toBe(50000);
      expect(result.calculation).toContain('1%');
    });

    it('should calculate ad valorem fee respecting maximum cap', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PROPERTY_SALE);
      const result = calculateFee(entry, 100000000); // 10 crores
      
      expect(result.fee).toBeDefined();
      // 1% of 100000000 = 1000000, but maximum is 300000, so fee should be capped at 300000
      expect(result.fee).toBe(300000);
      expect(result.calculation).toContain('capped');
    });

    it('should return null fee for missing schedule', () => {
      const result = calculateFee(null, 100000);
      expect(result.fee).toBeNull();
      expect(result.calculation).toContain('No schedule found');
    });

    it('should handle zero value', () => {
      const entry = getScheduleEntry(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PROPERTY_SALE);
      const result = calculateFee(entry, 0);
      
      expect(result.fee).toBeGreaterThanOrEqual(0);
      expect(result.calculation).toBeDefined();
    });
  });

  describe('isExempt', () => {
    it('should return true for exempted category in Maharashtra', () => {
      const result = isExempt(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PLAINTIFF_FEES, 'BPL_cardholders');
      expect(result.isExempt).toBe(true);
      expect(result.reason).toContain('exempt');
    });

    it('should return false for non-exempted category', () => {
      const result = isExempt(STATE.MAHARASHTRA, INSTRUMENT_TYPE.PROPERTY_SALE, 'unknown_category');
      expect(result.isExempt).toBe(false);
      expect(result.reason).toContain('not applicable');
    });

    it('should return false when exemptions not available', () => {
      const result = isExempt(STATE.KERALA, INSTRUMENT_TYPE.WILL, 'any_category');
      expect(result.isExempt).toBe(false);
      expect(result.reason).toContain('not available');
    });

    it('should return false for unknown state', () => {
      const result = isExempt('UnknownState', INSTRUMENT_TYPE.PROPERTY_SALE, 'BPL_cardholders');
      expect(result.isExempt).toBe(false);
      expect(result.reason).toContain('No schedule found');
    });
  });

  describe('isScheduleStale', () => {
    it('should detect stale schedule', () => {
      const recentSchedule = {
        state: STATE.MAHARASHTRA,
        entries: [],
        lastUpdated: '2024-01-01',
      };
      
      // 2024-01-01 is more than 365 days ago from 2026-12-27
      const result = isScheduleStale(recentSchedule, 365);
      expect(result.isStale).toBe(true);
      expect(result.daysOld).toBeGreaterThan(365);
    });

    it('should not detect recent schedule as stale', () => {
      const recentSchedule = {
        state: STATE.MAHARASHTRA,
        entries: [],
        lastUpdated: '2026-12-26',
      };
      
      const result = isScheduleStale(recentSchedule, 365);
      expect(result.isStale).toBe(false);
    });

    it('should return stale for schedule without lastUpdated', () => {
      const scheduleWithoutDate = {
        state: STATE.MAHARASHTRA,
        entries: [],
        lastUpdated: null,
      };
      
      const result = isScheduleStale(scheduleWithoutDate);
      expect(result.isStale).toBe(true);
    });
  });
});
