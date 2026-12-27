/**
 * src/features/nsoc26-3267-witness-allowance-and-court-attendance-support-guide/models/index.js
 * 
 * Exports for the Witness Allowance and Court-Attendance Support Information Guide.
 * 
 * Models:
 * - SourceProvenance: Official source tracking metadata
 * - CourtAttendanceDirection: Court summons/order attendance direction model
 * - WitnessAllowanceRule: State/court-specific allowance rules (verified only)
 * - PrivateChecklist: Private checklist of documents and questions for court office
 * - SafetyGuidance: Safety and confidentiality guidance
 * - State, court type, allowance type, and verification status enums
 * - PII sanitization helpers (implicit - no PII collected)
 * - Staleness detection
 */

// Re-export everything from the model module as namespace
export * from './witnessAllowanceModel.js';