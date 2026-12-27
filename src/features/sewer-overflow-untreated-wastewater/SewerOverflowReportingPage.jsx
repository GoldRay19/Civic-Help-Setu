import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDownSAlt,
  CheckCircle,
  Clock,
  Copy,
  Edit,
  ExternalLink,
  Filter,
  Info,
  LuSearch,
  Minimize2,
  PlusCircle,
  RefreshCw,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import { useOptionalAuth } from '../context/AuthContext';
import useReducedMotion from '../hooks/useReducedMotion';
import {
  adaptReportRecord,
  adaptBatchFromExtract,
  validateRecord,
  buildHealthSummary,
  buildTraceabilityReport,
  computeSourceFreshness,
  computeSearchRank,
  applyFilters,
  getFilterOptions,
  generateReportSummary,
  buildLowBandwidthBrief,
  HEALTH_STATUSES,
  HEALTH_STATUS_LABELS,
  OVERFLOW_CATEGORY_TYPES,
  OVERFLOW_CATEGORY_LABELS,
  RESPONSIBILITY_LEVELS,
  RESPONSIBILITY_LEVEL_LABELS,
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  RETRIEVAL_STATUSES,
  REPORT_STATUS_TYPES,
  REPORT_STATUS_LABELS,
  ROLES,
  ROLE_LABELS,
  SCHEMA_VERSION,
  SUPPORTED_LEGACY_VERSIONS,
  buildJurisdictionKey,
} from './schemas.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';
import './sewer-overflow-reporting.css';

const INITIAL_FILTERS = {
  query: '',
  jurisdictionKey: 'all',
  category: 'all',
  status: 'all',
  healthStatus: 'all',
  responsibilityLevel: 'all',
  dataLayer: 'all',
};

const TABS = [
  { id: 'reports', label: 'Reports' },
  { id: 'submit', label: 'Submit Report' },
  { id: 'sources', label: 'Sources & Provenance' },
  { id: 'filters', label: 'Filters' },
];

function renderSafeUrl(url, label) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return <span>Source URL unavailable</span>;
  }
  return (
    <a className="sowlp-link" href={url} target="_blank" rel="noopener noreferrer">
      {label || url}
    </a>
  );
}

function formatDateDisplay(isoDate) {
  if (!isoDate) return 'Not disclosed';
  try {
    return new Date(isoDate).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function buildJurisdictionKeyStr(state, district, ulb) {
  return buildJurisdictionKey(state, district, ulb);
}

export default function SewerOverflowReportingPage({
  initialRecords = [],
  initialRole = ROLES.PUBLIC_VIEWER,
} = {}) {
  const { t, isPlainLanguage, togglePlainLanguage } = useLanguage();
  const network = useNetwork();
  const auth = useOptionalAuth();
  const [reducedMotion] = useReducedMotion();
  const isOnline = network.isOnline;

  const actorId = auth?.user?.id || 'guest';

  // State: records and their original (unfiltered) copy
  const [state, setState] = useState(() => {
    const stored = loadExplorerState({ records: initialRecords, filters: INITIAL_FILTERS });
    return stored;
  });

  const [allRecords, setAllRecords] = useState(initialRecords);
  const [filters, setFilters] = useState({ ...INITIAL_FILTERS });

  // Persist state on change
  useEffect(() => {
    saveExplorerState(state);
  }, [state]);

  // Derive filtered/sorted graph from current records + filters
  const graph = useMemo(() => {
    // Apply filters to all records
    const filtered = applyFilters(allRecords, filters);
    // Sort by search rank (deterministic)
    return sortBySearchRank(filtered, { phrase: filters.query }, filters.jurisdictionKey !== 'all' ? filters.jurisdictionKey : undefined);
  }, [allRecords, filters]);

  // Filter options for UI populate
  const filterOptions = useMemo(() => getFilterOptions(allRecords), [allRecords]);

  // Tab state
  const [activeTab, setActiveTab] = useState('reports');

  // Form state for submit tab
  const [submitForm, setSubmitForm] = useState({
    state: '',
    district: '',
    ulb: '',
    overflowCategory: '',
    responsibilityLevel: '',
    healthRiskLevel: '',
    reportTitle: '',
    description: '',
    overflowDate: '',
    reportedDate: '',
    evidenceFiles: [],
    submissionChannel: 'online_portal',
    sourceUrl: '',
    sourceName: '',
  });

  const [submitErrors, setSubmitErrors] = useState({});
  const [submissionStatus, setSubmissionStatus] = useState('idle');

  // ===== REPORTS TAB =====
  if (activeTab === 'reports') {
    return renderReportsTab({ graph, filterOptions, t, isOnline, reducedMotion });
  }

  // ===== SUBMIT TAB =====
  if (activeTab === 'submit') {
    return renderSubmitTab({ setSubmitErrors, submitForm, setSubmitForm, submitStatus, t });
  }

  // ===== SOURCES TAB =====
  if (activeTab === 'sources') {
    return renderSourcesTab({ graph, filterOptions, t });
  }

  // ===== FILTERS TAB =====
  if (activeTab === 'filters') {
    return renderFiltersTab({ filterOptions, t, setFilters });
  }

  return null;
}

/**
 * Reports tab: displays the list of sewer overflow reports with filtering and search.
 */
function renderReportsTab({ graph, filterOptions, t, isOnline, reducedMotion }) {
  const [statusMessage, setStatusMessage] = useState('');

  // Empty state
  if (graph.length === 0 && Object.keys(filters).some(k => filters[k] || filters[k] === '')) {
    return (
      <div className="sowlp-empty-state">
        <Info size={48} className="sowlp-icon" aria-hidden="true" />
        <h3>{t('noReportsFound') || 'No reports found'}</h3>
        <p>{t('tryAdjustingFilters') || 'Try adjusting the filters above to explore reports.'}</p>
        {isOnline === false && (
          <p>{t('offlineNotice') || 'Some data may be unavailable while offline.'}</p>
        )}
      </div>
    );
  }

  // Loading state (if allRecords not yet loaded)
  if (allRecords.length === 0 && !isOnline) {
    return (
      <div className="sowlp-loading-state">
        <div className="sowlp-spinner" aria-label={t('loadingData') || 'Loading data'} />
        <p>{t('loadingData') || 'Loading data...'}</p>
      </div>
    );
  }

  return (
    <section className="sowlp-reports-section">
      <header className="sowlp-section-header">
        <h2>{t('sewerOverflowReports') || 'Sewer Overflow Reports'}</h2>
        <p className="sowlp-section-subtitle">
          {t('reportsSubtitle') || 'Publicly reported sewer overflow and untreated wastewater incidents'}
        </p>
      </header>

      <div className="sowlp-toolbar">
        <Search className="sowlp-toolbar-search" size={16} aria-label={t('searchReports') || 'Search reports' } />
        <Filter className="sowlp-toolbar-filter" size={16} aria-label={t('filterReports') || 'Filter reports' } />
        {isOnline === false && (
          <span className="sowlp-online-badge">
            {t('offlineMode') || 'Offline Mode'}
          </span>
        )}
      </div>

      <div className="sowlp-records-list">
        {graph.length === 0 ? (
          <div className="sowlp-no-data">
            <p>{t('noReportsAvailable') || 'No reports match your current filters.'}</p>
          </div>
        ) : (
          graph.map((record, idx) => (
            <div
              key={record.id}
              className="sowlp-record-item"
              role="article"
              aria-labelledby={`record-title-${record.id}`}
            >
              <div className="sowlp-record-header">
                <h3 id={`record-title-${record.id}`} className="sowlp-record-title">
                  {record.reportTitle || 'Untitled Sewer Overflow Report'}
                </h3>
                <span className="sowlp-record-status">
                  {HEALTH_STATUS_LABELS[record.reportStatus] || record.reportStatus || 'unknown'}
                </span>
              </div>

              <div className="sowlp-record-meta">
                <span className="sowlp-meta-item">
                  <strong>{t('location') || 'Location'}:</strong> {record.jurisdictionKey || 'Unknown'}
                </span>
                <span className="sowlp-meta-item">
                  <strong>{t('category') || 'Category'}:</strong> {
                    record.overflowCategory
                      ? (OVERFLOW_CATEGORY_LABELS[record.overflowCategory] || record.overflowCategory)
                      : 'Not specified'
                  }
                </span>
                <span className="sowlp-meta-item">
                  <strong>{t('responsibility') || 'Responsibility'}:</strong> {
                    record.responsibilityLevel
                      ? (RESPONSIBILITY_LEVEL_LABELS[record.responsibilityLevel] || record.responsibilityLevel)
                      : 'Not specified'
                  }
                </span>
              </div>

              <div className="sowlp-record-action">
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => {
                    // Navigate to record detail or open summary
                    window.open(`/sewer-overflow/${record.id}`, '_blank');
                  }}
                >
                  {t('viewDetails') || 'View Details'}
                </Button>
                <Button
                  variant="link"
                  size="small"
                  onClick={() => {
                    // Generate and copy summary
                    const summary = generateReportSummary(record);
                    navigator.clipboard
                      .writeText(summary.summaryText)
                      .then(() => {
                        setStatusMessage(t('summaryCopied') || 'Summary copied to clipboard');
                        setStatusMessage('');
                        setTimeout(() => setStatusMessage(''), 3000);
                      })
                      .catch(() => {
                        setStatusMessage(t('copyFailed') || 'Failed to copy summary');
                        setStatusMessage('');
                        setTimeout(() => setStatusMessage(''), 3000);
                      });
                  }}
                >
                  {t('copySummary') || 'Copy Summary'}
                </Button>
              </div>

              <div className="sowlp-record-health">
                <strong>{t('riskLevel') || 'Risk Level'}</strong> {
                  record.healthRiskLevel
                    ? (HEALTH_RISK_LABELS[record.healthRiskLevel] || record.healthRiskLevel)
                    : 'Not specified'
                }
                {reducedMotion && (
                  <span className="sowlp-reduced-motion-badge">
                    {t('reducedMotion') || 'Low motion mode'}
                  </span>
                )}
              </div>

              <div className="sowlp-record-provenance">
                <ProvenanceInspector record={record} claimLabel={t('source') || 'Source'} />
              </div>
            </div>
          ))
        )}
      </div>

      <div className="sowlp-status-banner">
        {statusMessage && <p className="sowlp-banner-text">{statusMessage}</p>}
      </div>
    </section>
  );
}

/**
 * Submit Report tab: form for users to submit a new sewer overflow report.
 */
function renderSubmitTab({ setSubmitErrors, submitForm, setSubmitForm, submitStatus, t }) {
  const handleInputChange = e => {
    const { name, value, type, files } = e.target;
    setSubmitForm(prev => ({
      ...prev,
      [name]:
        type === 'files'
          ? Array.from(files || [])
          : value !== undefined && value !== null
          ? String(value)
          : prev[name],
    }));
  };

  const handleFileChange = e => {
    const files = Array.from(e.target.files || []);
    setSubmitForm(prev => ({
      ...prev,
      evidenceFiles: files.map(f => ({
        fileType: 'image', // default; could infer from mimeType
        fileUrl: URL.createObjectURL(f),
        originalFilename: f.name,
        uploadTimestamp: new Date().toISOString(),
        description: '',
      })),
    }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setSubmitErrors({});
    setSubmissionStatus('submitting');

    // Validate the form data
    const reportData = {
      ...submitForm,
      entityType: 'sewer_overflow_report',
      schemaVersion: SCHEMA_VERSION,
      id: `sew-report-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const validation = validateRecord(reportData);
    if (!validation.ok) {
      setSubmitErrors(validation.errors);
      setSubmissionStatus('error');
      return;
    }

    // Adapt the record using the ingestion adapter
    try {
      const adapted = adaptReportRecord(reportData);
      const newRecord = adapted.record;

      // In a real implementation, this would persist to a backend
      // For now, we'll just update local state and show success
      setSubmissionStatus('success');
      setSubmitForm({
        state: '',
        district: '',
        ulb: '',
        overflowCategory: '',
        responsibilityLevel: '',
        healthRiskLevel: '',
        reportTitle: '',
        description: '',
        overflowDate: '',
        reportedDate: '',
        evidenceFiles: [],
        submissionChannel: 'online_portal',
        sourceUrl: '',
        sourceName: '',
      });

      setStatusMessage(t('reportSubmitted') || 'Report submitted successfully');
    } catch (err) {
      setSubmitErrors([t('submissionError') || 'Error submitting report: ' + err.message]);
      setSubmissionStatus('error');
    }
  };

  // Field-level validation helpers
  const validateForm = () => {
    const errors = {};
    if (!submitForm.state) errors.state = t('fieldRequired') || 'State is required';
    if (!submitForm.district) errors.district = t('fieldRequired') || 'District is required';
    if (!submitForm.overflowCategory) errors.overflowCategory = t('fieldRequired') || 'Overflow category is required';
    if (!submitForm.reportTitle) errors.reportTitle = t('fieldRequired') || 'Report title is required';
    return errors;
  };

  return (
    <section className="sowlp-submit-section">
      <header className="sowlp-section-header">
        <h2>{t('submitReport') || 'Submit a Sewer Overflow Report'}</h2>
        <p className="sowlp-section-subtitle">
          {t('submitSubtitle') || 'Help us document sewage overflow incidents to improve public awareness and accountability'}
        </p>
      </header>

      {submitStatus === 'submitting' && (
        <p>{t('submittingReport') || 'Submitting report...'}</p>
      )}

      {submitStatus === 'success' && (
        <div className="sowlp-success-banner">
          {t('reportSubmittedSuccess') || 'Your report has been submitted successfully.'}
          <button
            onClick={() => setSubmissionStatus('idle')}
            className="sowlp-close-button"
          >
            {t('close') || 'Close'}
          </button>
        </div>
      )}

      {submitStatus === 'error' && (
        <div className="sowlp-error-banner">
          {t('submissionFailed') || 'Failed to submit report. Please try again.'}
          <button onClick={() => setSubmissionStatus('idle')} className="sowlp-close-button">
            {t('close') || 'Close'}
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="sowlp-form-group">
          <label htmlFor="state">{t('state') || 'State'}: <span className="sowlp-required">*</span></label>
          <input
            id="state"
            name="state"
            type="text"
            value={submitForm.state}
            onChange={handleInputChange}
            placeholder="e.g., Maharashtra"
            required
          />
          {submitErrors?.state && <p className="sowlp-error-text">{submitErrors.state}</p>}
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="district">{t('district') || 'District'}: <span className="sowlp-required">*</span></label>
          <input
            id="district"
            name="district"
            type="text"
            value={submitForm.district}
            onChange={handleInputChange}
            placeholder="e.g., Pune district"
            required
          />
          {submitErrors?.district && <p className="sowlp-error-text">{submitErrors.district}</p>}
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="ulb">{t('localBody') || 'Municipal Corporation / ULB'}: <span className="sowlp-optional">(optional)</span></label>
          <input
            id="ulb"
            name="ulb"
            type="text"
            value={submitForm.ulb}
            onChange={handleInputChange}
            placeholder="e.g., Pune Municipal Corporation"
          />
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="overflowCategory">{t('overflowCategory') || 'Overflow Category'}: <span className="sowlp-required">*</span></label>
          <select
            id="overflowCategory"
            name="overflowCategory"
            value={submitForm.overflowCategory}
            onChange={handleInputChange}
            required
          >
            <option value="" disabled>{t('selectCategory') || 'Select category'}</option>
            {OVERFLOW_CATEGORY_TYPES.map(cat => (
              <option key={cat} value={cat}>
                {OVERFLOW_CATEGORY_LABELS[cat] || cat}
              </option>
            ))}
          </select>
          {submitErrors?.overflowCategory && <p className="sowlp-error-text">{submitErrors.overflowCategory}</p>}
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="responsibilityLevel">{t('responsibilityLevel') || 'Responsibility Level'}: <span className="sowlp-required">*</span></label>
          <select
            id="responsibilityLevel"
            name="responsibilityLevel"
            value={submitForm.responsibilityLevel}
            onChange={handleInputChange}
            required
          >
            <option value="" disabled>{t('selectLevel') || 'Select level'}</option>
            {RESPONSIBILITY_LEVELS.map(level => (
              <option key={level} value={level}>
                {RESPONSIBILITY_LEVEL_LABELS[level] || level}
              </option>
            ))}
          </select>
          {submitErrors?.responsibilityLevel && <p className="sowlp-error-text">{submitErrors.responsibilityLevel}</p>}
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="healthRiskLevel">{t('healthRiskLevel') || 'Health Risk Level'}:</label>
          <select
            id="healthRiskLevel"
            name="healthRiskLevel"
            value={submitForm.healthRiskLevel}
            onChange={handleInputChange}
          >
            <option value="" disabled>{t('selectRiskLevel') || 'Select risk level'}</option>
            {HEALTH_RISK_LEVELS.map(level => (
              <option key={level} value={level}>
                {HEALTH_RISK_LABELS[level] || level}
              </option>
            ))}
          </select>
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="reportTitle">{t('reportTitle') || 'Report Title'}: <span className="sowlp-required">*</span></label>
          <input
            id="reportTitle"
            name="reportTitle"
            type="text"
            value={submitForm.reportTitle}
            onChange={handleInputChange}
            placeholder="e.g., Sewage overflow at Main Street"
            required
          />
          {submitErrors?.reportTitle && <p className="sowlp-error-text">{submitErrors.reportTitle}</p>}
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="description">{t('description') || 'Description'}:</label>
          <textarea
            id="description"
            name="description"
            rows={3}
            value={submitForm.description}
            onChange={handleInputChange}
            placeholder={t('descriptionPlaceholder') || 'Describe the overflow incident, including time, location, and visible signs...'}
          />
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="overflowDate">{t('overflowDate') || 'Overflow Date'}:</label>
          <input
            id="overflowDate"
            name="overflowDate"
            type="date"
            value={submitForm.overflowDate}
            onChange={handleInputChange}
          />
        </div>

        <div className="sowlp-form-group">
          <label htmlFor="reportedDate">{t('reportedDate') || 'Date Reported'}:</label>
          <input
            id="reportedDate"
            name="reportedDate"
            type="date"
            value={submitForm.reportedDate}
            onChange={handleInputChange}
          />
        </div>

        <div className="sowlp-form-group">
          <label>{t('evidenceFiles') || 'Evidence Files'}: <span className="sowlp-optional">(optional)</span></label>
          <input
            type="file"
            multiple
            onChange={handleFileChange}
            accept="image/*,video/*,application/*,audio/*"
          />
          <small>{t('maxFileSize') || 'Supported: images, videos, documents. Max 10MB per file.'}</small>
        </div>

        <div className="sowlp-form-group">
          <label>{t('submissionChannel') || 'Submission Channel'}:</label>
          <select
            id="submissionChannel"
            name="submissionChannel"
            value={submitForm.submissionChannel}
            onChange={handleInputChange}
          >
            <option value="online_portal" disabled>{t('onlinePortal') || 'Online Portal'</option>}
            <option value="mobile_app">{t('mobileApp') || 'Mobile App'</option>}
            <option value="phone_hotline">{t('phoneHotline') || 'Phone Hotline'</option>}
            <option value="email">{t('email') || 'Email'</option>}
            <option value="mobile_sms">{t('sms') || 'SMS'</option>}
            <option value="in_person">{t('inPerson') || 'In Person'</option>}
          </select>
        </div>

        <div className="sowlp-form-group">
          <label>{t('sourceName') || 'Source Name'}: <span className="sowlp-optional">(optional)</span></label>
          <input
            id="sourceName"
            name="sourceName"
            type="text"
            value={submitForm.sourceName}
            onChange={handleInputChange}
            placeholder="e.g., Local resident, citizen observation"
          />
        </div>

        <div className="sowlp-form-group">
          <label>{t('sourceUrl') || 'Source URL'}: <span className="sowlp-optional">(optional)</span></label>
          <input
            id="sourceUrl"
            name="sourceUrl"
            type="url"
            value={submitForm.sourceUrl}
            onChange={handleInputChange}
            placeholder="e.g., https://municipalportal.example.gov/overflow-reports"
          />
        </div>

        <button type="submit" className="sowlp-submit-button">
          {t('submit') || 'Submit Report'}
        </button>

        <p className="sowlp-submit-guidance">
          {t('submitGuidance') || '• Submitted reports undergo review before appearing publicly.• Your personal information is protected by default.• You will not receive a reference number unless an account is required.'}
        </p>
      </form>
    </section>
  );
}

/**
 * Sources tab: shows provenance and source health information.
 */
function renderSourcesTab({ graph, filterOptions, t }) {
  return (
    <section className="sowlp-sources-section">
      <header className="sowlp-section-header">
        <h2>{t('sourcesAndProvenance') || 'Sources & Provenance'}</h2>
        <p className="sowlp-section-subtitle">
          {t('sourceSubtitle') || 'Track the source, verification status, and freshness of each report'}
        </p>
      </header>

      <div className="sowlp-sources-list">
        {graph.length === 0 ? (
          <div className="sowlp-no-data">
            <p>{t('noSourcesAvailable') || 'No source data available with current filters.'}</p>
          </div>
        ) : (
          graph.map((record, idx) => (
            <div
              key={record.id}
              className="sowlp-source-item"
              role="region"
              aria-label={`Source for report ${record.id}: ${record.provenance?.sourceName || 'unknown'}`}
            >
              <div className="sowlp-source-header">
                <h3>{record.reportTitle || 'Untitled Report'}</h3>
                <span className="sowlp-source-status">
                  {HEALTH_STATUS_LABELS[record.provenance?.retrievalStatus] || 'unknown'}
                </span>
              </div>

              <div className="sowlp-source-provenance">
                <ProvenanceInspector record={record} claimLabel={t('source') || 'Source'} />
              </div>

              <div className="sowlp-source-freshness">
                <FreshnessBadge
                  status={computeSourceFreshness(record)}
                  t={t}
                />
              </div>

              <div className="sowlp-source-actions">
                <Button
                  variant="link"
                  size="small"
                  onClick={() => {
                    const summary = generateReportSummary(record);
                    navigator.clipboard
                      .writeText(summary.summaryText)
                      .then(() => {
                        setStatusMessage(t('summaryCopied') || 'Summary copied to clipboard');
                        setStatusMessage('');
                        setTimeout(() => setStatusMessage(''), 3000);
                      })
                      .catch(() => {
                        setStatusMessage(t('copyFailed') || 'Failed to copy summary');
                        setStatusMessage('');
                        setTimeout(() => setStatusMessage(''), 3000);
                      });
                  }}
                >
                  {t('copySummary') || 'Copy Summary'}
                </Button>
                <Button
                  variant="link"
                  size="small"
                  onClick={() => window.open(record.provenance?.sourceUrl || '', '_blank')}
                >
                  {t('viewSource') || 'View Source'}
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/**
 * Filters tab: allows users to configure and reset filters.
 */
function renderFiltersTab({ filterOptions, t, setFilters }) {
  const handleFilterChange = (e, filterKey) => {
    const { value } = e.target;
    setFilters(prev => ({
      ...prev,
      [filterKey]: filterKey === 'query' ? value : value.trim() || 'all',
    }));
  };

  const handleResetFilters = () => {
    setFilters({ ...INITIAL_FILTERS });
  };

  return (
    <section className="sowlp-filters-section">
      <header className="sowlp-section-header">
        <h2>{t('filterOptions') || 'Filter Options'}</h2>
        <p className="sowlp-section-subtitle">
          {t('filterSubtitle') || 'Combine filters to narrow down reports.'}
        </p>
      </header>

      <div className="sowlp-filters-form">
        <button
          onClick={handleResetFilters}
          className="sowlp-reset-button"
          aria-label={t('resetFilters') || 'Reset all filters'}
        >
          {t('reset') || 'Reset'}
        </button>

        <div className="sowlp-filter-row">
          <label>{t('query') || 'Search phrase'}: </label>
          <input
            type="text"
            value={filters.query}
            onChange={e => handleFilterChange(e, 'query')}
            placeholder="e.g., Pune, blockage, repeat incident..."
            aria-label={t('searchPlaceholder') || 'Search reports'}
          />
        </div>

        <div className="sowlp-filter-row">
          <label>{t('category') || 'Category'}: </label>
          <select
            value={filters.category}
            onChange={e => handleFilterChange(e, 'category')}
            aria-label={t('categoryFilter') || 'Filter by category'}
          >
            <option value="all">{t('all') || 'All'}</option>
            {OVERFLOW_CATEGORY_TYPES.map(cat => (
              <option key={cat} value={cat}>
                {OVERFLOW_CATEGORY_LABELS[cat] || cat}
              </option>
            ))}
          </select>
        </div>

        <div className="sowlp-filter-row">
          <label>{t('status') || 'Report Status'}: </label>
          <select
            value={filters.status}
            onChange={e => handleFilterChange(e, 'status')}
            aria-label={t('statusFilter') || 'Filter by report status'}
          >
            <option value="all">{t('all') || 'All'}</option>
            {REPORT_STATUS_TYPES.map(status => (
              <option key={status} value={status}>
                {REPORT_STATUS_LABELS[status] || status}
              </option>
            ))}
          </select>
        </div>

        <div className="sowlp-filter-row">
          <label>{t('healthStatus') || 'Health Status'}: </label>
          <select
            value={filters.healthStatus}
            onChange={e => handleFilterChange(e, 'healthStatus')}
            aria-label={t('healthStatusFilter') || 'Filter by health status'}
          >
            <option value="all">{t('all') || 'All'}</option>
            {Object.values(HEALTH_STATUSES).map(status => (
              <option key={status} value={status}>
                {HEALTH_STATUS_LABELS[status] || status}
              </option>
            ))}
          </select>
        </div>

        <div className="sowlp-filter-row">
          <label>{t('responsibilityLevel') || 'Responsibility Level'}: </label>
          <select
            value={filters.responsibilityLevel}
            onChange={e => handleFilterChange(e, 'responsibilityLevel')}
            aria-label={t('responsibilityLevelFilter') || 'Filter by responsibility level'}
          >
            <option value="all">{t('all') || 'All'}</option>
            {RESPONSIBILITY_LEVELS.map(level => (
              <option key={level} value={level}>
                {RESPONSIBILITY_LEVEL_LABELS[level] || level}
              </option>
            ))}
          </select>
        </div>

        <div className="sowlp-filter-row">
          <label>{t('dataLayer') || 'Data Layer'}: </label>
          <select
            value={filters.dataLayer}
            onChange={e => handleFilterChange(e, 'dataLayer')}
            aria-label={t('dataLayerFilter') || 'Filter by data layer'}
          >
            <option value="all">{t('all') || 'All'}</option>
            {Object.values(DATA_LAYERS).map(layer => (
              <option key={layer} value={layer}>
                {DATA_LAYER_LABELS[layer] || layer}
              </option>
            ))}
          </select>
        </div>

        <div className="sowlp-filter-row">
          <label>{t('jurisdiction') || 'Jurisdiction Key'}: </label>
          <input
            type="text"
            value={filters.jurisdictionKey || ''}
            onChange={e => handleFilterChange(e, 'jurisdictionKey')}
            placeholder="state::district::ulb (e.g., maharashtra::pune::pune-municipal-corporation)"
            aria-label={t('jurisdictionFilter') || 'Filter by jurisdiction'}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Provenance Inspector component: shows source metadata for a record.
 */
function ProvenanceInspector({ record, claimLabel }) {
  const [expanded, setExpanded] = useState(false);
  if (!record?.provenance) return null;
  const prov = record.provenance;

  return (
    <div className="sowlp-provenance-box">
      <div
        className="sowlp-inline-actions"
        style={{ justifyContent: 'space-between' }}
        aria-expanded={expanded}
        role="button"
        onClick={() => setExpanded(v => !v)}
      >
        <span>
          <strong>{t('source') || 'Source'}:</strong> {renderSafeUrl(prov.sourceUrl, prov.sourceName || prov.sourceUrl)}{' '}
          · <strong>{t('lastVerified') || 'Last Verified'}:</strong> {formatDateDisplay(prov.lastVerifiedDate)} ·{' '}
          <strong>{t('version') || 'Version'}:</strong> {prov.documentVersion || '1.0.0'}
        </span>
        <button
          type="button"
          className="sowlp-btn sowlp-btn-sm"
          aria-label={expanded ? `Hide ${claimLabel} source` : `Inspect ${claimLabel} source`}
        >
          {expanded ? `Hide ${claimLabel}` : `Inspect ${claimLabel}`}</button>
      </div>
      {expanded && (
        <div style={{ marginTop: '0.45rem' }}>
          <div>
            <strong>{t('recordId') || 'Record ID'}:</strong> <code>{record.id}</code> · <strong>{t('dataLayer') || 'Data Layer'}:</strong>{' '}
            {DATA_LAYER_LABELS[record.dataLayer] || record.dataLayer} ·{' '}
            <strong>{t('retrievalStatus') || 'Retrieval Status'}:</strong> {prov.retrievalStatus}
          </div>
          <div>
            <strong>{t('published') || 'Published'}:</strong> {formatDateDisplay(prov.publishedAt)} ·{' '}
            <strong>{t('retrieved') || 'Retrieved'}:</strong> {formatDateDisplay(prov.retrievedAt)} ·{' '}
            <strong>{t('effectiveWindow') || 'Effective Window'}:</strong> {formatDateRecordEffectiveWindow(record)}</div>
          <div className="sowlp-mono">
            <strong>{t('checksum') || 'Checksum'}:</strong>{' '}
            {prov.checksum || prov.checksumUnavailableReason || 'Unavailable'}
          </div>
          {prov.supersedesRecordId && (
            <div>
              <strong>{t('supersedes') || 'Supersedes'}:</strong> <code>{prov.supersedesRecordId}</code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function formatDateRecordEffectiveWindow(record) {
  if (!record.effectiveFrom && !record.effectiveTo) return 'Active';
  const from = record.effectiveFrom ? formatDateDisplay(record.effectiveFrom) : 'unknown';
  const to = record.effectiveTo ? formatDateDisplay(record.effectiveTo) : 'Active';
  return `${from} → ${to}`;
}

/**
 * Freshness Badge component: visual indicator of source freshness.
 */
function FreshnessBadge({ status, t }) {
  const labels = {
    [HEALTH_STATUSES.CURRENT]: t('current') || 'Current',
    [HEALTH_STATUSES.REVIEW_DUE_SOON]: t('reviewDueSoon') || 'Review Due Soon',
    [HEALTH_STATUSES.STALE]: t('stale') || 'Stale (>90 days)',
    [HEALTH_STATUSES.UNAVAILABLE]: t('unavailable') || 'Unavailable / Withdrawn',
    [HEALTH_STATUSES.MISSING_PROVENANCE]: t('missingProvenance') || 'Missing Provenance',
  };

  const colors = {
    [HEALTH_STATUSES.CURRENT]: 'current',
    [HEALTH_STATUSES.REVIEW_DUE_SOON]: 'review-due-soon',
    [HEALTH_STATUSES.STALE]: 'stale',
    [HEALTH_STATUSES.UNAVAILABLE]: 'unavailable',
    [HEALTH_STATUSES.MISSING_PROVENANCE]: 'missing',
  };

  return (
    <span className={`sowlp-freshness-badge sowlp-freshness-${colors[status]}`}>
      {labels[status]}
    </span>
  );
}
