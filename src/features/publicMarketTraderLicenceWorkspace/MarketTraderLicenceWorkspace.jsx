import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRESPONDENCE_TYPES,
  DOCUMENT_TYPES,
  FEE_COMPONENT_EXPLANATIONS,
  LICENCE_CATEGORIES,
  LOCAL_AUTHORITIES,
  NON_OFFICIAL_ASSESSMENT_NOTICE,
  PRIVACY_GUIDANCE_NOTICE,
  SAMPLE_SCENARIOS,
  WORKSPACE_REFERENCE_DATE,
  createEmptyTraderCase,
} from './catalog.js';
import { inspectSensitiveIdentifiers, isVerifiedOfficialGovUrl } from './privacy.js';
import { clearWorkspaceState, loadSavedWorkspaceState, saveWorkspaceState } from './storage.js';
import {
  buildRedactedExports,
  evaluateTraderAssessment,
} from './workspaceEngine.js';
import './workspace.css';

const TABS = [
  { id: 'schedules', label: 'Fee Schedules & Circulars' },
  { id: 'evidence', label: 'Notice, Receipts & Objections' },
  { id: 'reconciliation', label: 'Assessment Review & Reconciliation' },
  { id: 'index', label: 'Document Index & Chronology' },
  { id: 'channels', label: 'Official Channels & Redacted Exports' },
];

function cloneCaseRecord(source) {
  const notice = source?.renewalNotice || {};
  return {
    ...source,
    renewalNotice: { ...notice },
    receipts: Array.isArray(source?.receipts)
      ? source.receipts.map((item) => ({ ...item }))
      : [],
    correspondence: Array.isArray(source?.correspondence)
      ? source.correspondence.map((item) => ({ ...item }))
      : [],
    extraDocuments: Array.isArray(source?.extraDocuments)
      ? source.extraDocuments.map((item) => ({ ...item }))
      : [],
  };
}

function downloadFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(href);
  return true;
}

function formatInr(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Missing / Unconfirmed';
  return `INR ${value.toLocaleString('en-IN')}`;
}

export default function MarketTraderLicenceWorkspace({
  initialCase,
  initialTab = 'schedules',
  referenceDate = WORKSPACE_REFERENCE_DATE,
}) {
  const [caseRecord, setCaseRecord] = useState(() => {
    if (initialCase) return cloneCaseRecord(initialCase);
    const saved = loadSavedWorkspaceState();
    if (saved?.caseRecord) return cloneCaseRecord(saved.caseRecord);
    return cloneCaseRecord(SAMPLE_SCENARIOS[0].caseRecord);
  });

  const [activeTab, setActiveTab] = useState(initialTab);
  const [activeScenarioId, setActiveScenarioId] = useState(() =>
    initialCase ? 'custom' : SAMPLE_SCENARIOS[0].id,
  );
  const [statusMessage, setStatusMessage] = useState('');
  const tabRefs = useRef({});

  const [receiptDraft, setReceiptDraft] = useState({
    receiptRef: '',
    paymentDate: '2025-05-15',
    amountInr: '',
    paymentMode: 'Municipal Treasury Challan',
    appliedComponent: 'licence_renewal',
    isPartialPayment: true,
    creditedInDemand: true,
    notes: '',
  });

  const [corrDraft, setCorrDraft] = useState({
    date: '2025-10-20',
    type: 'objection_filed',
    authorityDesk: '',
    referenceNo: '',
    responseDueDate: '2025-11-20',
    status: 'Submitted',
    summary: '',
  });

  const [docDraft, setDocDraft] = useState({
    docType: 'fee_schedule_extract',
    title: '',
    referenceNo: '',
    issueDate: '2025-10-01',
    pagesPresent: '',
    pagesMissing: '',
    notes: '',
  });

  useEffect(() => {
    if (!initialCase) {
      saveWorkspaceState({ caseRecord });
    }
  }, [caseRecord, initialCase]);

  const evaluation = useMemo(
    () => evaluateTraderAssessment(caseRecord, referenceDate),
    [caseRecord, referenceDate],
  );

  const exportsBundle = useMemo(
    () => buildRedactedExports(caseRecord, referenceDate),
    [caseRecord, referenceDate],
  );

  const privacyScan = useMemo(() => {
    const combinedText = [
      caseRecord.traderName,
      caseRecord.personalTaxNote,
      caseRecord.stallLabel,
      caseRecord.renewalNotice?.assessmentBasis,
      ...(caseRecord.receipts || []).map((r) => `${r.receiptRef} ${r.notes}`),
      ...(caseRecord.correspondence || []).map((c) => `${c.referenceNo} ${c.summary}`),
      ...(caseRecord.extraDocuments || []).map((d) => `${d.title} ${d.notes}`),
    ]
      .filter(Boolean)
      .join(' ');
    return inspectSensitiveIdentifiers(combinedText);
  }, [caseRecord]);

  const updateCaseField = (field, value) => {
    setCaseRecord((prev) => ({ ...prev, [field]: value }));
  };

  const updateNoticeField = (field, value) => {
    setCaseRecord((prev) => ({
      ...prev,
      renewalNotice: {
        ...prev.renewalNotice,
        [field]: value,
      },
    }));
  };

  const handleLoadScenario = (scenario) => {
    setActiveScenarioId(scenario.id);
    setCaseRecord(cloneCaseRecord(scenario.caseRecord));
    setStatusMessage(`Loaded illustrative practice scenario: ${scenario.label}`);
  };

  const handleResetBlank = () => {
    setActiveScenarioId('blank');
    setCaseRecord(createEmptyTraderCase(caseRecord.authorityId));
    setStatusMessage('Started a blank trader evidence case.');
  };

  const handleAddReceipt = (event) => {
    event.preventDefault();
    const numericAmount = Number(receiptDraft.amountInr);
    if (!receiptDraft.receiptRef.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setStatusMessage('Enter a receipt reference and a positive payment amount.');
      return;
    }
    const nextReceipt = {
      id: `rcpt-${Date.now().toString(36)}`,
      receiptRef: receiptDraft.receiptRef.trim(),
      paymentDate: receiptDraft.paymentDate,
      amountInr: numericAmount,
      paymentMode: receiptDraft.paymentMode.trim() || 'Municipal Receipt',
      appliedComponent: receiptDraft.appliedComponent,
      isPartialPayment: Boolean(receiptDraft.isPartialPayment),
      creditedInDemand: Boolean(receiptDraft.creditedInDemand),
      notes: receiptDraft.notes.trim(),
    };
    setCaseRecord((prev) => ({
      ...prev,
      receipts: [...prev.receipts, nextReceipt],
    }));
    setReceiptDraft((prev) => ({ ...prev, receiptRef: '', amountInr: '', notes: '' }));
    setStatusMessage(`Added receipt (${formatInr(numericAmount)}).`);
  };

  const handleToggleReceiptCredited = (receiptId) => {
    setCaseRecord((prev) => ({
      ...prev,
      receipts: prev.receipts.map((r) =>
        r.id === receiptId ? { ...r, creditedInDemand: r.creditedInDemand === false } : r,
      ),
    }));
  };

  const handleRemoveReceipt = (receiptId) => {
    setCaseRecord((prev) => ({
      ...prev,
      receipts: prev.receipts.filter((r) => r.id !== receiptId),
    }));
  };

  const handleAddCorrespondence = (event) => {
    event.preventDefault();
    if (!corrDraft.summary.trim()) {
      setStatusMessage('Enter a summary for the objection or authority correspondence entry.');
      return;
    }
    const nextEntry = {
      id: `corr-${Date.now().toString(36)}`,
      date: corrDraft.date,
      type: corrDraft.type,
      authorityDesk: corrDraft.authorityDesk.trim() || evaluation.authority.name,
      referenceNo: corrDraft.referenceNo.trim() || 'DIARY-PENDING',
      responseDueDate: corrDraft.responseDueDate,
      status: corrDraft.status.trim() || 'Logged',
      summary: corrDraft.summary.trim(),
    };
    setCaseRecord((prev) => ({
      ...prev,
      correspondence: [...prev.correspondence, nextEntry],
    }));
    setCorrDraft((prev) => ({ ...prev, referenceNo: '', summary: '' }));
    setStatusMessage('Added objection / correspondence entry to chronology.');
  };

  const handleRemoveCorrespondence = (corrId) => {
    setCaseRecord((prev) => ({
      ...prev,
      correspondence: prev.correspondence.filter((c) => c.id !== corrId),
    }));
  };

  const handleAddDocument = (event) => {
    event.preventDefault();
    if (!docDraft.title.trim()) {
      setStatusMessage('Enter a document title to index.');
      return;
    }
    const nextDoc = {
      id: `doc-${Date.now().toString(36)}`,
      docType: docDraft.docType,
      title: docDraft.title.trim(),
      referenceNo: docDraft.referenceNo.trim() || 'UNREF',
      issueDate: docDraft.issueDate,
      pagesPresent: docDraft.pagesPresent.trim(),
      pagesMissing: docDraft.pagesMissing.trim(),
      notes: docDraft.notes.trim(),
    };
    setCaseRecord((prev) => ({
      ...prev,
      extraDocuments: [...prev.extraDocuments, nextDoc],
    }));
    setDocDraft((prev) => ({
      ...prev,
      title: '',
      referenceNo: '',
      pagesPresent: '',
      pagesMissing: '',
      notes: '',
    }));
    setStatusMessage('Added document to the evidence index.');
  };

  const handleClearStorage = () => {
    clearWorkspaceState();
    setActiveScenarioId(SAMPLE_SCENARIOS[0].id);
    setCaseRecord(cloneCaseRecord(SAMPLE_SCENARIOS[0].caseRecord));
    setStatusMessage('Cleared local workspace storage and restored the default practice sample.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
  };

  const { authority, scheduleComparison, anomalies, totals, lateRenewal } = evaluation;

  return (
    <main className="pmtl-root" aria-labelledby="pmtl-page-title">
      <a href="#pmtl-workspace-main" className="pmtl-skip-link">
        Skip to market trader evidence workspace
      </a>

      <Link to="/learn" className="pmtl-back-link pmtl-no-print">
        Back to Civic Learning Tools
      </Link>

      <header className="pmtl-header">
        <p className="pmtl-kicker">Municipal Markets &amp; Trade Licensing • Evidence Preparation</p>
        <h1 id="pmtl-page-title">
          Public Market Trader Licence Fee Revision &amp; Renewal Objection Evidence Workspace
        </h1>
        <p className="pmtl-lead">
          Compare versioned local authority fee schedules across licence categories and effective
          periods, separate renewal fees from category changes, penalties, and arrears, flag missing
          schedule pages or conflicting circulars, and assemble a redacted document index and
          follow-up chronology.
        </p>
      </header>

      <section
        className="pmtl-banner pmtl-banner--warn"
        data-testid="non-official-assessment-banner"
        aria-label="Estimated comparison disclaimer"
      >
        <strong>Estimated Comparison Only — Not an Official Assessment:</strong>{' '}
        {NON_OFFICIAL_ASSESSMENT_NOTICE}
      </section>

      <section
        className="pmtl-panel"
        data-testid="authority-version-strip"
        aria-label="Selected local authority ruleset version"
      >
        <div className="pmtl-badges">
          <span className="pmtl-badge pmtl-badge--official">
            Authority Ruleset: {authority.rulesetVersion}
          </span>
          <span className="pmtl-badge pmtl-badge--estimate">
            Prior Ruleset: {authority.priorRulesetVersion}
          </span>
          <span className="pmtl-badge pmtl-badge--ok">
            Assessment Status: Not Official (Reference Comparison)
          </span>
        </div>
        <p className="pmtl-meta">
          <strong>{authority.name}</strong> ({authority.city}, {authority.state}) —{' '}
          {authority.billingCycle}. Grace period: {authority.gracePeriodDays} days.{' '}
          {authority.ruleIsolationNote}
        </p>
        <p className="pmtl-meta">
          <strong>Late-fee rule:</strong> {authority.lateFeeRule.summary} |{' '}
          <strong>Partial-payment allocation rule:</strong> {authority.partialPaymentAllocationRule}
        </p>
      </section>

      <section className="pmtl-panel pmtl-no-print" aria-label="Sample practice scenarios">
        <strong>Practice &amp; Test Scenarios (Illustrative Samples):</strong>
        <div className="pmtl-scenario-bar">
          {SAMPLE_SCENARIOS.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`pmtl-btn ${activeScenarioId === sc.id ? 'pmtl-btn--primary' : ''}`}
              onClick={() => handleLoadScenario(sc)}
            >
              {sc.label}
            </button>
          ))}
          <button type="button" className="pmtl-btn" onClick={handleResetBlank}>
            Blank Trader Case
          </button>
        </div>
        {statusMessage && (
          <p className="pmtl-status" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
      </section>

      <div
        className="pmtl-tablist pmtl-no-print"
        role="tablist"
        aria-label="Market trader workspace sections"
      >
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`pmtl-tab-${tab.id}`}
            type="button"
            role="tab"
            className="pmtl-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pmtl-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div id="pmtl-workspace-main">
        {/* TAB 1: FEE SCHEDULES & CIRCULARS */}
        <section
          id="pmtl-panel-schedules"
          role="tabpanel"
          aria-labelledby="pmtl-tab-schedules"
          hidden={activeTab !== 'schedules'}
        >
          <div className="pmtl-panel">
            <h2>1. Local Authority, Category &amp; Effective Period Selection</h2>
            <div className="pmtl-grid-2">
              <div className="pmtl-field">
                <label htmlFor="pmtl-authority">Local Market Authority (Versioned Ruleset)</label>
                <select
                  id="pmtl-authority"
                  value={caseRecord.authorityId}
                  onChange={(e) => updateCaseField('authorityId', e.target.value)}
                >
                  {LOCAL_AUTHORITIES.map((auth) => (
                    <option key={auth.id} value={auth.id}>
                      {auth.name} [{auth.rulesetVersion}]
                    </option>
                  ))}
                </select>
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-claimed-category">Trader Licence Category</label>
                <select
                  id="pmtl-claimed-category"
                  value={caseRecord.claimedCategoryId}
                  onChange={(e) => updateCaseField('claimedCategoryId', e.target.value)}
                >
                  {LICENCE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.code} — {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-period-start">Billing Period Start</label>
                <input
                  id="pmtl-period-start"
                  type="date"
                  value={caseRecord.periodStart}
                  onChange={(e) => updateCaseField('periodStart', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-period-end">Billing Period End</label>
                <input
                  id="pmtl-period-end"
                  type="date"
                  value={caseRecord.periodEnd}
                  onChange={(e) => updateCaseField('periodEnd', e.target.value)}
                />
              </div>
            </div>
          </div>

          {anomalies.hasMissingPages && (
            <section
              className="pmtl-banner pmtl-banner--warn"
              data-testid="missing-schedule-alerts"
              aria-label="Missing schedule pages alert"
            >
              <h3>Missing Schedule Pages Detected</h3>
              <ul>
                {anomalies.missingScheduleAlerts.map((alert) => (
                  <li key={`${alert.scheduleId}-${alert.circularRef}`}>{alert.message}</li>
                ))}
              </ul>
            </section>
          )}

          {anomalies.hasConflictingCirculars && (
            <section
              className="pmtl-banner pmtl-banner--conflict"
              data-testid="conflicting-circulars-panel"
              aria-label="Conflicting circulars side-by-side"
            >
              <h3>Conflicting Circulars Identified (Kept Separate Without Auto-Resolving)</h3>
              <div className="pmtl-grid-2">
                {anomalies.conflictingCirculars.map((conf) => (
                  <article key={conf.id} className="pmtl-card">
                    <div className="pmtl-badges">
                      <span className="pmtl-badge pmtl-badge--conflict">Conflicting Circulars</span>
                      <span className="pmtl-badge pmtl-badge--warn">{conf.effectiveWindow}</span>
                    </div>
                    <p>
                      <strong>Circular A ({conf.circularA.ref}):</strong> {conf.circularA.title} —{' '}
                      {conf.circularA.statedRule}
                    </p>
                    <p>
                      <strong>Circular B ({conf.circularB.ref}):</strong> {conf.circularB.title} —{' '}
                      {conf.circularB.statedRule}
                    </p>
                    <p className="pmtl-meta">{conf.conflictSummary}</p>
                    <p className="pmtl-meta">
                      <strong>Verification step:</strong> {conf.verificationGuidance}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          <div className="pmtl-panel" data-testid="midyear-split-box">
            <h2>2. Effective Period &amp; Mid-Year Revision Comparison (Estimated Reference)</h2>
            <p className="pmtl-meta">{scheduleComparison.midYearSplitEstimate?.note}</p>
            <div className="pmtl-kpi-grid">
              <div className="pmtl-kpi">
                <span className="pmtl-kpi-label">Overlapping Schedules</span>
                <span className="pmtl-kpi-value">
                  {scheduleComparison.overlappingSchedules.length}
                </span>
              </div>
              <div className="pmtl-kpi">
                <span className="pmtl-kpi-label">Pre-Revision Annual Ref</span>
                <span className="pmtl-kpi-value">
                  {formatInr(scheduleComparison.midYearSplitEstimate?.fullPreRevisionRateInr)}
                </span>
              </div>
              <div className="pmtl-kpi">
                <span className="pmtl-kpi-label">Post-Revision Annual Ref</span>
                <span className="pmtl-kpi-value">
                  {formatInr(scheduleComparison.midYearSplitEstimate?.fullPostRevisionRateInr)}
                </span>
              </div>
              <div className="pmtl-kpi">
                <span className="pmtl-kpi-label">Estimated Split Ref (Non-Official)</span>
                <span className="pmtl-kpi-value">
                  {formatInr(scheduleComparison.midYearSplitEstimate?.estimatedSplitFeeInr)}
                </span>
              </div>
            </div>

            <div className="pmtl-table-wrap">
              <table className="pmtl-table">
                <thead>
                  <tr>
                    <th>Schedule Version &amp; Circular</th>
                    <th>Segment Window</th>
                    <th>Days</th>
                    <th>Published Annual Rate</th>
                    <th>Estimated Split Share</th>
                    <th>Completeness</th>
                  </tr>
                </thead>
                <tbody>
                  {(scheduleComparison.midYearSplitEstimate?.segments || []).map((seg) => (
                    <tr key={seg.scheduleId}>
                      <td>
                        <strong>{seg.scheduleVersion}</strong>
                        <div className="pmtl-meta">{seg.circularRef}</div>
                      </td>
                      <td>
                        {seg.segmentStart} to {seg.segmentEnd}
                      </td>
                      <td>
                        {seg.days} / {seg.totalPeriodDays}
                      </td>
                      <td>{formatInr(seg.publishedAnnualRateInr)}</td>
                      <td>{formatInr(seg.estimatedSegmentFeeInr)}</td>
                      <td>
                        {seg.scheduleCompleteness === 'complete'
                          ? 'Complete extract'
                          : `Partial (${seg.missingPages.join('; ')})`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pmtl-panel">
            <h2>3. Cross-Category Fee Schedule Comparison ({authority.name})</h2>
            <div className="pmtl-table-wrap" data-testid="category-comparison-table">
              <table className="pmtl-table">
                <thead>
                  <tr>
                    <th>Licence Category</th>
                    <th>Prior Schedule Rate</th>
                    <th>Current / Revised Rate</th>
                    <th>Category Change Fee</th>
                    <th>Revision Delta</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleComparison.categoryMatrix.map((row) => (
                    <tr key={row.categoryId}>
                      <td>
                        <strong>
                          {row.code} — {row.label}
                        </strong>
                        {row.isSelectedCategory && (
                          <div className="pmtl-badges">
                            <span className="pmtl-badge pmtl-badge--official">Selected</span>
                          </div>
                        )}
                        {row.missingPageRef && (
                          <div className="pmtl-meta">Missing page: {row.missingPageRef}</div>
                        )}
                      </td>
                      <td>
                        {formatInr(row.priorAnnualFeeInr)}
                        <div className="pmtl-meta">{row.priorScheduleVersion}</div>
                      </td>
                      <td>
                        {formatInr(row.currentAnnualFeeInr)}
                        <div className="pmtl-meta">{row.currentScheduleVersion}</div>
                      </td>
                      <td>{formatInr(row.categoryChangeFeeInr)}</td>
                      <td>
                        {row.deltaInr !== null
                          ? `+${formatInr(row.deltaInr)} (${row.pctChange}%)`
                          : 'Cannot compute (missing page)'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pmtl-panel" data-testid="fee-distinction-guide">
            <h2>4. Licence Renewal vs Category Change vs Penalty vs Arrears</h2>
            <div className="pmtl-grid-2">
              {FEE_COMPONENT_EXPLANATIONS.map((item) => (
                <article key={item.id} className="pmtl-card">
                  <div className="pmtl-badges">
                    <span className="pmtl-badge pmtl-badge--official">{item.badge}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.meaning}</p>
                  <p className="pmtl-meta">
                    <strong>When it applies:</strong> {item.whenItApplies}
                  </p>
                  <p className="pmtl-meta">
                    <strong>Common assessment dispute:</strong> {item.commonDispute}
                  </p>
                  <p className="pmtl-meta">
                    <strong>Evidence to attach:</strong> {item.evidenceNeeded}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* TAB 2: NOTICE, RECEIPTS & OBJECTIONS */}
        <section
          id="pmtl-panel-evidence"
          role="tabpanel"
          aria-labelledby="pmtl-tab-evidence"
          hidden={activeTab !== 'evidence'}
        >
          {privacyScan.hasSensitiveData && (
            <section
              className="pmtl-banner pmtl-banner--privacy"
              data-testid="privacy-risk-alert"
              aria-label="Sensitive identifier redaction notice"
            >
              <strong>Sensitive Identifiers Detected ({privacyScan.groups.join(', ')}):</strong>{' '}
              Personal, bank, and tax identifiers remain local in your browser and are{' '}
              <strong>automatically redacted in all exports</strong>.
            </section>
          )}

          <div className="pmtl-panel">
            <h2>1. Trader Case, Category Claim &amp; Renewal Dates</h2>
            <div className="pmtl-grid-2">
              <div className="pmtl-field">
                <label htmlFor="pmtl-stall-label">Market / Stall / Bay Label</label>
                <input
                  id="pmtl-stall-label"
                  type="text"
                  value={caseRecord.stallLabel}
                  onChange={(e) => updateCaseField('stallLabel', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-trader-name">
                  Trader / Proprietor Name (Redacted in Exports)
                </label>
                <input
                  id="pmtl-trader-name"
                  type="text"
                  value={caseRecord.traderName}
                  onChange={(e) => updateCaseField('traderName', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-claimed-cat-edit">Claimed Actual Licence Category</label>
                <select
                  id="pmtl-claimed-cat-edit"
                  value={caseRecord.claimedCategoryId}
                  onChange={(e) => updateCaseField('claimedCategoryId', e.target.value)}
                >
                  {LICENCE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.code} — {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-assessed-cat">Category Billed on Authority Notice</label>
                <select
                  id="pmtl-assessed-cat"
                  value={caseRecord.assessmentCategoryId}
                  onChange={(e) => updateCaseField('assessmentCategoryId', e.target.value)}
                >
                  {LICENCE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.code} — {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-due-date">Official Renewal Due Date</label>
                <input
                  id="pmtl-due-date"
                  type="date"
                  value={caseRecord.renewalDueDate}
                  onChange={(e) => updateCaseField('renewalDueDate', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-filing-date">Renewal Filing / Payment Attempt Date</label>
                <input
                  id="pmtl-filing-date"
                  type="date"
                  value={caseRecord.renewalFilingDate}
                  onChange={(e) => updateCaseField('renewalFilingDate', e.target.value)}
                />
              </div>
            </div>
            <div className="pmtl-field">
              <label htmlFor="pmtl-tax-bank-note">
                Optional Personal / Bank / Tax Note (Auto-Redacted on Export)
              </label>
              <input
                id="pmtl-tax-bank-note"
                type="text"
                value={caseRecord.personalTaxNote}
                onChange={(e) => updateCaseField('personalTaxNote', e.target.value)}
                placeholder="Avoid entering real Aadhaar/PAN/GSTIN/bank numbers; any entered here are redacted on export."
              />
            </div>
          </div>

          <div className="pmtl-panel">
            <h2>2. Renewal Notice, Assessment Basis &amp; Demanded Amounts</h2>
            <div className="pmtl-grid-2">
              <div className="pmtl-field">
                <label htmlFor="pmtl-notice-ref">Renewal / Demand Notice Number</label>
                <input
                  id="pmtl-notice-ref"
                  type="text"
                  value={caseRecord.renewalNotice?.noticeRef || ''}
                  onChange={(e) => updateNoticeField('noticeRef', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-notice-date">Notice Issue Date</label>
                <input
                  id="pmtl-notice-date"
                  type="date"
                  value={caseRecord.renewalNotice?.noticeDate || ''}
                  onChange={(e) => updateNoticeField('noticeDate', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-demand-renewal">Demanded Licence Renewal Fee (INR)</label>
                <input
                  id="pmtl-demand-renewal"
                  type="number"
                  min="0"
                  value={caseRecord.renewalNotice?.demandedBaseRenewalInr ?? 0}
                  onChange={(e) => updateNoticeField('demandedBaseRenewalInr', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-demand-cat">Demanded Category Change Fee (INR)</label>
                <input
                  id="pmtl-demand-cat"
                  type="number"
                  min="0"
                  value={caseRecord.renewalNotice?.demandedCategoryChangeInr ?? 0}
                  onChange={(e) => updateNoticeField('demandedCategoryChangeInr', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-demand-penalty">Demanded Late Renewal Penalty (INR)</label>
                <input
                  id="pmtl-demand-penalty"
                  type="number"
                  min="0"
                  value={caseRecord.renewalNotice?.demandedPenaltyInr ?? 0}
                  onChange={(e) => updateNoticeField('demandedPenaltyInr', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-demand-arrears">Demanded Prior-Period Arrears (INR)</label>
                <input
                  id="pmtl-demand-arrears"
                  type="number"
                  min="0"
                  value={caseRecord.renewalNotice?.demandedArrearsInr ?? 0}
                  onChange={(e) => updateNoticeField('demandedArrearsInr', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-conflict-ref">Conflicting Circular Reference (if cited)</label>
                <input
                  id="pmtl-conflict-ref"
                  type="text"
                  value={caseRecord.renewalNotice?.conflictingCircularRef || ''}
                  onChange={(e) => updateNoticeField('conflictingCircularRef', e.target.value)}
                />
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-missing-pages-note">Missing Schedule Pages Noted</label>
                <input
                  id="pmtl-missing-pages-note"
                  type="text"
                  value={caseRecord.renewalNotice?.missingPagesNoted || ''}
                  onChange={(e) => updateNoticeField('missingPagesNoted', e.target.value)}
                />
              </div>
            </div>
            <div className="pmtl-field">
              <label htmlFor="pmtl-assessment-basis">Stated Assessment Basis on Notice</label>
              <textarea
                id="pmtl-assessment-basis"
                value={caseRecord.renewalNotice?.assessmentBasis || ''}
                onChange={(e) => updateNoticeField('assessmentBasis', e.target.value)}
              />
            </div>
          </div>

          <div className="pmtl-panel">
            <h2>3. Receipts &amp; Partial Payments Ledger</h2>
            {caseRecord.receipts.length > 0 && (
              <div className="pmtl-table-wrap">
                <table className="pmtl-table">
                  <thead>
                    <tr>
                      <th>Receipt / Challan Ref</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Applied Component</th>
                      <th>Partial / Demand Credit</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {caseRecord.receipts.map((r) => (
                      <tr key={r.id}>
                        <td>{r.receiptRef}</td>
                        <td>{r.paymentDate}</td>
                        <td>{formatInr(Number(r.amountInr) || 0)}</td>
                        <td>{r.appliedComponent}</td>
                        <td>
                          {r.isPartialPayment ? 'Partial Payment' : 'Full'} —{' '}
                          {r.creditedInDemand === false ? 'NOT credited in notice' : 'Credited'}
                        </td>
                        <td>
                          <div className="pmtl-actions">
                            <button
                              type="button"
                              className="pmtl-btn"
                              onClick={() => handleToggleReceiptCredited(r.id)}
                            >
                              {r.creditedInDemand === false ? 'Mark Credited' : 'Flag Uncredited'}
                            </button>
                            <button
                              type="button"
                              className="pmtl-btn pmtl-btn--danger"
                              onClick={() => handleRemoveReceipt(r.id)}
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <form onSubmit={handleAddReceipt}>
              <h3>Add Receipt or Partial Payment Challan</h3>
              <div className="pmtl-grid-3">
                <div className="pmtl-field">
                  <label htmlFor="pmtl-rcpt-ref">Receipt / Challan Reference</label>
                  <input
                    id="pmtl-rcpt-ref"
                    type="text"
                    value={receiptDraft.receiptRef}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, receiptRef: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-rcpt-date">Payment Date</label>
                  <input
                    id="pmtl-rcpt-date"
                    type="date"
                    value={receiptDraft.paymentDate}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, paymentDate: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-rcpt-amount">Amount Paid (INR)</label>
                  <input
                    id="pmtl-rcpt-amount"
                    type="number"
                    min="1"
                    value={receiptDraft.amountInr}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, amountInr: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-rcpt-component">Component Applied Toward</label>
                  <select
                    id="pmtl-rcpt-component"
                    value={receiptDraft.appliedComponent}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, appliedComponent: e.target.value }))
                    }
                  >
                    <option value="licence_renewal">Licence Renewal</option>
                    <option value="category_change">Category Change</option>
                    <option value="penalty">Late Penalty</option>
                    <option value="arrears">Prior-Period Arrears</option>
                    <option value="unallocated">Unallocated / Suspense</option>
                  </select>
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-rcpt-mode">Payment Channel</label>
                  <input
                    id="pmtl-rcpt-mode"
                    type="text"
                    value={receiptDraft.paymentMode}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, paymentMode: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-rcpt-notes">Receipt Note</label>
                  <input
                    id="pmtl-rcpt-notes"
                    type="text"
                    value={receiptDraft.notes}
                    onChange={(e) => setReceiptDraft((p) => ({ ...p, notes: e.target.value }))}
                  />
                </div>
              </div>
              <div className="pmtl-grid-2">
                <label className="pmtl-checkbox-row" htmlFor="pmtl-rcpt-partial">
                  <input
                    id="pmtl-rcpt-partial"
                    type="checkbox"
                    checked={receiptDraft.isPartialPayment}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, isPartialPayment: e.target.checked }))
                    }
                  />
                  Mark as partial payment
                </label>
                <label className="pmtl-checkbox-row" htmlFor="pmtl-rcpt-credited">
                  <input
                    id="pmtl-rcpt-credited"
                    type="checkbox"
                    checked={receiptDraft.creditedInDemand}
                    onChange={(e) =>
                      setReceiptDraft((p) => ({ ...p, creditedInDemand: e.target.checked }))
                    }
                  />
                  Already credited in current demand notice
                </label>
              </div>
              <div className="pmtl-actions">
                <button type="submit" className="pmtl-btn pmtl-btn--primary">
                  Add payment receipt
                </button>
              </div>
            </form>
          </div>

          <div className="pmtl-panel">
            <h2>4. Objection &amp; Authority Correspondence Log</h2>
            {caseRecord.correspondence.length > 0 && (
              <ul className="pmtl-timeline">
                {caseRecord.correspondence.map((corr) => (
                  <li key={corr.id}>
                    <strong>
                      {corr.date} — {corr.authorityDesk}
                    </strong>{' '}
                    ({corr.referenceNo}) [{corr.status}]
                    <p className="pmtl-meta">{corr.summary}</p>
                    <button
                      type="button"
                      className="pmtl-btn pmtl-btn--danger"
                      onClick={() => handleRemoveCorrespondence(corr.id)}
                    >
                      Remove entry
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={handleAddCorrespondence}>
              <h3>Log Objection or Authority Reply</h3>
              <div className="pmtl-grid-3">
                <div className="pmtl-field">
                  <label htmlFor="pmtl-corr-date">Date</label>
                  <input
                    id="pmtl-corr-date"
                    type="date"
                    value={corrDraft.date}
                    onChange={(e) => setCorrDraft((p) => ({ ...p, date: e.target.value }))}
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-corr-type">Correspondence Stage</label>
                  <select
                    id="pmtl-corr-type"
                    value={corrDraft.type}
                    onChange={(e) => setCorrDraft((p) => ({ ...p, type: e.target.value }))}
                  >
                    {CORRESPONDENCE_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-corr-ref">Diary / Acknowledgement Ref</label>
                  <input
                    id="pmtl-corr-ref"
                    type="text"
                    value={corrDraft.referenceNo}
                    onChange={(e) =>
                      setCorrDraft((p) => ({ ...p, referenceNo: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-corr-desk">Authority Office / Desk</label>
                  <input
                    id="pmtl-corr-desk"
                    type="text"
                    value={corrDraft.authorityDesk}
                    onChange={(e) =>
                      setCorrDraft((p) => ({ ...p, authorityDesk: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-corr-due">Follow-Up Due Date</label>
                  <input
                    id="pmtl-corr-due"
                    type="date"
                    value={corrDraft.responseDueDate}
                    onChange={(e) =>
                      setCorrDraft((p) => ({ ...p, responseDueDate: e.target.value }))
                    }
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-corr-status">Current Status</label>
                  <input
                    id="pmtl-corr-status"
                    type="text"
                    value={corrDraft.status}
                    onChange={(e) => setCorrDraft((p) => ({ ...p, status: e.target.value }))}
                  />
                </div>
              </div>
              <div className="pmtl-field">
                <label htmlFor="pmtl-corr-summary">Summary of Objection or Reply</label>
                <textarea
                  id="pmtl-corr-summary"
                  value={corrDraft.summary}
                  onChange={(e) => setCorrDraft((p) => ({ ...p, summary: e.target.value }))}
                />
              </div>
              <div className="pmtl-actions">
                <button type="submit" className="pmtl-btn pmtl-btn--primary">
                  Add correspondence entry
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* TAB 3: RECONCILIATION & ASSESSMENT REVIEW */}
        <section
          id="pmtl-panel-reconciliation"
          role="tabpanel"
          aria-labelledby="pmtl-tab-reconciliation"
          hidden={activeTab !== 'reconciliation'}
        >
          <section className="pmtl-banner pmtl-banner--warn" data-testid="comparison-disclaimer">
            <strong>Non-Official Comparison Guarantee:</strong> Figures below compare your notice
            against published schedule references and recorded receipts. They are{' '}
            <strong>not an official assessment</strong> (estimated comparison reference only).
          </section>

          <div className="pmtl-kpi-grid">
            <div className="pmtl-kpi" data-testid="metric-total-demanded">
              <span className="pmtl-kpi-label">Total Demanded on Notice</span>
              <span className="pmtl-kpi-value">{formatInr(totals.totalDemandedInr)}</span>
            </div>
            <div className="pmtl-kpi" data-testid="metric-total-paid">
              <span className="pmtl-kpi-label">Total Receipts Recorded</span>
              <span className="pmtl-kpi-value">{formatInr(totals.totalReceiptsPaidInr)}</span>
            </div>
            <div className="pmtl-kpi" data-testid="metric-uncredited">
              <span className="pmtl-kpi-label">Uncredited Partial Payments</span>
              <span className="pmtl-kpi-value">{formatInr(totals.uncreditedReceiptsInr)}</span>
            </div>
            <div className="pmtl-kpi" data-testid="metric-net-after-receipts">
              <span className="pmtl-kpi-label">Net Claimed After All Receipts</span>
              <span className="pmtl-kpi-value">
                {formatInr(totals.netClaimedAfterAllReceiptsInr)}
              </span>
            </div>
          </div>

          <div className="pmtl-panel">
            <h2>Four-Component Assessment &amp; Payment Reconciliation</h2>
            <div className="pmtl-table-wrap">
              <table className="pmtl-table">
                <thead>
                  <tr>
                    <th>Fee Component</th>
                    <th>Demanded on Notice</th>
                    <th>Estimated Schedule Ref</th>
                    <th>Recorded Paid Receipts</th>
                    <th>Difference vs Estimate</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluation.componentBreakdown.map((row) => (
                    <tr key={row.componentId}>
                      <td>
                        <strong>{row.label}</strong>
                        <div className="pmtl-meta">{row.explanation}</div>
                      </td>
                      <td>{formatInr(row.demandedInr)}</td>
                      <td>
                        {row.estimatedReferenceInr !== null
                          ? formatInr(row.estimatedReferenceInr)
                          : 'Verify with authority ledger'}
                      </td>
                      <td>{formatInr(row.paidRecordedInr)}</td>
                      <td>
                        {row.varianceVsEstimateInr !== null
                          ? formatInr(row.varianceVsEstimateInr)
                          : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pmtl-grid-2">
            <article className="pmtl-panel">
              <h3>Late Renewal &amp; Grace Window Check</h3>
              <p className="pmtl-meta">
                Due date: {caseRecord.renewalDueDate || 'Not set'} | Grace period:{' '}
                {lateRenewal.gracePeriodDays} days (until{' '}
                {lateRenewal.graceExpiryDate || 'N/A'})
              </p>
              <p className="pmtl-meta">
                Filing date: {caseRecord.renewalFilingDate || 'Not set'} | Days past due:{' '}
                {lateRenewal.daysPastDue ?? 'N/A'} | Overdue months (ref):{' '}
                {lateRenewal.completedOverdueMonths}
              </p>
              <p className="pmtl-meta">
                Estimated schedule penalty ceiling:{' '}
                <strong>{formatInr(lateRenewal.estimatedReferencePenaltyCeilingInr)}</strong> vs
                demanded <strong>{formatInr(lateRenewal.demandedPenaltyInr)}</strong>
              </p>
            </article>

            <article className="pmtl-panel" data-testid="discrepancy-flags">
              <h3>Detected Objection Grounds &amp; Discrepancy Flags</h3>
              {evaluation.discrepancyFlags.length === 0 ? (
                <p className="pmtl-meta">
                  No major discrepancies flagged for the entered figures. Review missing pages or
                  local circulars directly on the official portal.
                </p>
              ) : (
                <ul>
                  {evaluation.discrepancyFlags.map((flag) => (
                    <li key={flag.id}>
                      <strong>{flag.title}:</strong> {flag.detail}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </div>
        </section>

        {/* TAB 4: DOCUMENT INDEX & CHRONOLOGY */}
        <section
          id="pmtl-panel-index"
          role="tabpanel"
          aria-labelledby="pmtl-tab-index"
          hidden={activeTab !== 'index'}
        >
          <div className="pmtl-panel">
            <h2>1. Add Supporting Evidence Document</h2>
            <form onSubmit={handleAddDocument}>
              <div className="pmtl-grid-3">
                <div className="pmtl-field">
                  <label htmlFor="pmtl-doc-type">Document Type</label>
                  <select
                    id="pmtl-doc-type"
                    value={docDraft.docType}
                    onChange={(e) => setDocDraft((p) => ({ ...p, docType: e.target.value }))}
                  >
                    {DOCUMENT_TYPES.map((dt) => (
                      <option key={dt.id} value={dt.id}>
                        {dt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-doc-title">Document Title</label>
                  <input
                    id="pmtl-doc-title"
                    type="text"
                    value={docDraft.title}
                    onChange={(e) => setDocDraft((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-doc-ref">Reference / Circular No.</label>
                  <input
                    id="pmtl-doc-ref"
                    type="text"
                    value={docDraft.referenceNo}
                    onChange={(e) => setDocDraft((p) => ({ ...p, referenceNo: e.target.value }))}
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-doc-date">Issue Date</label>
                  <input
                    id="pmtl-doc-date"
                    type="date"
                    value={docDraft.issueDate}
                    onChange={(e) => setDocDraft((p) => ({ ...p, issueDate: e.target.value }))}
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-doc-missing">Missing Pages (if partial)</label>
                  <input
                    id="pmtl-doc-missing"
                    type="text"
                    value={docDraft.pagesMissing}
                    onChange={(e) => setDocDraft((p) => ({ ...p, pagesMissing: e.target.value }))}
                  />
                </div>
                <div className="pmtl-field">
                  <label htmlFor="pmtl-doc-notes">Verification Note</label>
                  <input
                    id="pmtl-doc-notes"
                    type="text"
                    value={docDraft.notes}
                    onChange={(e) => setDocDraft((p) => ({ ...p, notes: e.target.value }))}
                  />
                </div>
              </div>
              <div className="pmtl-actions">
                <button type="submit" className="pmtl-btn pmtl-btn--primary">
                  Add document to index
                </button>
              </div>
            </form>
          </div>

          <div className="pmtl-panel">
            <h2>2. Generated Document Index (Masked References)</h2>
            <div className="pmtl-table-wrap" data-testid="document-index-table">
              <table className="pmtl-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Code</th>
                    <th>Category</th>
                    <th>Title</th>
                    <th>Masked Ref</th>
                    <th>Date</th>
                    <th>Status &amp; Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluation.documentIndex.map((doc) => (
                    <tr key={`${doc.indexNo}-${doc.docCode}`}>
                      <td>{doc.indexNo}</td>
                      <td>{doc.docCode}</td>
                      <td>{doc.category}</td>
                      <td>{doc.title}</td>
                      <td>{doc.referenceMasked}</td>
                      <td>{doc.issueDate}</td>
                      <td>
                        <strong>{doc.completenessStatus}</strong>
                        {doc.missingDetail && (
                          <div className="pmtl-meta">Gap: {doc.missingDetail}</div>
                        )}
                        <div className="pmtl-meta">{doc.verificationNote}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pmtl-panel" data-testid="followup-chronology">
            <h2>3. Follow-Up Chronology &amp; Next Actions</h2>
            <ol className="pmtl-timeline">
              {evaluation.chronology.events.map((ev, index) => (
                <li key={`${ev.date}-${ev.stage}-${index}`}>
                  <strong>
                    {ev.date} — [{ev.stage}] {ev.title}
                  </strong>
                  <div className="pmtl-meta">{ev.detail}</div>
                </li>
              ))}
            </ol>
            <h3>Recommended Next Follow-Up</h3>
            <ul>
              {evaluation.chronology.nextActions.map((act) => (
                <li key={act.id}>
                  <strong>{act.title}</strong> — {act.targetChannel}
                  {act.portalUrl && isVerifiedOfficialGovUrl(act.portalUrl) && (
                    <>
                      {' '}
                      (
                      <a
                        className="pmtl-link"
                        href={act.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official Portal
                      </a>
                      )
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* TAB 5: OFFICIAL CHANNELS & REDACTED EXPORTS */}
        <section
          id="pmtl-panel-channels"
          role="tabpanel"
          aria-labelledby="pmtl-tab-channels"
          hidden={activeTab !== 'channels'}
        >
          <div className="pmtl-panel" data-testid="verified-channels-list">
            <h2>1. Verified Official Grievance &amp; Appeal Channels ({authority.name})</h2>
            <div className="pmtl-grid-2">
              {evaluation.verifiedChannels.map((ch) => (
                <article key={ch.id} className="pmtl-card">
                  <div className="pmtl-badges">
                    <span className="pmtl-badge pmtl-badge--ok">
                      {ch.hasVerifiedOfficialLink
                        ? `Verified Official (.gov.in / .nic.in) — ${ch.lastVerified}`
                        : 'Verification Pending'}
                    </span>
                  </div>
                  <h3>{ch.officeName}</h3>
                  <p className="pmtl-meta">
                    <strong>{ch.channelRole}:</strong> {ch.appealLevel}
                  </p>
                  <p className="pmtl-meta">{ch.submissionGuidance}</p>
                  {ch.hasVerifiedOfficialLink && (
                    <p>
                      <a
                        className="pmtl-link"
                        href={ch.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open Official Portal ({ch.portalUrl})
                      </a>
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="pmtl-panel" data-testid="redaction-summary">
            <h2>2. Privacy-Redacted Evidence Exports</h2>
            <section className="pmtl-banner pmtl-banner--privacy">
              <strong>Automatic Export Redaction:</strong> {PRIVACY_GUIDANCE_NOTICE}
            </section>
            <div className="pmtl-actions pmtl-no-print">
              <button
                type="button"
                className="pmtl-btn pmtl-btn--primary"
                onClick={() =>
                  downloadFile(
                    `${caseRecord.caseId || 'market-licence'}-objection-brief.txt`,
                    exportsBundle.textExport,
                    'text/plain;charset=utf-8',
                  )
                }
              >
                Download Redacted Brief (.txt)
              </button>
              <button
                type="button"
                className="pmtl-btn"
                onClick={() =>
                  downloadFile(
                    `${caseRecord.caseId || 'market-licence'}-evidence.json`,
                    exportsBundle.jsonExport,
                    'application/json;charset=utf-8',
                  )
                }
              >
                Download Redacted JSON (.json)
              </button>
              <button
                type="button"
                className="pmtl-btn"
                onClick={() =>
                  downloadFile(
                    `${caseRecord.caseId || 'market-licence'}-index-chronology.csv`,
                    exportsBundle.csvExport,
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Download Index &amp; Chronology (.csv)
              </button>
              <button
                type="button"
                className="pmtl-btn"
                onClick={() => typeof window !== 'undefined' && window.print && window.print()}
              >
                Print Brief
              </button>
              <button
                type="button"
                className="pmtl-btn pmtl-btn--danger"
                onClick={handleClearStorage}
              >
                Clear Local Browser Data
              </button>
            </div>
            <h3>Redacted Plain-Text Preview</h3>
            <pre className="pmtl-pre" data-testid="export-preview">
              {exportsBundle.textExport}
            </pre>
          </div>
        </section>
      </div>
    </main>
  );
}
