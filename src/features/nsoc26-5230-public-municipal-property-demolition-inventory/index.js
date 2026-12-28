/**
 * src/features/nsoc26-5230-public-municipal-property-demolition-inventory/index.js
 * 
 * Entry point for the Public Municipal Property Demolition Inventory and Rehabilitation Status Explorer.
 * 
 * Registers the feature route and exports the main component and utilities.
 */

// Export the main component
export { default as DemolitionInventoryExplorer } from './components/DemolitionInventoryExplorer.jsx';

// Export utility functions for use in other modules
export {
  createSourceProvenanceModel,
  DemolitionInventoryRecord,
  AUTHORITY_TYPE,
  RECORD_TYPE,
  RECORD_STATUS,
  RELATIONSHIP_TYPE,
};

// Export service functions for data operations
export {
  searchRecords,
  getAllRecords,
  getActiveRecords,
  getVerifiedRecords,
  getCommunityObservationRecords,
  getRecordsByJurisdiction,
  getRecordsByAuthorityType,
  getRecordsByRecordType,
  getSupersededRecords,
  validateRecordData,
  checkSourceStaleness,
  exportAllRecords,
  importRecords,
};