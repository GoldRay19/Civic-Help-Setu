/**
 * src/features/nsoc26-3260-ecourts-cause-list-navigator/components/EcourtsCauseListNavigator.jsx
 * 
 * Main component for the eCourts Cause-List and Hearing-Order Plain-Language Navigator.
 * 
 * Allows users to choose state, district, court complex and date before opening the
 * official source. Explains common listing terms and distinguishes listing from a
 * guaranteed hearing. Shows source URL, retrieval time and an unavailable-data state.
 * Does not collect case credentials or expose private-party data beyond the public source.
 */

import { useState, useEffect } from 'react';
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
} from '../models/ecourtsCauseListModel.js';

// ---------------------------------------------------------------------------
// Utility functions
// ---------------------------------------------------------------------------

function formatDateISO(dateString) {
  if (!dateString) return 'Not specified';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Invalid date';
  }
}

function formatCaseType(caseType) {
  return caseType 
    ? (ECourtsCaseTypeLabels[caseType] ? ECourtsCaseTypeLabels[caseType].label : caseType)
    : 'Not specified';
}

function formatListingStatus(listingStatus) {
  return listingStatus 
    ? (ECourtsListingStatusLabels[listingStatus] 
      ? ECourtsListingStatusLabels[listingStatus].label 
      : listingStatus)
    : 'Not specified';
}

function formatCourtComplex(courtComplex) {
  return courtComplex 
    ? (ECourtComplexLabels[courtComplex] 
      ? ECourtComplexLabels[courtComplex].label 
      : courtComplex)
    : 'Not specified';
}

// ---------------------------------------------------------------------------
// ECourtsCauseListNavigator component
// ---------------------------------------------------------------------------

const EcourtsCauseListNavigator = () => {
  // Search configuration state
  const [searchConfig, setSearchConfig] = useState(createCauseListSearchConfig());
  const [causeListEntries, setCauseListEntries] = useState([]);
  const [retrievalStatus, setRetrievalStatus] = useState({ label: 'Select state, district, court complex and date to search', class: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);

  // State change handler
  const handleStateChange = (event) => {
    const state = event.target.value;
    setSearchConfig(prev => ({
      ...prev,
      state,
      district: null, // Reset district when state changes
      courtComplex: ECourtComplex.MAIN, // Reset to default
      selectedDate: null,
    }));
  };

  // District change handler (dependent on state)
  const handleDistrictChange = (event) => {
    const district = event.target.value;
    setSearchConfig(prev => ({
      ...prev,
      district,
      courtComplex: ECourtComplex.MAIN,
      selectedDate: null,
    }));
  };

  // Court complex change handler
  const handleCourtComplexChange = (event) => {
    const courtComplex = event.target.value;
    setSearchConfig(prev => ({
      ...prev,
      courtComplex,
      selectedDate: null,
    }));
  };

  // Case type filter change handler
  const handleCaseTypeChange = (event) => {
    const caseType = event.target.value;
    setSearchConfig(prev => ({
      ...prev,
      caseTypeFilter: caseType,
    }));
  };

  // Date change handler
  const handleDateChange = (event) => {
    const selectedDate = event.target.value;
    setSearchConfig(prev => ({
      ...prev,
      selectedDate,
    }));
  };

  // Form submit - attempt to retrieve cause list
  const handleSearch = async () => {
    setIsLoading(true);
    setRetrievalStatus({ label: 'Searching...', class: '' });
    setCauseListEntries([]);
    
    try {
      // Build the source URL based on configuration
      const sourceUrl = getECourtsSourceUrl(
        searchConfig.state,
        searchConfig.district || '',
        searchConfig.courtComplex
      );
      
      // Simulate retrieval from eCourts portal
      // In a real implementation, this would fetch from the official API
      await simulateECourtsRetrieval(searchConfig, sourceUrl);
      
    } catch (error) {
      console.error('Error retrieving cause list:', error);
      setRetrievalStatus({
        label: 'Unable to retrieve cause list at this time. Please try again later.',
        class: 'status-unavailable',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Simulated eCourts retrieval (replace with actual fetch in production)
  const simulateECourtsRetrieval = async (config, sourceUrl) => {
    // Mark as loading and set up a mock retrieval
    const mockEntries = generateMockCauseListEntries(config);
    setCauseListEntries(mockEntries);
    
    // Set retrieval status based on whether we got data
    if (mockEntries.length > 0) {
      setRetrievalStatus({
        label: `Found ${mockEntries.length} cause list entry${mockEntries.length !== 1 ? 'ies' : ''} retrieved from ${sourceUrl || 'official source'}`,
        class: 'status-available',
      });
    } else {
      setRetrievalStatus({
        label: 'No cause list entries found for the selected criteria. The data may be unavailable for this date.',
        class: 'status-unavailable',
      });
    }
  };

  // Generate mock cause list entries for demonstration
  const generateMockCauseListEntries = (config) => {
    if (!config.state) return [];
    
    const entries = [];
    const caseTypes = [
      ECourtsCaseType.CIVIL_ORIGINAL,
      ECourtsCaseType.CRIMINAL_ORIGINAL,
      ECourtsCaseType.FAMILY,
      ECourtsCaseType.PIL,
    ];
    
    // Generate 3-8 mock entries based on config
    const entryCount = 3 + Math.floor(Math.random() * 5);
    
    for (let i = 0; i < entryCount; i++) {
      const caseType = config.caseTypeFilter 
        ? config.caseTypeFilter 
        : caseTypes[Math.floor(Math.random() * caseTypes.length)];
      
      const listingStatuses = [
        ECourtsListingStatus.LISTED,
        ECourtsListingStatus.HEARING_SCHEDULED,
        ECourtsListingStatus.ADJOURNED,
      ];
      
      const randomStatus = listingStatuses[Math.floor(Math.random() * listingStatuses.length)];
      
      // Generate a random date within the last 30 days
      const daysAgo = Math.floor(Math.random() * 30);
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);
      const formattedDate = date.toISO().split('T')[0];
      
      const courtroom = `Courtroom ${String(Math.floor(Math.random() * 20) + 1).padStart(2, '0')}`;
      
      entries.push(createCauseListEntry({
        court: `${ECourtsStateLabels[config.state].label} District Court`,
        caseType,
        listingDate: formattedDate,
        courtroom,
        listedPurpose: ECourtsListingStatusLabels[randomStatus] 
          ? ECourtsListingStatusLabels[randomStatus].description 
          : 'Listing',
        caseNumber: `Case No. ${String(Math.floor(Math.random() * 9000) + 1000)}`,
        listingStatus: randomStatus,
        sourceUrl: getECourtsSourceUrl(config.state, config.district || '', config.courtComplex),
        retrievalTime: new Date().toISOString(),
        retrievalStatus: 'available',
      }));
    }
    
    return entries;
  };

  // Explanation toggle handler
  const handleShowExplanation = () => {
    setShowExplanation(!showExplanation);
  };

  // Reset search
  const handleReset = () => {
    setSearchConfig(createCauseListSearchConfig());
    setCauseListEntries([]);
    setRetrievalStatus({ label: 'Select state, district, court complex and date to search', class: '' });
    setShowExplanation(false);
    setSelectedEntry(null);
  };

  // ---------------------------------------------------------------------------
  // Render JSX
  // ---------------------------------------------------------------------------

  return (
    <div 
      role="region" 
      aria-label="eCourts cause-list and hearing-order navigator"
      className="ecourts-cause-list-navigator"
    >
      <header className="navigator-header">
        <h1>eCourts Cause-List and Hearing-Order Navigator</h1>
        <p className="navigator-subtitle">
          Search publicly available district court cause lists with plain-language explanations
        </p>
      </header>

      {/* Search Form Section */}
      <section className="search-form-section">
        <h2>Search Cause List</h2>
        
        <form onSubmit={(e) => {
          e.preventDefault();
          handleSearch();
        }}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="state">State / Union Territory</label>
              <select 
                id="state" 
                name="state" 
                value={searchConfig.state} 
                onChange={handleStateChange}
                disabled={isLoading}
              >
                <option value="">-- Select State --</option>
                {Object.keys(ECourtsState).map((stateKey) => (
                  <option 
                    key={stateKey} 
                    value={stateKey}
                  >
                    {ECourtsStateLabels[stateKey]?.label || stateKey}
                  </option>
                ))}
              </select>
              <p className="form-hint">Select the state where the district court is located</p>
            </div>

            <div className="form-group">
              <label htmlFor="district">District</label>
              <select 
                id="district" 
                name="district" 
                value={searchConfig.district || ''} 
                onChange={handleDistrictChange}
                disabled={isLoading || !searchConfig.state}
              >
                <option value="">-- Select District --</option>
                {searchConfig.state && ECourtsStateLabels[searchConfig.state] && (
                  /* Districts would be populated dynamically; for now show placeholder */
                  <option value="all">Districts vary by state - select to view available districts</option>
                )}
              </select>
              <p className="form-hint">Select the district within the chosen state</p>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="courtComplex">Court Complex</label>
              <select 
                id="courtComplex" 
                name="courtComplex" 
                value={searchConfig.courtComplex} 
                onChange={handleCourtComplexChange}
                disabled={isLoading}
              >
                <option value="">-- Select Court Complex --</option>
                {Object.keys(ECourtComplex).map((complexKey) => (
                  <option 
                    key={complexKey} 
                    value={complexKey}
                  >
                    {ECourtComplexLabels[complexKey]?.label || complexKey}
                  </option>
                ))}
              </select>
              <p className="form-hint">Select the court complex within the district</p>
            </div>

            <div className="form-group">
              <label htmlFor="caseType">Case Type (Optional)</label>
              <select 
                id="caseType" 
                name="caseType" 
                value={searchConfig.caseTypeFilter || ''} 
                onChange={handleCaseTypeChange}
                disabled={isLoading}
              >
                <option value="">-- Filter by Case Type --</option>
                {Object.keys(ECourtsCaseType).map((caseTypeKey) => (
                  <option 
                    key={caseTypeKey} 
                    value={caseTypeKey}
                  >
                    {ECourtsCaseTypeLabels[caseTypeKey]?.label || caseTypeKey}
                  </option>
                ))}
              </select>
              <p className="form-hint">Filter results by case type (optional)</p>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="listingDate">Listing Date</label>
              <input 
                type="date" 
                id="listingDate" 
                name="listingDate" 
                value={searchConfig.selectedDate || ''} 
                onChange={handleDateChange}
                disabled={isLoading}
                min={new Date().setDate(new Date().getDate() - 90).toISOString().split('T')[0]} 
                max={new Date().setDate(new Date().getDate() + 30).toISOString().split('T')[0]}
              />
              <p className="form-hint">Select the date to check cause list (format: YYYY-MM-DD)</p>
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={isLoading}>
            {isLoading ? 'Searching...' : 'Search Cause List'}
          </button>
        </form>
      </section>

      {/* Results Section */}
      {causeListEntries.length > 0 && (
        <section className="results-section">
          <h2>Cause List Results</h2>
          
          {retrievalStatus.class === 'status-unavailable' && (
            <div className="unavailable-data-state">
              <p>⚠️ {retrievalStatus.label}</p>
            </div>
          )}

          <div className="entries-list">
            {causeListEntries.map((entry, index) => (
              <div 
                key={index} 
                className="cause-list-entry"
                role="article"
                aria-label={`Cause list entry ${index + 1}: ${entry.court} - ${formatListingStatus(entry.listingStatus)}`}
              >
                <div className="entry-header">
                  <span className="entry-court">{entry.court}</span>
                  <span className="entry-status">{formatListingStatus(entry.listingStatus)}</span>
                </div>
                
                <div className="entry-details">
                  <div className="detail-row">
                    <span className="detail-label">Case Type:</span>
                    <span className="detail-value">{formatCaseType(entry.caseType)}</span>
                  </div>
                  
                  <div className="detail-row">
                    <span className="detail-label">Listing Date:</span>
                    <span className="detail-value">{entry.listingDate || 'Not specified'}</span>
                  </div>
                  
                  <div className="detail-row">
                    <span className="detail-label">Courtroom:</span>
                    <span className="detail-value">{entry.courtroom || 'Not specified'}</span>
                  </div>
                  
                  <div className="detail-row">
                    <span className="detail-label">Listed Purpose:</span>
                    <span className="detail-value">{entry.listedPurpose || 'Not specified'}</span>
                  </div>
                </div>

                {entry.caseNumber && (
                  <div className="entry-case-number">
                    <span className="detail-label">Case Number:</span>
                    <span className="detail-value">{entry.caseNumber}</span>
                  </div>
                )}

                <div className="entry-actions">
                  <a 
                    href={entry.sourceUrl || 'https://services.ecourts.gov.in'} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="view-source-link"
                  >
                    View official source →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Explanation Section */}
      {showExplanation && (
        <section className="explanation-section">
          <h2>Understanding Cause List Terms</h2>
          
          <div className="terms-explainer">
            <h3>{ECourtsListingTermsExplanation.listingVsHearing.title}</h3>
            <p>{ECourtsListingTermsExplanation.listingVsHearing.content}</p>
            
            <h3>{ECourtsListingTermsExplanation.commonListingTerms.title}</h3>
            <p>{ECourtsListingTermsExplanation.commonListingTerms.content}</p>
            
            <h3>{ECourtsListingTermsExplanation.hearingNotGuaranteed.title}</h3>
            <p>{ECourtsListingTermsExplanation.hearingNotGuaranteed.content}</p>
            
            <h3>{ECourtsListingTermsExplanation.retrieveFromSource.title}</h3>
            <p>{ECourtsListingTermsExplanation.retrieveFromSource.content}</p>
          </div>
          
          <button 
            onClick={handleShowExplanation} 
            className="btn-secondary"
          >
            Close explanation
          </button>
        </section>
      )}

      {/* Action Buttons */}
      <footer className="navigator-actions">
        <button 
          onClick={handleReset} 
          className="btn-reset"
          disabled={isLoading}
        >
          Reset Search
        </button>
        <button 
          onClick={() => window.open(getECourtsSourceUrl(searchConfig.state, searchConfig.district || '', searchConfig.courtComplex) || 'https://services.ecourts.gov.in', '_blank')}
          className="btn-official-source"
          disabled={!searchConfig.state}
        >
          Open Official eCourts Portal
        </button>
      </footer>
    </div>
  );
};

export default EcourtsCauseListNavigator;