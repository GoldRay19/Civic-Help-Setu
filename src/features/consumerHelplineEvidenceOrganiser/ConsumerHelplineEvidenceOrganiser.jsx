import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_DIRECTIONS,
  DISPUTE_CATEGORIES,
  FIELD_LIMITS,
  INVOICE_DOC_TYPES,
  INVOICE_STATUSES,
  JURISDICTION_SCOPES,
  OFFICIAL_SOURCES,
  ORGANISER_META,
  PAYMENT_MODE_LABELS,
  PLAIN_LANGUAGE_STEPS,
  PRE_SUBMISSION_CHECKLIST,
} from './catalog.js';
import {
  buildComplaintSummary,
  clearOrganiserState,
  detectSensitiveData,
  evaluateReadiness,
  evaluateSourceFreshness,
  exportEvidenceBundleJson,
  exportRecordsCsv,
  formatInr,
  loadOrganiserState,
  parseAmountInr,
  redactSensitiveText,
  saveOrganiserState,
  sortCommunicationsChronologically,
  validateCommunicationEntry,
  validateInvoiceEntry,
  validatePurchaseDetails,
} from './engine.js';
import './workspace.css';

const TABS = [
  { id: 'overview', label: 'Steps & Overview' },
  { id: 'purchase', label: 'Purchase & Invoices' },
  { id: 'communications', label: 'Communications' },
  { id: 'summary', label: 'Summary & Export' },
  { id: 'sources', label: 'Official Sources' },
];

function nextLocalId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function getLabel(list, id, fallback = 'Not specified') {
  return list.find((item) => item.id === id)?.label || fallback;
}

function badgeClassForFreshness(status) {
  if (status === 'verified') return 'cheo-badge cheo-badge--verified';
  if (status === 'stale' || status === 'conflicting') return 'cheo-badge cheo-badge--warn';
  if (status === 'superseded' || status === 'unavailable') return 'cheo-badge cheo-badge--danger';
  return 'cheo-badge cheo-badge--neutral';
}

function badgeClassForInvoiceStatus(status) {
  if (status === 'ready') return 'cheo-badge cheo-badge--verified';
  if (status === 'needs_redaction') return 'cheo-badge cheo-badge--warn';
  return 'cheo-badge cheo-badge--neutral';
}

function triggerTextDownload(filename, content, mimeType) {
  if (
    typeof window === 'undefined' ||
    typeof Blob === 'undefined' ||
    !window.URL ||
    typeof window.URL.createObjectURL !== 'function'
  ) {
    return { ok: false, error: 'File download is not supported in this browser context.' };
  }
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => {
      try {
        window.URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup errors on restricted browsers.
      }
    }, 0);
    return { ok: true, error: '' };
  } catch {
    return { ok: false, error: 'Could not generate the download file. Try copying the summary text instead.' };
  }
}

export default function ConsumerHelplineEvidenceOrganiser() {
  const initialLoad = useMemo(() => loadOrganiserState(), []);
  const [savedState, setSavedState] = useState(initialLoad.state);
  const [purchaseDraft, setPurchaseDraft] = useState(initialLoad.state.purchase);
  const [purchaseErrors, setPurchaseErrors] = useState({});
  const [purchaseRedactionNotice, setPurchaseRedactionNotice] = useState('');

  const [invoiceDraft, setInvoiceDraft] = useState({
    label: '',
    docType: 'tax_invoice',
    issueDate: '',
    fileRef: '',
    status: 'ready',
    notes: '',
  });
  const [invoiceErrors, setInvoiceErrors] = useState({});
  const [invoiceRedactionNotice, setInvoiceRedactionNotice] = useState('');

  const [commDraft, setCommDraft] = useState({
    date: '',
    channel: 'email',
    direction: 'sent',
    counterpart: '',
    summary: '',
    promisedAction: '',
    followUpDate: '',
  });
  const [commErrors, setCommErrors] = useState({});
  const [commRedactionNotice, setCommRedactionNotice] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [storageWarning, setStorageWarning] = useState(initialLoad.warning);
  const [confirmClear, setConfirmClear] = useState(false);

  const tabRefs = useRef([]);

  useEffect(() => {
    setPurchaseDraft(savedState.purchase);
  }, [savedState.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const asOfDate = savedState.asOfDate || ORGANISER_META.defaultAsOfDate;
  const activeJurisdiction =
    JURISDICTION_SCOPES.find((j) => j.id === savedState.jurisdictionScope) || JURISDICTION_SCOPES[0];

  const livePurchaseSensitiveFindings = useMemo(() => {
    const combined = [
      purchaseDraft.sellerName,
      purchaseDraft.itemSummary,
      purchaseDraft.orderReference,
      purchaseDraft.issueNotes,
      purchaseDraft.reliefRequested,
    ].join(' ');
    return detectSensitiveData(combined);
  }, [purchaseDraft]);

  const readiness = useMemo(
    () => evaluateReadiness(savedState, asOfDate),
    [savedState, asOfDate],
  );

  const sortedCommunications = useMemo(
    () => sortCommunicationsChronologically(savedState.communications),
    [savedState.communications],
  );

  const summaryText = useMemo(
    () => buildComplaintSummary(savedState, asOfDate),
    [savedState, asOfDate],
  );

  const evaluatedSources = useMemo(
    () =>
      OFFICIAL_SOURCES.map((source) => ({
        ...source,
        freshness: evaluateSourceFreshness(source, asOfDate),
      })),
    [asOfDate],
  );

  const filteredSources = useMemo(() => {
    if (sourceFilter === 'verified') {
      return evaluatedSources.filter((src) => !src.freshness.caution);
    }
    if (sourceFilter === 'caution') {
      return evaluatedSources.filter((src) => src.freshness.caution);
    }
    return evaluatedSources;
  }, [evaluatedSources, sourceFilter]);

  function persistState(next, message) {
    const result = saveOrganiserState(next);
    setSavedState(result.state);
    setStorageWarning(result.warning || '');
    if (message) setStatusMessage(message);
    return result;
  }

  function handleTabKeyDown(event, index) {
    let targetIndex = -1;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') targetIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TABS.length - 1;
    if (targetIndex < 0) return;

    event.preventDefault();
    setActiveTab(TABS[targetIndex].id);
    tabRefs.current[targetIndex]?.focus();
  }

  function handlePurchaseFieldChange(field, value) {
    setPurchaseDraft((prev) => ({ ...prev, [field]: value }));
    setPurchaseErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleSavePurchase(event) {
    event.preventDefault();
    setErrorBanner('');
    setPurchaseRedactionNotice('');
    const check = validatePurchaseDetails(purchaseDraft, asOfDate);
    if (!check.valid) {
      setPurchaseErrors(check.errors);
      setStatusMessage('Fix the highlighted purchase details before saving.');
      return;
    }

    const sanitizedPurchase = {
      ...purchaseDraft,
      sellerName: redactSensitiveText(purchaseDraft.sellerName, {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      itemSummary: redactSensitiveText(purchaseDraft.itemSummary, {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      orderReference: redactSensitiveText(purchaseDraft.orderReference, {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      reliefRequested: redactSensitiveText(purchaseDraft.reliefRequested, {
        max: 400,
        multiline: true,
      }),
      issueNotes: redactSensitiveText(purchaseDraft.issueNotes, {
        max: FIELD_LIMITS.summaryText,
        multiline: true,
      }),
      amountPaidInr: check.parsedAmount === null ? '' : String(check.parsedAmount),
    };

    const categories = Array.from(
      new Set(check.sensitiveFields.flatMap((entry) => entry.findings)),
    );
    if (categories.length > 0) {
      setPurchaseRedactionNotice(
        `Sensitive details were redacted before saving: ${categories.join(', ')}. Do not store payment credentials.`,
      );
    }

    setPurchaseErrors({});
    setPurchaseDraft(sanitizedPurchase);
    persistState(
      { ...savedState, purchase: sanitizedPurchase },
      categories.length > 0
        ? 'Purchase details saved with sensitive information redacted.'
        : 'Purchase details saved locally.',
    );
  }

  function handleAddInvoice(event) {
    event.preventDefault();
    setErrorBanner('');
    setInvoiceRedactionNotice('');
    if (savedState.invoices.length >= FIELD_LIMITS.maxInvoices) {
      setInvoiceErrors({ label: `Limit of ${FIELD_LIMITS.maxInvoices} evidence items reached.` });
      return;
    }

    const check = validateInvoiceEntry(invoiceDraft, asOfDate);
    if (!check.valid) {
      setInvoiceErrors(check.errors);
      setStatusMessage('Fix the highlighted invoice or evidence fields.');
      return;
    }

    const item = {
      id: nextLocalId('inv'),
      label: redactSensitiveText(invoiceDraft.label, {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      docType: invoiceDraft.docType,
      issueDate: invoiceDraft.issueDate.trim(),
      fileRef: redactSensitiveText(invoiceDraft.fileRef, {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      status: invoiceDraft.status,
      notes: redactSensitiveText(invoiceDraft.notes, { max: 300, multiline: false }),
    };

    if (check.sensitiveFindings.length > 0) {
      setInvoiceRedactionNotice(
        `Sensitive details were redacted from this evidence entry: ${check.sensitiveFindings.join(', ')}.`,
      );
    }

    setInvoiceErrors({});
    setInvoiceDraft({
      label: '',
      docType: 'tax_invoice',
      issueDate: '',
      fileRef: '',
      status: 'ready',
      notes: '',
    });
    persistState(
      { ...savedState, invoices: [...savedState.invoices, item] },
      `Added evidence record: ${item.label}.`,
    );
  }

  function handleCycleInvoiceStatus(id, nextStatus) {
    const nextInvoices = savedState.invoices.map((item) =>
      item.id === id ? { ...item, status: nextStatus } : item,
    );
    persistState({ ...savedState, invoices: nextInvoices }, 'Updated evidence status.');
  }

  function handleRemoveInvoice(id) {
    const nextInvoices = savedState.invoices.filter((item) => item.id !== id);
    persistState({ ...savedState, invoices: nextInvoices }, 'Removed evidence record.');
  }

  function handleAddCommunication(event) {
    event.preventDefault();
    setErrorBanner('');
    setCommRedactionNotice('');
    if (savedState.communications.length >= FIELD_LIMITS.maxCommunications) {
      setCommErrors({
        summary: `Limit of ${FIELD_LIMITS.maxCommunications} communication records reached.`,
      });
      return;
    }

    const check = validateCommunicationEntry(commDraft, asOfDate);
    if (!check.valid) {
      setCommErrors(check.errors);
      setStatusMessage('Fix the highlighted communication record fields.');
      return;
    }

    const entry = {
      id: nextLocalId('comm'),
      date: commDraft.date.trim(),
      channel: commDraft.channel,
      direction: commDraft.direction,
      counterpart: redactSensitiveText(commDraft.counterpart, {
        max: FIELD_LIMITS.shortText,
        multiline: false,
      }),
      summary: redactSensitiveText(commDraft.summary, {
        max: FIELD_LIMITS.summaryText,
        multiline: true,
      }),
      promisedAction: redactSensitiveText(commDraft.promisedAction, {
        max: 240,
        multiline: false,
      }),
      followUpDate: commDraft.followUpDate.trim(),
    };

    if (check.sensitiveFindings.length > 0) {
      setCommRedactionNotice(
        `Sensitive details were redacted from this communication note: ${check.sensitiveFindings.join(', ')}.`,
      );
    }

    setCommErrors({});
    setCommDraft({
      date: '',
      channel: 'email',
      direction: 'sent',
      counterpart: '',
      summary: '',
      promisedAction: '',
      followUpDate: '',
    });
    persistState(
      { ...savedState, communications: [...savedState.communications, entry] },
      `Added communication record for ${entry.date}.`,
    );
  }

  function handleRemoveCommunication(id) {
    const nextComms = savedState.communications.filter((item) => item.id !== id);
    persistState({ ...savedState, communications: nextComms }, 'Removed communication record.');
  }

  function handleToggleCheck(id) {
    const exists = savedState.checkedIds.includes(id);
    const nextIds = exists
      ? savedState.checkedIds.filter((item) => item !== id)
      : [...savedState.checkedIds, id];
    persistState({ ...savedState, checkedIds: nextIds }, 'Updated pre-submission checklist.');
  }

  function handleExport(kind) {
    setErrorBanner('');
    let result;
    if (kind === 'json') {
      result = triggerTextDownload(
        'consumer-complaint-evidence-bundle.json',
        exportEvidenceBundleJson(savedState, asOfDate),
        'application/json;charset=utf-8',
      );
    } else if (kind === 'csv') {
      result = triggerTextDownload(
        'consumer-complaint-evidence-log.csv',
        exportRecordsCsv(savedState),
        'text/csv;charset=utf-8',
      );
    } else {
      result = triggerTextDownload(
        'consumer-complaint-summary.txt',
        summaryText,
        'text/plain;charset=utf-8',
      );
    }
    if (!result.ok) {
      setErrorBanner(result.error);
      setStatusMessage(result.error);
      return;
    }
    setStatusMessage(`Exported redacted ${kind.toUpperCase()} file.`);
  }

  async function handleCopySummary() {
    setErrorBanner('');
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      const msg = 'Clipboard copy is unavailable here. Select the summary text manually or download the TXT file.';
      setErrorBanner(msg);
      setStatusMessage(msg);
      return;
    }
    try {
      await navigator.clipboard.writeText(summaryText);
      setStatusMessage('Copied redacted complaint summary to clipboard.');
    } catch {
      const msg = 'Could not copy to clipboard. Permission may be blocked — download the TXT file instead.';
      setErrorBanner(msg);
      setStatusMessage(msg);
    }
  }

  function handleConfirmClearData() {
    const result = clearOrganiserState();
    setSavedState(result.state);
    setPurchaseDraft(result.state.purchase);
    setPurchaseErrors({});
    setInvoiceErrors({});
    setCommErrors({});
    setPurchaseRedactionNotice('');
    setInvoiceRedactionNotice('');
    setCommRedactionNotice('');
    setErrorBanner(result.warning || '');
    setStorageWarning('');
    setConfirmClear(false);
    setStatusMessage('Cleared local evidence draft from this device.');
  }

  const savedAmount = parseAmountInr(savedState.purchase.amountPaidInr);

  return (
    <div className="cheo-shell">
      <a className="cheo-skip-link" href="#cheo-main-content">
        Skip to evidence organiser
      </a>

      <div className="cheo-container">
        <header className="cheo-hero">
          <p className="cheo-eyebrow">Civic Preparation Tool · Issue #7891</p>
          <h1>Consumer helpline complaint evidence organiser</h1>
          <p className="cheo-lead">
            Organise purchase details, invoices, communication records, and a neutral complaint
            summary on your own device before contacting official consumer grievance channels.
          </p>

          <div className="cheo-banner cheo-banner--info" role="note">
            <strong>Independent preparation workspace:</strong> Civic Help Setu is not a government
            portal, helpline, legal service, or Consumer Commission. It does not file complaints or
            guarantee refunds, timelines, or legal outcomes.
          </div>

          <div className="cheo-banner cheo-banner--privacy" role="note">
            <strong>Do not enter sensitive payment credentials:</strong> Never type card numbers,
            CVV/CVC, expiry dates, OTPs, PINs, UPI IDs, bank account numbers, IFSC codes, or
            passwords. Only record broad payment methods (for example, “UPI” or “Card”). Detected
            credentials are redacted before saving or exporting.
          </div>

          {storageWarning && (
            <div className="cheo-banner cheo-banner--privacy" role="alert">
              {storageWarning}
            </div>
          )}

          {errorBanner && (
            <div className="cheo-banner cheo-banner--error" role="alert">
              {errorBanner}
            </div>
          )}

          <div className="cheo-meta-bar">
            <div className="cheo-field">
              <label htmlFor="cheo-jurisdiction">Jurisdiction scope</label>
              <select
                id="cheo-jurisdiction"
                value={savedState.jurisdictionScope}
                onChange={(e) =>
                  persistState(
                    { ...savedState, jurisdictionScope: e.target.value },
                    'Updated jurisdiction scope.',
                  )
                }
              >
                {JURISDICTION_SCOPES.map((scope) => (
                  <option key={scope.id} value={scope.id}>
                    {scope.label}
                  </option>
                ))}
              </select>
              <p className="cheo-field__hint">{activeJurisdiction.guidance}</p>
            </div>

            <div className="cheo-field">
              <label htmlFor="cheo-asof-date">Reference date (freshness &amp; date checks)</label>
              <input
                id="cheo-asof-date"
                type="date"
                value={asOfDate}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  persistState(
                    { ...savedState, asOfDate: val },
                    `Updated reference date to ${val}.`,
                  );
                }}
              />
              <p className="cheo-field__hint">
                Sources older than {ORGANISER_META.staleThresholdDays} days from this date are
                flagged as stale. Active scope badge:{' '}
                <span className="cheo-badge cheo-badge--neutral">{activeJurisdiction.badge}</span>
              </p>
            </div>
          </div>
        </header>

        <div className="cheo-sr-only" role="status" aria-live="polite" aria-atomic="true">
          {statusMessage}
        </div>

        <nav className="cheo-tablist-wrap" aria-label="Evidence organiser sections">
          <div className="cheo-tablist" role="tablist" aria-label="Organiser tabs">
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`cheo-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`cheo-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`cheo-tab${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>

        <main id="cheo-main-content" tabIndex={-1}>
          {activeTab === 'overview' && (
            <section
              id="cheo-panel-overview"
              role="tabpanel"
              aria-labelledby="cheo-tab-overview"
              className="cheo-stack"
            >
              <div className="cheo-card">
                <h2>Preparation snapshot</h2>
                <p className="cheo-muted">
                  Tracks what you have organised locally. It does not score legal merits or predict
                  any refund or hearing result.
                </p>
                <div className="cheo-kpi-grid">
                  <div className="cheo-kpi">
                    <div className="cheo-kpi__value">
                      {readiness.purchaseComplete ? 'Complete' : 'Incomplete'}
                    </div>
                    <div className="cheo-kpi__label">Purchase details</div>
                  </div>
                  <div className="cheo-kpi">
                    <div className="cheo-kpi__value">
                      {readiness.readyInvoices}/{readiness.invoiceCount}
                    </div>
                    <div className="cheo-kpi__label">Evidence items ready</div>
                  </div>
                  <div className="cheo-kpi">
                    <div className="cheo-kpi__value">{readiness.communicationCount}</div>
                    <div className="cheo-kpi__label">Communication records</div>
                  </div>
                  <div className="cheo-kpi">
                    <div className="cheo-kpi__value">
                      {readiness.checklistDone}/{readiness.checklistTotal}
                    </div>
                    <div className="cheo-kpi__label">Pre-submission checks</div>
                  </div>
                </div>

                {readiness.missingSteps.length > 0 ? (
                  <>
                    <h3 style={{ marginTop: '1rem' }}>Remaining preparation steps</h3>
                    <ul>
                      {readiness.missingSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="cheo-banner cheo-banner--info">
                    Your draft evidence pack is organised for your personal review before checking
                    official portal instructions.
                  </p>
                )}

                <div className="cheo-actions">
                  <button
                    type="button"
                    className="cheo-btn cheo-btn--primary"
                    onClick={() => setActiveTab('purchase')}
                  >
                    Start with purchase &amp; invoices
                  </button>
                  <button
                    type="button"
                    className="cheo-btn"
                    onClick={() => setActiveTab('sources')}
                  >
                    Check official sources
                  </button>
                </div>
              </div>

              <div className="cheo-card">
                <h2>Plain-language steps</h2>
                <ol className="cheo-steps">
                  {PLAIN_LANGUAGE_STEPS.map((item) => (
                    <li key={item.step} className="cheo-step">
                      <span className="cheo-step__num" aria-hidden="true">
                        {item.step}
                      </span>
                      <div>
                        <h3>{item.title}</h3>
                        <p className="cheo-muted">{item.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          {activeTab === 'purchase' && (
            <section
              id="cheo-panel-purchase"
              role="tabpanel"
              aria-labelledby="cheo-tab-purchase"
              className="cheo-stack"
            >
              <form className="cheo-card" onSubmit={handleSavePurchase} noValidate>
                <h2>Purchase details</h2>
                <p className="cheo-muted">
                  Only enter factual purchase basics. Do not enter card numbers, CVV, OTP, PIN, UPI
                  IDs, bank account numbers, or passwords.
                </p>

                {livePurchaseSensitiveFindings.length > 0 && (
                  <div className="cheo-banner cheo-banner--privacy" role="alert">
                    Sensitive pattern detected ({livePurchaseSensitiveFindings.join(', ')}). Remove
                    it now — it will be redacted if saved.
                  </div>
                )}

                {purchaseRedactionNotice && (
                  <div className="cheo-banner cheo-banner--privacy" role="alert">
                    {purchaseRedactionNotice}
                  </div>
                )}

                {readiness.purchaseWarnings.map((warning) => (
                  <div key={warning} className="cheo-banner cheo-banner--privacy" role="note">
                    {warning}
                  </div>
                ))}

                <div className="cheo-form-grid">
                  <div className="cheo-field">
                    <label htmlFor="cheo-seller">Seller / service provider *</label>
                    <input
                      id="cheo-seller"
                      type="text"
                      value={purchaseDraft.sellerName}
                      maxLength={FIELD_LIMITS.shortText + 20}
                      aria-invalid={Boolean(purchaseErrors.sellerName)}
                      aria-describedby={purchaseErrors.sellerName ? 'cheo-seller-err' : undefined}
                      onChange={(e) => handlePurchaseFieldChange('sellerName', e.target.value)}
                      placeholder="e.g. ABC Electronics Store"
                    />
                    {purchaseErrors.sellerName && (
                      <p id="cheo-seller-err" className="cheo-field__error">
                        {purchaseErrors.sellerName}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-item">Product or service *</label>
                    <input
                      id="cheo-item"
                      type="text"
                      value={purchaseDraft.itemSummary}
                      aria-invalid={Boolean(purchaseErrors.itemSummary)}
                      aria-describedby={purchaseErrors.itemSummary ? 'cheo-item-err' : undefined}
                      onChange={(e) => handlePurchaseFieldChange('itemSummary', e.target.value)}
                      placeholder="e.g. 1.5 ton split air conditioner"
                    />
                    {purchaseErrors.itemSummary && (
                      <p id="cheo-item-err" className="cheo-field__error">
                        {purchaseErrors.itemSummary}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-category">Issue category</label>
                    <select
                      id="cheo-category"
                      value={purchaseDraft.disputeCategory}
                      onChange={(e) => handlePurchaseFieldChange('disputeCategory', e.target.value)}
                    >
                      {DISPUTE_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-purchase-date">Purchase date *</label>
                    <input
                      id="cheo-purchase-date"
                      type="date"
                      value={purchaseDraft.purchaseDate}
                      aria-invalid={Boolean(purchaseErrors.purchaseDate)}
                      aria-describedby={
                        purchaseErrors.purchaseDate ? 'cheo-purchase-date-err' : undefined
                      }
                      onChange={(e) => handlePurchaseFieldChange('purchaseDate', e.target.value)}
                    />
                    {purchaseErrors.purchaseDate && (
                      <p id="cheo-purchase-date-err" className="cheo-field__error">
                        {purchaseErrors.purchaseDate}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-defect-date">Issue / defect date (optional)</label>
                    <input
                      id="cheo-defect-date"
                      type="date"
                      value={purchaseDraft.defectDate}
                      aria-invalid={Boolean(purchaseErrors.defectDate)}
                      aria-describedby={
                        purchaseErrors.defectDate ? 'cheo-defect-date-err' : undefined
                      }
                      onChange={(e) => handlePurchaseFieldChange('defectDate', e.target.value)}
                    />
                    {purchaseErrors.defectDate && (
                      <p id="cheo-defect-date-err" className="cheo-field__error">
                        {purchaseErrors.defectDate}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-amount">Amount paid in INR (optional)</label>
                    <input
                      id="cheo-amount"
                      type="text"
                      inputMode="decimal"
                      value={purchaseDraft.amountPaidInr}
                      aria-invalid={Boolean(purchaseErrors.amountPaidInr)}
                      aria-describedby={purchaseErrors.amountPaidInr ? 'cheo-amount-err' : undefined}
                      onChange={(e) => handlePurchaseFieldChange('amountPaidInr', e.target.value)}
                      placeholder="e.g. 32999"
                    />
                    {purchaseErrors.amountPaidInr && (
                      <p id="cheo-amount-err" className="cheo-field__error">
                        {purchaseErrors.amountPaidInr}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-payment-mode">Payment method (broad label only)</label>
                    <select
                      id="cheo-payment-mode"
                      value={purchaseDraft.paymentMode}
                      onChange={(e) => handlePurchaseFieldChange('paymentMode', e.target.value)}
                    >
                      {PAYMENT_MODE_LABELS.map((mode) => (
                        <option key={mode.id} value={mode.id}>
                          {mode.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-order-ref">Order / invoice label (masked)</label>
                    <input
                      id="cheo-order-ref"
                      type="text"
                      value={purchaseDraft.orderReference}
                      onChange={(e) => handlePurchaseFieldChange('orderReference', e.target.value)}
                      placeholder="e.g. Local invoice #INV-A1 (avoid card/account digits)"
                    />
                  </div>

                  <div className="cheo-field cheo-field--full">
                    <label htmlFor="cheo-issue-notes">What went wrong (factual notes)</label>
                    <textarea
                      id="cheo-issue-notes"
                      value={purchaseDraft.issueNotes}
                      onChange={(e) => handlePurchaseFieldChange('issueNotes', e.target.value)}
                      placeholder="Describe the defect, delay, or billing discrepancy neutrally."
                    />
                  </div>

                  <div className="cheo-field cheo-field--full">
                    <label htmlFor="cheo-relief">Remedy / relief requested</label>
                    <textarea
                      id="cheo-relief"
                      value={purchaseDraft.reliefRequested}
                      onChange={(e) => handlePurchaseFieldChange('reliefRequested', e.target.value)}
                      placeholder="e.g. Repair under warranty, replacement, or refund of consideration paid."
                    />
                  </div>
                </div>

                <div className="cheo-actions">
                  <button type="submit" className="cheo-btn cheo-btn--primary">
                    Save purchase details
                  </button>
                  {savedState.purchase.sellerName && (
                    <span className="cheo-muted">
                      Saved: {savedState.purchase.sellerName} (
                      {savedAmount.valid && !savedAmount.empty
                        ? formatInr(savedAmount.value)
                        : 'amount unspecified'}
                      )
                    </span>
                  )}
                </div>
              </form>

              <div className="cheo-card">
                <h2>Invoices &amp; supporting evidence checklist</h2>
                <p className="cheo-muted">
                  Track which documents you have on your device. No files are uploaded to any
                  server.
                </p>

                {invoiceRedactionNotice && (
                  <div className="cheo-banner cheo-banner--privacy" role="alert">
                    {invoiceRedactionNotice}
                  </div>
                )}

                <form onSubmit={handleAddInvoice} noValidate>
                  <div className="cheo-form-grid">
                    <div className="cheo-field">
                      <label htmlFor="cheo-inv-label">Document label *</label>
                      <input
                        id="cheo-inv-label"
                        type="text"
                        value={invoiceDraft.label}
                        aria-invalid={Boolean(invoiceErrors.label)}
                        aria-describedby={invoiceErrors.label ? 'cheo-inv-label-err' : undefined}
                        onChange={(e) => {
                          setInvoiceDraft((prev) => ({ ...prev, label: e.target.value }));
                          setInvoiceErrors((prev) => ({ ...prev, label: undefined }));
                        }}
                        placeholder="e.g. Tax invoice PDF"
                      />
                      {invoiceErrors.label && (
                        <p id="cheo-inv-label-err" className="cheo-field__error">
                          {invoiceErrors.label}
                        </p>
                      )}
                    </div>

                    <div className="cheo-field">
                      <label htmlFor="cheo-inv-type">Document type</label>
                      <select
                        id="cheo-inv-type"
                        value={invoiceDraft.docType}
                        onChange={(e) =>
                          setInvoiceDraft((prev) => ({ ...prev, docType: e.target.value }))
                        }
                      >
                        {INVOICE_DOC_TYPES.map((type) => (
                          <option key={type.id} value={type.id}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cheo-field">
                      <label htmlFor="cheo-inv-date">Document date (optional)</label>
                      <input
                        id="cheo-inv-date"
                        type="date"
                        value={invoiceDraft.issueDate}
                        aria-invalid={Boolean(invoiceErrors.issueDate)}
                        aria-describedby={invoiceErrors.issueDate ? 'cheo-inv-date-err' : undefined}
                        onChange={(e) => {
                          setInvoiceDraft((prev) => ({ ...prev, issueDate: e.target.value }));
                          setInvoiceErrors((prev) => ({ ...prev, issueDate: undefined }));
                        }}
                      />
                      {invoiceErrors.issueDate && (
                        <p id="cheo-inv-date-err" className="cheo-field__error">
                          {invoiceErrors.issueDate}
                        </p>
                      )}
                    </div>

                    <div className="cheo-field">
                      <label htmlFor="cheo-inv-status">Readiness status</label>
                      <select
                        id="cheo-inv-status"
                        value={invoiceDraft.status}
                        onChange={(e) =>
                          setInvoiceDraft((prev) => ({ ...prev, status: e.target.value }))
                        }
                      >
                        {INVOICE_STATUSES.map((status) => (
                          <option key={status.id} value={status.id}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cheo-field">
                      <label htmlFor="cheo-inv-ref">Local filename / folder note</label>
                      <input
                        id="cheo-inv-ref"
                        type="text"
                        value={invoiceDraft.fileRef}
                        onChange={(e) =>
                          setInvoiceDraft((prev) => ({ ...prev, fileRef: e.target.value }))
                        }
                        placeholder="e.g. ac-invoice-masked.pdf"
                      />
                    </div>

                    <div className="cheo-field">
                      <label htmlFor="cheo-inv-notes">Note (optional)</label>
                      <input
                        id="cheo-inv-notes"
                        type="text"
                        value={invoiceDraft.notes}
                        onChange={(e) =>
                          setInvoiceDraft((prev) => ({ ...prev, notes: e.target.value }))
                        }
                        placeholder="e.g. Mask payment digits before upload"
                      />
                    </div>
                  </div>

                  <div className="cheo-actions">
                    <button type="submit" className="cheo-btn cheo-btn--primary">
                      Add evidence record
                    </button>
                  </div>
                </form>

                {savedState.invoices.length === 0 ? (
                  <p className="cheo-muted" style={{ marginTop: '0.85rem' }}>
                    No invoice or evidence records added yet.
                  </p>
                ) : (
                  <ul className="cheo-list">
                    {savedState.invoices.map((doc) => (
                      <li key={doc.id} className="cheo-item">
                        <div className="cheo-item__top">
                          <strong>{doc.label}</strong>
                          <span className={badgeClassForInvoiceStatus(doc.status)}>
                            {getLabel(INVOICE_STATUSES, doc.status)}
                          </span>
                        </div>
                        <p className="cheo-source-meta">
                          {getLabel(INVOICE_DOC_TYPES, doc.docType)}
                          {doc.issueDate ? ` · Date: ${doc.issueDate}` : ''}
                          {doc.fileRef ? ` · File: ${doc.fileRef}` : ''}
                        </p>
                        {doc.notes && <p className="cheo-muted">{doc.notes}</p>}
                        <div className="cheo-actions">
                          <label htmlFor={`cheo-inv-status-${doc.id}`} className="cheo-sr-only">
                            Update status for {doc.label}
                          </label>
                          <select
                            id={`cheo-inv-status-${doc.id}`}
                            value={doc.status}
                            onChange={(e) => handleCycleInvoiceStatus(doc.id, e.target.value)}
                            className="cheo-btn cheo-btn--small"
                          >
                            {INVOICE_STATUSES.map((status) => (
                              <option key={status.id} value={status.id}>
                                {status.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="cheo-btn cheo-btn--small cheo-btn--danger"
                            onClick={() => handleRemoveInvoice(doc.id)}
                          >
                            Remove {doc.label}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {activeTab === 'communications' && (
            <section
              id="cheo-panel-communications"
              role="tabpanel"
              aria-labelledby="cheo-tab-communications"
              className="cheo-stack"
            >
              <form className="cheo-card" onSubmit={handleAddCommunication} noValidate>
                <h2>Log a communication record</h2>
                <p className="cheo-muted">
                  Entries sort chronologically automatically. Sensitive phone numbers, emails, IDs,
                  and payment credentials are redacted when added.
                </p>

                {commRedactionNotice && (
                  <div className="cheo-banner cheo-banner--privacy" role="alert">
                    {commRedactionNotice}
                  </div>
                )}

                <div className="cheo-form-grid">
                  <div className="cheo-field">
                    <label htmlFor="cheo-comm-date">Date *</label>
                    <input
                      id="cheo-comm-date"
                      type="date"
                      value={commDraft.date}
                      aria-invalid={Boolean(commErrors.date)}
                      aria-describedby={commErrors.date ? 'cheo-comm-date-err' : undefined}
                      onChange={(e) => {
                        setCommDraft((prev) => ({ ...prev, date: e.target.value }));
                        setCommErrors((prev) => ({ ...prev, date: undefined }));
                      }}
                    />
                    {commErrors.date && (
                      <p id="cheo-comm-date-err" className="cheo-field__error">
                        {commErrors.date}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-comm-channel">Channel</label>
                    <select
                      id="cheo-comm-channel"
                      value={commDraft.channel}
                      onChange={(e) =>
                        setCommDraft((prev) => ({ ...prev, channel: e.target.value }))
                      }
                    >
                      {COMMUNICATION_CHANNELS.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-comm-direction">Direction</label>
                    <select
                      id="cheo-comm-direction"
                      value={commDraft.direction}
                      onChange={(e) =>
                        setCommDraft((prev) => ({ ...prev, direction: e.target.value }))
                      }
                    >
                      {COMMUNICATION_DIRECTIONS.map((dir) => (
                        <option key={dir.id} value={dir.id}>
                          {dir.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-comm-counterpart">Counterpart / desk label</label>
                    <input
                      id="cheo-comm-counterpart"
                      type="text"
                      value={commDraft.counterpart}
                      onChange={(e) =>
                        setCommDraft((prev) => ({ ...prev, counterpart: e.target.value }))
                      }
                      placeholder="e.g. Seller grievance officer"
                    />
                  </div>

                  <div className="cheo-field cheo-field--full">
                    <label htmlFor="cheo-comm-summary">Factual summary *</label>
                    <textarea
                      id="cheo-comm-summary"
                      value={commDraft.summary}
                      aria-invalid={Boolean(commErrors.summary)}
                      aria-describedby={commErrors.summary ? 'cheo-comm-summary-err' : undefined}
                      onChange={(e) => {
                        setCommDraft((prev) => ({ ...prev, summary: e.target.value }));
                        setCommErrors((prev) => ({ ...prev, summary: undefined }));
                      }}
                      placeholder="Record what was asked, replied, or left unanswered."
                    />
                    {commErrors.summary && (
                      <p id="cheo-comm-summary-err" className="cheo-field__error">
                        {commErrors.summary}
                      </p>
                    )}
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-comm-promise">Promised action / reply status</label>
                    <input
                      id="cheo-comm-promise"
                      type="text"
                      value={commDraft.promisedAction}
                      onChange={(e) =>
                        setCommDraft((prev) => ({ ...prev, promisedAction: e.target.value }))
                      }
                      placeholder="e.g. Technician visit promised within 5 days"
                    />
                  </div>

                  <div className="cheo-field">
                    <label htmlFor="cheo-comm-followup">Follow-up date (optional)</label>
                    <input
                      id="cheo-comm-followup"
                      type="date"
                      value={commDraft.followUpDate}
                      aria-invalid={Boolean(commErrors.followUpDate)}
                      aria-describedby={
                        commErrors.followUpDate ? 'cheo-comm-followup-err' : undefined
                      }
                      onChange={(e) => {
                        setCommDraft((prev) => ({ ...prev, followUpDate: e.target.value }));
                        setCommErrors((prev) => ({ ...prev, followUpDate: undefined }));
                      }}
                    />
                    {commErrors.followUpDate && (
                      <p id="cheo-comm-followup-err" className="cheo-field__error">
                        {commErrors.followUpDate}
                      </p>
                    )}
                  </div>
                </div>

                <div className="cheo-actions">
                  <button type="submit" className="cheo-btn cheo-btn--primary">
                    Add communication record
                  </button>
                </div>
              </form>

              <div className="cheo-card">
                <h2>Chronological timeline ({sortedCommunications.length})</h2>
                {sortedCommunications.length === 0 ? (
                  <p className="cheo-muted">No communication records logged yet.</p>
                ) : (
                  <ol className="cheo-list">
                    {sortedCommunications.map((entry) => (
                      <li key={entry.id} className="cheo-item">
                        <div className="cheo-item__top">
                          <strong>
                            {entry.date} — {getLabel(COMMUNICATION_CHANNELS, entry.channel)}
                          </strong>
                          <span className="cheo-badge cheo-badge--neutral">{entry.direction}</span>
                        </div>
                        {entry.counterpart && (
                          <p className="cheo-source-meta">With: {entry.counterpart}</p>
                        )}
                        <p className="cheo-muted">{entry.summary}</p>
                        {(entry.promisedAction || entry.followUpDate) && (
                          <p className="cheo-source-meta">
                            {entry.promisedAction ? `Next/promised: ${entry.promisedAction}` : ''}
                            {entry.promisedAction && entry.followUpDate ? ' · ' : ''}
                            {entry.followUpDate ? `Follow-up: ${entry.followUpDate}` : ''}
                          </p>
                        )}
                        <div className="cheo-actions">
                          <button
                            type="button"
                            className="cheo-btn cheo-btn--small cheo-btn--danger"
                            onClick={() => handleRemoveCommunication(entry.id)}
                          >
                            Remove entry from {entry.date}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>
          )}

          {activeTab === 'summary' && (
            <section
              id="cheo-panel-summary"
              role="tabpanel"
              aria-labelledby="cheo-tab-summary"
              className="cheo-stack"
            >
              <div className="cheo-card">
                <h2>Pre-submission checklist</h2>
                <ul className="cheo-checklist">
                  {PRE_SUBMISSION_CHECKLIST.map((item) => (
                    <li key={item.id} className="cheo-check-item">
                      <input
                        id={`cheo-check-${item.id}`}
                        type="checkbox"
                        checked={savedState.checkedIds.includes(item.id)}
                        onChange={() => handleToggleCheck(item.id)}
                      />
                      <label htmlFor={`cheo-check-${item.id}`}>{item.label}</label>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="cheo-card">
                <h2>Redacted complaint summary &amp; exports</h2>
                <p className="cheo-muted">
                  Review this plain-language draft carefully before using any official grievance
                  portal. CSV exports neutralize spreadsheet formulas; JSON and TXT exports strip
                  URL query parameters and redact detected sensitive patterns.
                </p>

                <div className="cheo-actions">
                  <button
                    type="button"
                    className="cheo-btn cheo-btn--primary"
                    onClick={() => handleExport('json')}
                  >
                    Export JSON bundle
                  </button>
                  <button
                    type="button"
                    className="cheo-btn"
                    onClick={() => handleExport('txt')}
                  >
                    Export TXT summary
                  </button>
                  <button
                    type="button"
                    className="cheo-btn"
                    onClick={() => handleExport('csv')}
                  >
                    Export CSV log
                  </button>
                  <button type="button" className="cheo-btn" onClick={handleCopySummary}>
                    Copy summary text
                  </button>
                </div>

                <pre className="cheo-summary-pre" aria-label="Generated complaint summary draft">
                  {summaryText}
                </pre>

                <div className="cheo-actions" style={{ marginTop: '1.1rem' }}>
                  {!confirmClear ? (
                    <button
                      type="button"
                      className="cheo-btn cheo-btn--danger"
                      onClick={() => setConfirmClear(true)}
                    >
                      Clear local data
                    </button>
                  ) : (
                    <>
                      <span className="cheo-muted">Remove all locally saved entries?</span>
                      <button
                        type="button"
                        className="cheo-btn cheo-btn--danger"
                        onClick={handleConfirmClearData}
                      >
                        Confirm clear
                      </button>
                      <button
                        type="button"
                        className="cheo-btn"
                        onClick={() => setConfirmClear(false)}
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'sources' && (
            <section
              id="cheo-panel-sources"
              role="tabpanel"
              aria-labelledby="cheo-tab-sources"
              className="cheo-stack"
            >
              <div className="cheo-card">
                <h2>Official government sources &amp; verification status</h2>
                <p className="cheo-muted">
                  Only verified repository-checked official links are listed. Legacy, unavailable,
                  stale, conflicting, and incomplete local entries are shown transparently without
                  inventing URLs, hours, or fees.
                </p>

                <div className="cheo-filter-row" role="group" aria-label="Filter official sources">
                  {[
                    ['all', 'All sources'],
                    ['verified', 'Active verified'],
                    ['caution', 'Stale, legacy & warnings'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`cheo-btn cheo-btn--small${
                        sourceFilter === id ? ' cheo-btn--primary' : ''
                      }`}
                      aria-pressed={sourceFilter === id}
                      onClick={() => setSourceFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <ul className="cheo-list">
                  {filteredSources.map((src) => (
                    <li key={src.id} className="cheo-item">
                      <div className="cheo-item__top">
                        <h3>{src.title}</h3>
                        <div className="cheo-badges">
                          <span className={badgeClassForFreshness(src.freshness.status)}>
                            {src.freshness.label}
                          </span>
                          <span className="cheo-badge cheo-badge--neutral">
                            {src.jurisdictionLabel}
                          </span>
                        </div>
                      </div>

                      <p className="cheo-source-meta">
                        <strong>Authority:</strong> {src.issuingAuthority} ·{' '}
                        <strong>Rule/version:</strong> {src.ruleVersion}
                      </p>

                      <p className="cheo-source-meta">
                        <strong>Last verified:</strong>{' '}
                        {src.lastVerifiedDate || 'Unavailable — confirm directly'}
                      </p>

                      {src.freshness.url ? (
                        <p className="cheo-source-meta">
                          <strong>Official URL:</strong>{' '}
                          <a
                            href={src.freshness.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {src.freshness.url}
                          </a>
                        </p>
                      ) : (
                        <p className="cheo-source-meta">
                          <strong>Official URL:</strong> Not listed — verify with the local
                          commission registry directly.
                        </p>
                      )}

                      {src.supersedeNote && (
                        <p className="cheo-banner cheo-banner--privacy">{src.supersedeNote}</p>
                      )}
                      <p className="cheo-muted">{src.note}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
