/**
 * src/features/nsoc26-3267-witness-allowance-and-court-attendance-support-guide/index.js
 * 
 * Main entry point for the Witness Allowance and Court-Attendance Support Information Guide.
 * 
 * Exports:
 * - WitnessAllowanceGuide: Main page component
 * - Models: Data models (source provenance, court attendance directions, allowance rules, etc.)
 * - Services: Service functions for data loading and guidance
 * - Enums: STATE, COURT_TYPE, ALLOWANCE_TYPE, ATTENDANCE_SOURCE, VERIFICATION_STATUS
 */
import { WitnessAllowanceGuide } from './components/WitnessAllowanceGuide.js';
import * as models from './models/index.js';
import * as services from './services/witnessAllowanceService.js';

export {
  WitnessAllowanceGuide,
  // Models
  models,
  // Services
  services,
  // Re-export enums for convenience
  models.STATE,
  models.COURT_TYPE,
  models.ALLOWANCE_TYPE,
  models.ATTENDANCE_SOURCE,
  models.VERIFICATION_STATUS,
};