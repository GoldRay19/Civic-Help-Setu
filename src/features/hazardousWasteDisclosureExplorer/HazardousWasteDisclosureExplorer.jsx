import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORIZATION_CATEGORIES,
  CATALOG_REFERENCE_DATE,
  CORRECTION_ISSUE_TYPES,
  CORRECTION_RECIPIENTS,
  DISCLOSURE_RECORDS,
  DISCLOSURE_VS_COMPLIANCE_MATRIX,
  DISCLOSURE_VS_COMPLIANCE_RULE,
  EMERGENCY_CALLOUT,
  JURISDICTION_CONTACTS,
  MISSING_RECORD_LABEL,
  RECORD_TERMINOLOGY,
  STATUTORY_FRAMEWORK,
  VERIFICATION_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  DISCLOSURE_STATUS_LABELS,
  FRESHNESS_LABELS,
  buildCorrectionReportText,
  buildVerificationEnquiryText,
  exportRecordsToCsv,
  filterDisclosureRecords,
  resolveDisclosureRecord,
  resolveJurisdictionContact,
  validateCorrectionReport,
} from './explorerEngine.js';
import { loadExplorerState, saveExplorerState } from './storage.js';
import './explorer.css';

const TABS = [
  { key: 'explorer', label: 'Disclosure Records & Contacts' },
  { key: 'rules', label: 'Official Rules & Terminology' },
  { key: 'boundary', label: 'Disclosed vs. On-Site Compliance' },
  { key: 'correction', label: 'Report Broken / Inconsistent Record' },
];

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderFreshnessBadgeClass(status) {
  if (status === 'fresh') return 'hwde-badge hwde-badge-fresh';
  if (status === 'aging') return 'hwde-badge hwde-badge-aging';
  return 'hwde-badge hwde-badge-stale';
}

export default function HazardousWasteDisclosureExplorer() {
  const [activeTab, setActiveTab] = useState('explorer');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRecordId, setSelectedRecordId] = useState(DISCLOSURE_RECORDS[0].id);
  const [announcement, setAnnouncement] = useState('');

  // Local-only workspace progress (checklist, observation notes, local correction drafts).
  const initialLoaded = useMemo(() => loadExplorerState('workspace').state || {}, []);
  const [checkedIds, setCheckedIds] = useState(() =>
    Array.isArray(initialLoaded.checkedIds) ? initialLoaded.checkedIds : [],
  );
  const [verificationNotes, setVerificationNotes] = useState(() =>
    typeof initialLoaded.verificationNotes === 'string' ? initialLoaded.verificationNotes : '',
  );
  const [correctionDrafts, setCorrectionDrafts] = useState(() =>
    Array.isArray(initialLoaded.correctionDrafts) ? initialLoaded.correctionDrafts : [],
  );
  const [hasUserMutatedState, setHasUserMutatedState] = useState(false);

  // Correction / broken-link form state
  const [corrIssueType, setCorrIssueType] = useState('broken_link');
  const [corrJurisdictionId, setCorrJurisdictionId] = useState('central_cpcb');
  const [corrTargetRef, setCorrTargetRef] = useState('');
  const [corrSourceUrl, setCorrSourceUrl] = useState('');
  const [corrRecipientId, setCorrRecipientId] = useState('spcb_hw_cell');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrFeedback, setCorrFeedback] = useState({ errors: [], success: '' });

  const tabRefs = useRef([]);

  useEffect(() => {
    if (!hasUserMutatedState) return;
    saveExplorerState('workspace', {
      checkedIds,
      verificationNotes,
      correctionDrafts,
    });
  }, [hasUserMutatedState, checkedIds, verificationNotes, correctionDrafts]);

  const resolvedRecords = useMemo(
    () => DISCLOSURE_RECORDS.map((raw) => resolveDisclosureRecord(raw, CATALOG_REFERENCE_DATE)),
    [],
  );

  const filteredRecords = useMemo(
    () =>
      filterDisclosureRecords(resolvedRecords, {
        jurisdictionId: jurisdictionFilter,
        category: categoryFilter,
        status: statusFilter,
        freshness: freshnessFilter,
        provenanceType: provenanceFilter,
        query: searchQuery,
      }),
    [
      resolvedRecords,
      jurisdictionFilter,
      categoryFilter,
      statusFilter,
      freshnessFilter,
      provenanceFilter,
      searchQuery,
    ],
  );

  const currentRecord = useMemo(
    () =>
      filteredRecords.find((rec) => rec.id === selectedRecordId) ||
      filteredRecords[0] ||
      resolvedRecords[0],
    [filteredRecords, selectedRecordId, resolvedRecords],
  );

  const activeJurisdictionContact = useMemo(() => {
    const targetJurisdiction =
      jurisdictionFilter !== 'all' ? jurisdictionFilter : currentRecord?.jurisdictionId;
    return resolveJurisdictionContact(targetJurisdiction);
  }, [jurisdictionFilter, currentRecord]);

  const filteredDirectoryContacts = useMemo(() => {
    if (jurisdictionFilter === 'all') return JURISDICTION_CONTACTS;
    return JURISDICTION_CONTACTS.filter((j) => j.id === jurisdictionFilter);
  }, [jurisdictionFilter]);

  const handleTabKeyDown = (event, idx) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIdx =
      event.key === 'ArrowRight'
        ? (idx + 1) % TABS.length
        : (idx - 1 + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIdx].key);
    tabRefs.current[nextIdx]?.focus();
  };

  const resetFilters = () => {
    setJurisdictionFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setFreshnessFilter('all');
    setProvenanceFilter('all');
    setSearchQuery('');
    setAnnouncement('All disclosure filters reset.');
  };

  const toggleChecklist = (id) => {
    setHasUserMutatedState(true);
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const openCorrectionForRecord = (record) => {
    setCorrJurisdictionId(record.jurisdictionId || 'central_cpcb');
    setCorrTargetRef(`${record.facilityName} (${record.docketDisplay || record.id})`);
    setCorrIssueType(record.linkStatus === 'broken' ? 'broken_link' : 'annual_return_mismatch');
    setCorrSourceUrl(record.safeSourceUrl || '');
    setCorrFeedback({ errors: [], success: '' });
    setActiveTab('correction');
    setAnnouncement(`Prepared correction route for ${record.id}.`);
  };

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    const validation = validateCorrectionReport({
      issueType: corrIssueType,
      jurisdictionId: corrJurisdictionId,
      targetRecordRef: corrTargetRef,
      sourceUrl: corrSourceUrl,
      recipientId: corrRecipientId,
      summary: corrSummary,
    });

    if (!validation.valid) {
      setCorrFeedback({ errors: validation.errors, success: '' });
      return;
    }

    setHasUserMutatedState(true);
    setCorrectionDrafts((prev) => [validation.sanitizedReport, ...prev]);
    setCorrFeedback({
      errors: [],
      success: `Saved sanitized local correction draft (${validation.sanitizedReport.id}) routed for ${validation.routingInfo.jurisdiction.authorityName}. Nothing was transmitted externally.`,
    });
    setCorrSummary('');
    setAnnouncement('Local correction draft saved.');
  };

  const selectedCorrectionJurisdiction = useMemo(
    () => resolveJurisdictionContact(corrJurisdictionId),
    [corrJurisdictionId],
  );

  return (
    <section className="hwde-page" aria-labelledby="hwde-page-title">
      <Link className="hwde-breadcrumb" to="/learn">
        ← Back to Learn tools
      </Link>

      <header className="hwde-header">
        <span className="hwde-kicker">
          Civic Disclosure Guide · HOWM Rules, 2016 · Catalog Reference {CATALOG_REFERENCE_DATE}
        </span>
        <h1 id="hwde-page-title">
          Industrial Hazardous-Waste Authorization &amp; Annual-Return Disclosure Explorer
        </h1>
        <p className="hwde-subtitle">
          Locate published hazardous-waste authorizations (Form 2), Form 4 annual returns, and
          SPCB/CPCB regulatory contact points; check source dates by jurisdiction; distinguish
          paper disclosures from actual on-site compliance; and prepare neutral correction or
          broken-link reports.
        </p>
      </header>

      <div className="hwde-emergency-banner" role="region" aria-label="Emergency safety warning">
        <strong>{EMERGENCY_CALLOUT.title}</strong>
        <p>
          Numbers: {EMERGENCY_CALLOUT.numbers.join(' · ')}. {EMERGENCY_CALLOUT.instruction}
        </p>
      </div>

      <div className="hwde-guardrail-banner" role="note">
        <strong>Disclosed Records Are Not On-Site Compliance Proof:</strong>{' '}
        {DISCLOSURE_VS_COMPLIANCE_RULE}
      </div>

      <div className="hwde-tablist" role="tablist" aria-label="Hazardous waste explorer sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.key}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`hwde-tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls={`hwde-panel-${tab.key}`}
            tabIndex={activeTab === tab.key ? 0 : -1}
            className="hwde-tab"
            onClick={() => setActiveTab(tab.key)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <p className="hwde-muted" role="status" aria-live="polite">
        {announcement ? `${announcement} ` : ''}
        {`Showing ${filteredRecords.length} of ${resolvedRecords.length} catalog entries (reference date ${CATALOG_REFERENCE_DATE}).`}
      </p>

      {activeTab === 'explorer' && (
        <div
          id="hwde-panel-explorer"
          role="tabpanel"
          aria-labelledby="hwde-tab-explorer"
        >
          <div className="hwde-filters" aria-label="Filter public disclosure records">
            <label className="hwde-field">
              Jurisdiction / SPCB
              <select
                className="hwde-select"
                value={jurisdictionFilter}
                onChange={(e) => setJurisdictionFilter(e.target.value)}
              >
                <option value="all">All jurisdictions</option>
                {JURISDICTION_CONTACTS.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="hwde-field">
              Authorization Category
              <select
                className="hwde-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All categories</option>
                {AUTHORIZATION_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="hwde-field">
              Disclosure Status
              <select
                className="hwde-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                {Object.entries(DISCLOSURE_STATUS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="hwde-field">
              Source Verification Freshness
              <select
                className="hwde-select"
                value={freshnessFilter}
                onChange={(e) => setFreshnessFilter(e.target.value)}
              >
                <option value="all">All source ages</option>
                {Object.entries(FRESHNESS_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="hwde-field">
              Record Origin
              <select
                className="hwde-select"
                value={provenanceFilter}
                onChange={(e) => setProvenanceFilter(e.target.value)}
              >
                <option value="all">Official references + illustrative demos</option>
                <option value="official_portal_reference">Official portal references only</option>
                <option value="illustrative_workflow_demo">Illustrative workflow demos only</option>
              </select>
            </label>

            <label className="hwde-field">
              Search facility, docket, or Schedule code
              <input
                type="search"
                className="hwde-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. MPCB, 12.1, TSDF, Form 4"
              />
            </label>

            <div className="hwde-filter-actions">
              <button type="button" className="hwde-btn" onClick={resetFilters}>
                Reset filters
              </button>
              <button
                type="button"
                className="hwde-btn"
                onClick={() => {
                  const csv = exportRecordsToCsv(filteredRecords);
                  downloadTextFile(
                    'hazardous-waste-disclosures.csv',
                    csv,
                    'text/csv;charset=utf-8',
                  );
                  setAnnouncement(`Exported ${filteredRecords.length} filtered record(s) to CSV.`);
                }}
              >
                Export filtered CSV
              </button>
            </div>
          </div>

          <div className="hwde-layout">
            <div>
              <article className="hwde-card">
                <h2>Public Disclosure &amp; Portal Entries ({filteredRecords.length})</h2>
                {filteredRecords.length === 0 ? (
                  <p className="hwde-muted">
                    No catalog entries match your current filters. Reset filters or inspect the
                    regulatory contact card to search the state SPCB/PCC portal directly.
                  </p>
                ) : (
                  <ul className="hwde-record-list">
                    {filteredRecords.map((rec) => (
                      <li key={rec.id}>
                        <button
                          type="button"
                          className="hwde-record-btn"
                          aria-pressed={currentRecord?.id === rec.id}
                          onClick={() => setSelectedRecordId(rec.id)}
                        >
                          <div className="hwde-badges">
                            <span
                              className={
                                rec.isIllustrativeDemo
                                  ? 'hwde-badge hwde-badge-demo'
                                  : 'hwde-badge hwde-badge-official'
                              }
                            >
                              {rec.isIllustrativeDemo
                                ? 'ILLUSTRATIVE WORKFLOW DEMO'
                                : 'OFFICIAL PORTAL REFERENCE'}
                            </span>
                            <span className={renderFreshnessBadgeClass(rec.freshness.status)}>
                              Verified: {rec.lastVerifiedDisplay}
                            </span>
                          </div>
                          <strong>{rec.facilityName}</strong>
                          <span className="hwde-muted">
                            {rec.jurisdictionName} · {rec.recordType}
                          </span>
                          <span className="hwde-muted">
                            Docket: {rec.docketDisplay} · {rec.statusLabel}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </article>

              <article className="hwde-card" aria-labelledby="hwde-contact-heading">
                <h2 id="hwde-contact-heading">
                  Regulatory Contact Point · {activeJurisdictionContact.name}
                </h2>
                <p>
                  <strong>Authority:</strong> {activeJurisdictionContact.authorityName}
                </p>
                <p>
                  <strong>Division / Officer:</strong>{' '}
                  {activeJurisdictionContact.competentDivision}
                </p>
                <p className="hwde-muted">{activeJurisdictionContact.whereToLocateRecords}</p>
                <p className="hwde-muted">
                  <strong>Correction / Grievance Route:</strong>{' '}
                  {activeJurisdictionContact.grievanceAndCorrectionRoute}
                </p>
                <p className="hwde-muted">
                  <strong>RTI Inspection Route:</strong> {activeJurisdictionContact.rtiGuidance}
                </p>
                <p className="hwde-muted">
                  Contact entry last verified: {activeJurisdictionContact.lastVerifiedDate}
                </p>
                <ul>
                  <li>
                    <a
                      href={activeJurisdictionContact.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {activeJurisdictionContact.portalName}
                    </a>
                  </li>
                  <li>
                    <a
                      href={activeJurisdictionContact.directoryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official Directory / Helpdesk Link
                    </a>
                  </li>
                </ul>
              </article>
            </div>

            {currentRecord && (
              <article className="hwde-card" aria-labelledby="hwde-detail-heading">
                <div className="hwde-badges">
                  <span
                    className={
                      currentRecord.isIllustrativeDemo
                        ? 'hwde-badge hwde-badge-demo'
                        : 'hwde-badge hwde-badge-official'
                    }
                  >
                    {currentRecord.isIllustrativeDemo
                      ? 'ILLUSTRATIVE WORKFLOW DEMO (SYNTHETIC)'
                      : 'OFFICIAL PORTAL REFERENCE'}
                  </span>
                  <span className={renderFreshnessBadgeClass(currentRecord.freshness.status)}>
                    {currentRecord.freshness.label}
                  </span>
                </div>

                <h2 id="hwde-detail-heading">{currentRecord.facilityName}</h2>
                <p>{currentRecord.summary}</p>

                {currentRecord.discrepancies.hasDiscrepancy && (
                  <div className="hwde-alert-box" role="region" aria-label="Record discrepancies">
                    <strong>Discrepancy / Link Notice</strong>
                    <ul>
                      {currentRecord.discrepancies.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <dl className="hwde-meta-grid">
                  <div className="hwde-meta-item">
                    <dt>Docket / Form 2 Reference</dt>
                    <dd>{currentRecord.docketDisplay}</dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>Rule &amp; Category</dt>
                    <dd>
                      {currentRecord.categoryTitle} ({currentRecord.ruleCitation})
                    </dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>Published Source Date</dt>
                    <dd>{currentRecord.publishedDateDisplay}</dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>Form 2 Validity Window</dt>
                    <dd>
                      {currentRecord.effectiveFromDisplay} to {currentRecord.validUntilDisplay}
                    </dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>Form 4 Annual Return Period</dt>
                    <dd>
                      {currentRecord.annualReturnYearDisplay} (Filed:{' '}
                      {currentRecord.annualReturnFiledDisplay})
                    </dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>Last Source Verification</dt>
                    <dd>{currentRecord.lastVerifiedDisplay}</dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>Disclosed Destination / TSDF</dt>
                    <dd>{currentRecord.tsdfDestinationDisplay}</dd>
                  </div>
                  <div className="hwde-meta-item">
                    <dt>CTO vs. HW Cross-Check</dt>
                    <dd>{currentRecord.ctoCrossCheckNote || MISSING_RECORD_LABEL}</dd>
                  </div>
                </dl>

                <h3>Schedule Codes &amp; Disclosed Quantities</h3>
                <p className="hwde-muted">
                  Waste Schedules:{' '}
                  {(currentRecord.scheduleCodes || []).join(', ') || MISSING_RECORD_LABEL} ·
                  Form 2 Authorized:{' '}
                  {typeof currentRecord.authorizedQuantityTpa === 'number'
                    ? `${currentRecord.authorizedQuantityTpa} TPA`
                    : MISSING_RECORD_LABEL}{' '}
                  · Form 4 Reported:{' '}
                  {typeof currentRecord.reportedAnnualReturnTpa === 'number'
                    ? `${currentRecord.reportedAnnualReturnTpa} TPA`
                    : MISSING_RECORD_LABEL}
                </p>

                <h3>Public Source Links &amp; Dates</h3>
                <ul>
                  {currentRecord.sanitizedSources.map((src) => (
                    <li key={src.label}>
                      {src.linkStatus === 'broken' ? (
                        <span>
                          <strong>{src.label}</strong> — Broken / HTTP 404 link flagged (archived
                          metadata retained; source verified {src.lastVerifiedDisplay})
                        </span>
                      ) : src.urlValid ? (
                        <>
                          <a href={src.safeUrl} target="_blank" rel="noopener noreferrer">
                            {src.label}
                          </a>{' '}
                          <span className="hwde-muted">
                            (Published: {src.publishedDateDisplay} · Verified:{' '}
                            {src.lastVerifiedDisplay})
                          </span>
                        </>
                      ) : (
                        <span>
                          {src.label} — {MISSING_RECORD_LABEL}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                <div className="hwde-two-col">
                  <div className="hwde-subbox">
                    <h4>What the Disclosed Record Shows</h4>
                    <ul>
                      {(currentRecord.disclosedHighlights || []).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="hwde-subbox">
                    <h4>What Remains Unverified On-Site</h4>
                    <ul>
                      {(currentRecord.complianceCaveats || []).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="hwde-inline-actions">
                  <button
                    type="button"
                    className="hwde-btn hwde-btn-primary"
                    onClick={() => openCorrectionForRecord(currentRecord)}
                  >
                    Report Broken or Inconsistent Record
                  </button>
                  <button
                    type="button"
                    className="hwde-btn"
                    onClick={() => {
                      const text = buildVerificationEnquiryText(
                        currentRecord,
                        checkedIds,
                        verificationNotes,
                      );
                      downloadTextFile(`${currentRecord.id.toLowerCase()}-verification-note.txt`, text);
                      setAnnouncement(`Downloaded verification note for ${currentRecord.id}.`);
                    }}
                  >
                    Download Verification Note (.txt)
                  </button>
                </div>
              </article>
            )}
          </div>
        </div>
      )}

      {activeTab === 'rules' && (
        <div id="hwde-panel-rules" role="tabpanel" aria-labelledby="hwde-tab-rules">
          <article className="hwde-card">
            <h2>{STATUTORY_FRAMEWORK.principalRules}</h2>
            <p className="hwde-muted">
              Parent Statute: <strong>{STATUTORY_FRAMEWORK.parentAct}</strong>.{' '}
              {STATUTORY_FRAMEWORK.summary}
            </p>
          </article>

          <article className="hwde-card">
            <h2>Authorization Categories (Rules 6, 9, 12–16, 18–19)</h2>
            <div className="hwde-two-col">
              {AUTHORIZATION_CATEGORIES.map((cat) => (
                <section key={cat.id} className="hwde-subbox">
                  <h3>{cat.title}</h3>
                  <p className="hwde-muted">
                    <strong>Statutory Rule:</strong> {cat.ruleCitation}
                  </p>
                  <p className="hwde-muted">
                    <strong>Typical Validity:</strong> {cat.typicalValidity}
                  </p>
                  <p>{cat.purpose}</p>
                  <p className="hwde-muted">
                    <strong>Shows on record:</strong> {cat.whatRecordShows}
                  </p>
                  <p className="hwde-muted">
                    <strong>Does NOT prove on-site:</strong> {cat.whatRecordDoesNotProve}
                  </p>
                </section>
              ))}
            </div>
          </article>

          <article className="hwde-card">
            <h2>Official Forms, Deadlines &amp; Record Terminology</h2>
            <div className="hwde-table-wrap">
              <table className="hwde-table">
                <thead>
                  <tr>
                    <th>Term / Form</th>
                    <th>Official Rule</th>
                    <th>Cycle / Deadline</th>
                    <th>Meaning &amp; Public Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {RECORD_TERMINOLOGY.map((row) => (
                    <tr key={row.term}>
                      <td>
                        <strong>{row.term}</strong>
                      </td>
                      <td>{row.citation}</td>
                      <td>{row.cycleOrDeadline}</td>
                      <td>
                        {row.definition} <em>Public access:</em> {row.publicAvailability}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="hwde-card">
            <h2>Regulatory Contact Points &amp; Disclosure Portals</h2>
            <div className="hwde-filters">
              <label className="hwde-field">
                Filter Regulatory Directory by Jurisdiction
                <select
                  className="hwde-select"
                  value={jurisdictionFilter}
                  onChange={(e) => setJurisdictionFilter(e.target.value)}
                >
                  <option value="all">All jurisdictions</option>
                  {JURISDICTION_CONTACTS.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="hwde-two-col">
              {filteredDirectoryContacts.map((contact) => (
                <section key={contact.id} className="hwde-subbox">
                  <h3>{contact.name}</h3>
                  <p className="hwde-muted">
                    <strong>Authority:</strong> {contact.authorityName} ·{' '}
                    <strong>Division:</strong> {contact.competentDivision}
                  </p>
                  <p>{contact.whereToLocateRecords}</p>
                  <p className="hwde-muted">
                    <strong>Grievance / Correction:</strong> {contact.grievanceAndCorrectionRoute}
                  </p>
                  <p className="hwde-muted">
                    <strong>Source Verified:</strong> {contact.lastVerifiedDate}
                  </p>
                  <ul>
                    {contact.secondaryUrls.map((link) => (
                      <li key={link.label}>
                        <a href={link.url} target="_blank" rel="noopener noreferrer">
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </article>
        </div>
      )}

      {activeTab === 'boundary' && (
        <div id="hwde-panel-boundary" role="tabpanel" aria-labelledby="hwde-tab-boundary">
          <article className="hwde-card">
            <h2>Distinguishing Disclosed Records from Actual On-Site Compliance</h2>
            <p>{DISCLOSURE_VS_COMPLIANCE_RULE}</p>
            <div className="hwde-table-wrap">
              <table className="hwde-table">
                <thead>
                  <tr>
                    <th>Disclosure Dimension</th>
                    <th>What the Published Record Shows</th>
                    <th>What Remains Unverified On-Site</th>
                    <th>Official Verification Route</th>
                  </tr>
                </thead>
                <tbody>
                  {DISCLOSURE_VS_COMPLIANCE_MATRIX.map((row) => (
                    <tr key={row.dimension}>
                      <td>
                        <strong>{row.dimension}</strong>
                      </td>
                      <td>{row.disclosedRecordShows}</td>
                      <td>{row.notProvenOnSite}</td>
                      <td>{row.verificationRoute}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="hwde-card">
            <h2>Safe Verification Boundaries &amp; Checklist (Local Only)</h2>
            <p className="hwde-muted">
              Never enter industrial premises, tamper with containers, sample waste streams
              directly, or publish employee details or plant security layouts. Progress stays in
              your browser only.
            </p>
            <fieldset>
              <legend>Document &amp; Jurisdiction Verification Checklist</legend>
              {VERIFICATION_CHECKLIST_ITEMS.map((item) => (
                <label key={item.id} className="hwde-checklist-item">
                  <input
                    type="checkbox"
                    checked={checkedIds.includes(item.id)}
                    onChange={() => toggleChecklist(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
              <p role="status" className="hwde-muted">
                {checkedIds.length} of {VERIFICATION_CHECKLIST_ITEMS.length} verification steps
                reviewed. This checklist does not certify facility compliance.
              </p>
            </fieldset>

            <label className="hwde-field" style={{ marginTop: '0.85rem' }}>
              Optional factual notes for your verification enquiry (no personal or security data)
              <textarea
                className="hwde-textarea"
                value={verificationNotes}
                onChange={(e) => {
                  setHasUserMutatedState(true);
                  setVerificationNotes(e.target.value);
                }}
                placeholder="Example: Compare Form 2 Schedule I codes with Form 4 return filed for FY 2025-26."
              />
            </label>

            <div className="hwde-inline-actions">
              <button
                type="button"
                className="hwde-btn"
                onClick={() => {
                  setHasUserMutatedState(true);
                  setCheckedIds([]);
                  setVerificationNotes('');
                  setAnnouncement('Verification checklist and notes cleared.');
                }}
              >
                Reset checklist
              </button>
              <button
                type="button"
                className="hwde-btn hwde-btn-primary"
                onClick={() => {
                  const text = buildVerificationEnquiryText(
                    currentRecord,
                    checkedIds,
                    verificationNotes,
                  );
                  downloadTextFile('hazardous-waste-verification-enquiry.txt', text);
                  setAnnouncement('Downloaded neutral verification enquiry note.');
                }}
              >
                Download Neutral Enquiry Note (.txt)
              </button>
            </div>
          </article>
        </div>
      )}

      {activeTab === 'correction' && (
        <div id="hwde-panel-correction" role="tabpanel" aria-labelledby="hwde-tab-correction">
          <article className="hwde-card">
            <h2>Report Broken Links or Inconsistent Public Records</h2>
            <p className="hwde-muted">
              Use this local workflow to prepare a neutral, factual correction or broken-link
              notice for an SPCB/PCC, CPCB, or RTI Public Information Officer. Personal data,
              security details, and unverified criminal allegations are blocked automatically.
            </p>

            <div className="hwde-subbox" style={{ marginBottom: '1rem' }}>
              <strong>Official Routing for Selected Jurisdiction:</strong>{' '}
              {selectedCorrectionJurisdiction.authorityName} —{' '}
              {selectedCorrectionJurisdiction.grievanceAndCorrectionRoute}{' '}
              <a
                href={selectedCorrectionJurisdiction.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Official Portal
              </a>
            </div>

            {corrFeedback.errors.length > 0 && (
              <div className="hwde-alert-box" role="alert">
                <strong>Check your draft before saving:</strong>
                <ul>
                  {corrFeedback.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {corrFeedback.success && (
              <div className="hwde-success-box" role="status">
                {corrFeedback.success}
              </div>
            )}

            <form onSubmit={handleCorrectionSubmit}>
              <div className="hwde-two-col">
                <label className="hwde-field">
                  Discrepancy / Issue Type
                  <select
                    className="hwde-select"
                    value={corrIssueType}
                    onChange={(e) => setCorrIssueType(e.target.value)}
                  >
                    {CORRECTION_ISSUE_TYPES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="hwde-field">
                  Jurisdiction / SPCB
                  <select
                    className="hwde-select"
                    value={corrJurisdictionId}
                    onChange={(e) => setCorrJurisdictionId(e.target.value)}
                  >
                    {JURISDICTION_CONTACTS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="hwde-field">
                  Target Record / Facility / Portal Reference
                  <input
                    type="text"
                    className="hwde-input"
                    value={corrTargetRef}
                    onChange={(e) => setCorrTargetRef(e.target.value)}
                    placeholder="e.g. KSPCB TSDF-2023/007 or Unit name + docket"
                  />
                </label>

                <label className="hwde-field">
                  Official Submission Recipient Route
                  <select
                    className="hwde-select"
                    value={corrRecipientId}
                    onChange={(e) => setCorrRecipientId(e.target.value)}
                  >
                    {CORRECTION_RECIPIENTS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="hwde-field" style={{ marginTop: '0.85rem' }}>
                Supporting Official HTTPS URL (optional, .gov.in / .nic.in only)
                <input
                  type="url"
                  className="hwde-input"
                  value={corrSourceUrl}
                  onChange={(e) => setCorrSourceUrl(e.target.value)}
                  placeholder="https://mpcb.gov.in/..."
                />
              </label>

              <label className="hwde-field" style={{ marginTop: '0.85rem' }}>
                Factual Discrepancy / Broken-Link Description
                <textarea
                  className="hwde-textarea"
                  value={corrSummary}
                  onChange={(e) => setCorrSummary(e.target.value)}
                  placeholder="Describe the HTTP 404 PDF link, Form 2 date mismatch, or Form 4 period inconsistency without PII or accusations."
                />
              </label>

              <div className="hwde-inline-actions">
                <button type="submit" className="hwde-btn hwde-btn-primary">
                  Save Sanitized Local Correction Draft
                </button>
              </div>
            </form>
          </article>

          <article className="hwde-card">
            <h3>Saved Local Correction Drafts ({correctionDrafts.length})</h3>
            {correctionDrafts.length === 0 ? (
              <p className="hwde-muted">
                No correction drafts saved yet. Drafts remain only in your browser until you
                download and submit them via the official SPCB/CPCB or RTI route.
              </p>
            ) : (
              <ul className="hwde-record-list">
                {correctionDrafts.map((draft) => {
                  const jContact = resolveJurisdictionContact(draft.jurisdictionId);
                  return (
                    <li key={draft.id} className="hwde-subbox">
                      <div className="hwde-badges">
                        <span className="hwde-badge">COMMUNITY LOCAL DRAFT (UNVERIFIED)</span>
                        <span className="hwde-badge">{draft.issueLabel}</span>
                      </div>
                      <strong>{draft.targetRecordRef}</strong>
                      <p className="hwde-muted">
                        Route: {draft.recipientLabel} ({draft.jurisdictionName})
                      </p>
                      <p>{draft.summary}</p>
                      {draft.sourceUrl && (
                        <p className="hwde-muted">
                          Supporting Link:{' '}
                          <a href={draft.sourceUrl} target="_blank" rel="noopener noreferrer">
                            {draft.sourceUrl}
                          </a>
                        </p>
                      )}
                      <button
                        type="button"
                        className="hwde-btn"
                        onClick={() => {
                          const text = buildCorrectionReportText(draft, jContact);
                          downloadTextFile(`${draft.id.toLowerCase()}.txt`, text);
                        }}
                      >
                        Download Correction Request (.txt)
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        </div>
      )}
    </section>
  );
}
