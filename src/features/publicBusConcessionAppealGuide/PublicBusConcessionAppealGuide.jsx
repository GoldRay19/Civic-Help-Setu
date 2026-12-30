import { useMemo, useRef, useState } from 'react';
import {
  CARD_STATUSES,
  GUIDE_META,
  OFFICIAL_SOURCES,
  OPERATORS,
  PASS_CATEGORIES,
  REJECTION_REASONS,
} from './data.js';
import {
  buildAppealSummaryText,
  evaluateSource,
  getChecklistProgress,
  getGuideSnapshot,
  validateAppealPrepInput,
} from './engine.js';
import './workspace.css';

const TABS = [
  { id: 'renewal', label: '1. Renewal guide' },
  { id: 'checklist', label: '2. Evidence checklist' },
  { id: 'appeal', label: '3. Rejection & appeal' },
  { id: 'sources', label: '4. Official sources' },
];

function StatusBadge({ status, label }) {
  const tone =
    status === 'verified'
      ? 'pbca-badge--verified'
      : status === 'stale'
        ? 'pbca-badge--stale'
        : 'pbca-badge--unavailable';
  return <span className={`pbca-badge ${tone}`}>{label}</span>;
}

function SourceLink({ source }) {
  if (!source?.hasSafeUrl) {
    return (
      <span className="pbca-meta pbca-meta--warn">
        Official URL unavailable — confirm via{' '}
        <a
          className="pbca-link"
          href="https://services.india.gov.in/"
          target="_blank"
          rel="noopener noreferrer"
        >
          services.india.gov.in
        </a>{' '}
        or your local depot.
      </span>
    );
  }
  return (
    <a
      className="pbca-link"
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {source.url}
      <span className="pbca-sr-only"> (opens official external site in a new tab)</span>
    </a>
  );
}

export default function PublicBusConcessionAppealGuide({
  referenceDate = GUIDE_META.defaultReferenceDate,
  initialOperatorId = 'delhi_dtc',
  initialCategoryId = 'student',
  initialReasonId = 'institution_attestation',
  initialCardStatus = 'expiring_soon',
  initialError = '',
}) {
  const [operatorId, setOperatorId] = useState(initialOperatorId);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [reasonId, setReasonId] = useState(initialReasonId);
  const [cardStatus, setCardStatus] = useState(initialCardStatus);
  const [activeTab, setActiveTab] = useState('renewal');
  const [checkedIds, setCheckedIds] = useState([]);
  const [incidentDate, setIncidentDate] = useState('');
  const [routeHint, setRouteHint] = useState('');
  const [summary, setSummary] = useState('');
  const [generatedNote, setGeneratedNote] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [loadError, setLoadError] = useState(initialError);

  const tabRefs = useRef([]);

  const snapshot = useMemo(
    () =>
      getGuideSnapshot({
        operatorId,
        categoryId,
        reasonId,
        cardStatus,
        referenceDate,
      }),
    [operatorId, categoryId, reasonId, cardStatus, referenceDate],
  );

  const progress = useMemo(
    () => getChecklistProgress(snapshot.evidenceChecklist, checkedIds),
    [snapshot.evidenceChecklist, checkedIds],
  );

  const checklistGroups = useMemo(() => {
    const groups = new Map();
    snapshot.evidenceChecklist.forEach((item) => {
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group).push(item);
    });
    return Array.from(groups.entries());
  }, [snapshot.evidenceChecklist]);

  const prepValidation = useMemo(
    () =>
      validateAppealPrepInput({
        incidentDate,
        routeHint,
        summary,
        referenceDate,
      }),
    [incidentDate, routeHint, summary, referenceDate],
  );

  const evaluatedSources = useMemo(
    () => OFFICIAL_SOURCES.map((source) => evaluateSource(source, referenceDate)),
    [referenceDate],
  );

  function toggleChecklistItem(itemId) {
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleGenerateSummary() {
    if (!prepValidation.isValid) {
      setGeneratedNote('');
      setStatusMessage('Fix the highlighted form errors before generating the note.');
      return;
    }
    const text = buildAppealSummaryText({
      snapshot,
      checkedIds,
      prepInput: { incidentDate, routeHint, summary },
    });
    setGeneratedNote(text);
    setStatusMessage(
      prepValidation.sensitiveFindings.length > 0
        ? 'Redacted preparation note generated. Sensitive patterns were masked.'
        : 'Preparation note generated locally in this browser tab.',
    );
  }

  async function handleCopySummary() {
    if (!generatedNote) return;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(generatedNote);
      setStatusMessage('Redacted note copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard access unavailable. Select and copy the note text manually.');
    }
  }

  function handleDownloadSummary() {
    if (!generatedNote) return;
    try {
      const blob = new Blob([generatedNote], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `bus-concession-appeal-note-${snapshot.operator.id}.txt`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatusMessage('Redacted note downloaded.');
    } catch {
      setStatusMessage('Download unavailable in this browser. Copy the note text manually.');
    }
  }

  function handleClearDraft() {
    setIncidentDate('');
    setRouteHint('');
    setSummary('');
    setGeneratedNote('');
    setCheckedIds([]);
    setStatusMessage('Draft and checklist cleared.');
  }

  function handleRetryLoad() {
    setLoadError('');
    setStatusMessage('Guide catalog loaded.');
  }

  return (
    <div className="pbca-shell">
      <a href="#pbca-main" className="pbca-skip-link">
        Skip to guide content
      </a>

      <main id="pbca-main" className="pbca-container">
        <header className="pbca-hero">
          <p className="pbca-eyebrow">Public Transport · Concession Pass Guide</p>
          <h1>Public bus concession pass renewal and rejection appeal guide</h1>
          <p className="pbca-lead">
            Understand official renewal steps, required evidence checklists, and appeal routes
            after a rejection — tailored to your passenger category and bus operator without
            guessing fees, deadlines, or outcomes.
          </p>
          <div className="pbca-banner pbca-banner--safeguard" role="note">
            <strong>Important safeguard:</strong> {GUIDE_META.scopeNotice}
          </div>
          <div className="pbca-banner pbca-banner--info" role="note">
            <strong>Scope boundary:</strong> {GUIDE_META.modalBoundaryNotice}
          </div>
        </header>

        {loadError ? (
          <section className="pbca-card pbca-card--error" role="alert">
            <h2>Unable to display guide configuration</h2>
            <p>{loadError}</p>
            <div className="pbca-actions">
              <button type="button" className="pbca-btn pbca-btn--primary" onClick={handleRetryLoad}>
                Retry loading guide
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="pbca-card" aria-labelledby="pbca-config-heading">
              <div className="pbca-card__head">
                <h2 id="pbca-config-heading">Step 1: Select jurisdiction and passenger profile</h2>
                <span className="pbca-chip">Reference date: {referenceDate}</span>
              </div>

              <div className="pbca-form-grid">
                <div className="pbca-field">
                  <label htmlFor="pbca-operator">State / Bus Operator</label>
                  <select
                    id="pbca-operator"
                    value={operatorId}
                    onChange={(e) => {
                      setOperatorId(e.target.value);
                      setGeneratedNote('');
                    }}
                  >
                    {OPERATORS.map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.state} — {op.code} ({op.jurisdictionLabel.split(' · ')[0]})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pbca-field">
                  <label htmlFor="pbca-category">Passenger Category</label>
                  <select
                    id="pbca-category"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setGeneratedNote('');
                    }}
                  >
                    {PASS_CATEGORIES.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pbca-field">
                  <label htmlFor="pbca-status">Current Pass Status</label>
                  <select
                    id="pbca-status"
                    value={cardStatus}
                    onChange={(e) => {
                      setCardStatus(e.target.value);
                      setGeneratedNote('');
                    }}
                  >
                    {CARD_STATUSES.map((status) => (
                      <option key={status.id} value={status.id}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pbca-summary-strip" aria-live="polite">
                <span>
                  <strong>Jurisdiction:</strong> {snapshot.operator.jurisdictionLabel}
                </span>
                <StatusBadge
                  status={snapshot.primarySource.effectiveStatus}
                  label={snapshot.primarySource.statusLabel}
                />
                <span className="pbca-meta">
                  Last verified: {snapshot.primarySource.lastVerifiedDate || 'Not verified'}
                </span>
              </div>

              {snapshot.warnings.map((warning) => (
                <div
                  key={warning.id}
                  className={
                    warning.severity === 'unavailable'
                      ? 'pbca-banner pbca-banner--error'
                      : warning.severity === 'stale'
                        ? 'pbca-banner pbca-banner--warn'
                        : 'pbca-banner pbca-banner--info'
                  }
                  role={warning.severity === 'info' ? 'note' : 'alert'}
                >
                  {warning.message}
                </div>
              ))}
            </section>

            <div
              className="pbca-tablist"
              role="tablist"
              aria-label="Guide sections"
            >
              {TABS.map((tab, index) => {
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`pbca-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={`pbca-panel-${tab.id}`}
                    tabIndex={isSelected ? 0 : -1}
                    className={`pbca-tab${isSelected ? ' is-active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'renewal' && (
              <section
                id="pbca-panel-renewal"
                role="tabpanel"
                aria-labelledby="pbca-tab-renewal"
                className="pbca-stack"
              >
                <article className="pbca-card">
                  <h2>Plain-language renewal steps</h2>
                  <p className="pbca-meta">
                    Showing steps for <strong>{snapshot.category.label}</strong> under{' '}
                    <strong>{snapshot.operator.name}</strong>.
                  </p>
                  <ol className="pbca-steps">
                    {snapshot.renewalSteps.map((step) => (
                      <li key={step.id} className="pbca-step-item">
                        <h3>{step.title}</h3>
                        <p>{step.detail}</p>
                      </li>
                    ))}
                  </ol>
                </article>

                <div className="pbca-grid-2">
                  <article className="pbca-card">
                    <h3>Official channel & helplines</h3>
                    <p>
                      <strong>Primary source:</strong> {snapshot.primarySource.title}
                    </p>
                    <p className="pbca-break">
                      <SourceLink source={snapshot.primarySource} />
                    </p>
                    <p className="pbca-meta">
                      Last verified: {snapshot.primarySource.lastVerifiedDate || 'Not verified'}
                    </p>
                    <ul className="pbca-list">
                      {snapshot.operator.helplines.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <h4>Operator-specific notes</h4>
                    <ul className="pbca-list">
                      {snapshot.operator.operatorNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                  </article>

                  <article className="pbca-card pbca-card--warn">
                    <h3>Unverified details — confirm before paying</h3>
                    <p className="pbca-body">
                      These items are not hardcoded because they change by circular or were not
                      verified in a current official fee/SLA notice:
                    </p>
                    <ul className="pbca-list">
                      {snapshot.operator.unverifiedFields.map((field) => (
                        <li key={field}>{field}</li>
                      ))}
                    </ul>
                  </article>
                </div>
              </section>
            )}

            {activeTab === 'checklist' && (
              <section
                id="pbca-panel-checklist"
                role="tabpanel"
                aria-labelledby="pbca-tab-checklist"
                className="pbca-card"
              >
                <div className="pbca-card__head">
                  <h2>Evidence checklist ({snapshot.category.shortLabel})</h2>
                  <span className="pbca-chip">
                    {progress.completed}/{progress.total} ready ({progress.percent}%)
                  </span>
                </div>

                <div
                  className="pbca-progress-track"
                  role="progressbar"
                  aria-label="Evidence checklist completion"
                  aria-valuenow={progress.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="pbca-progress-fill"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <p className="pbca-meta">
                  Required items checked: {progress.requiredCompleted}/{progress.requiredTotal}.{' '}
                  {GUIDE_META.privacyNotice}
                </p>

                {checklistGroups.map(([groupName, items]) => (
                  <fieldset key={groupName} className="pbca-fieldset">
                    <legend>{groupName}</legend>
                    <ul className="pbca-checklist">
                      {items.map((item) => {
                        const checked = checkedIds.includes(item.id);
                        return (
                          <li key={item.id}>
                            <label className={`pbca-check-item${checked ? ' is-checked' : ''}`}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleChecklistItem(item.id)}
                              />
                              <span>
                                <strong>{item.label}</strong>
                                <span className="pbca-check-tags">
                                  <span className="pbca-tag">
                                    {item.required ? 'Required' : 'Optional'}
                                  </span>
                                  {item.sensitive && (
                                    <span className="pbca-tag pbca-tag--warn">
                                      Keep original offline
                                    </span>
                                  )}
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                ))}
              </section>
            )}

            {activeTab === 'appeal' && (
              <section
                id="pbca-panel-appeal"
                role="tabpanel"
                aria-labelledby="pbca-tab-appeal"
                className="pbca-stack"
              >
                <article className="pbca-card">
                  <h2>Rejection reason and corrective steps</h2>
                  <div className="pbca-field">
                    <label htmlFor="pbca-reason">What rejection or issue occurred?</label>
                    <select
                      id="pbca-reason"
                      value={reasonId}
                      onChange={(e) => {
                        setReasonId(e.target.value);
                        setGeneratedNote('');
                      }}
                    >
                      {REJECTION_REASONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <p className="pbca-body">
                    <strong>Common cause:</strong> {snapshot.reason.whyItHappens}
                  </p>
                  <div className="pbca-grid-2">
                    <div>
                      <h3>Steps to fix before escalating</h3>
                      <ol className="pbca-list-ordered">
                        {snapshot.reason.correctiveSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </div>
                    <div>
                      <h3>Evidence to prepare privately</h3>
                      <ul className="pbca-list">
                        {snapshot.reason.evidenceNeeded.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>

                <article className="pbca-card">
                  <h2>Official appeal escalation ladder</h2>
                  <p className="pbca-meta">
                    Follow levels in order and keep acknowledgement dates privately. Escalation
                    does not guarantee approval or reversal.
                  </p>
                  <ol className="pbca-ladder">
                    {snapshot.appealLadder.map((tier) => (
                      <li key={tier.id} className="pbca-ladder-item">
                        <div className="pbca-card__head">
                          <h3>
                            {tier.stepNumber}. {tier.label}
                          </h3>
                          <StatusBadge
                            status={tier.source.effectiveStatus}
                            label={tier.source.statusLabel}
                          />
                        </div>
                        <p className="pbca-body">{tier.description}</p>
                        <p className="pbca-meta">
                          Jurisdiction: {tier.source.jurisdiction} · Last verified:{' '}
                          {tier.source.lastVerifiedDate || 'Not verified'}
                        </p>
                        <p className="pbca-break">
                          <SourceLink source={tier.source} />
                        </p>
                      </li>
                    ))}
                  </ol>
                </article>

                <article className="pbca-card">
                  <h2>Privacy-safe appeal preparation note</h2>
                  <div className="pbca-banner pbca-banner--warn" role="note">
                    {GUIDE_META.privacyNotice}
                  </div>

                  <div className="pbca-form-grid">
                    <div className="pbca-field">
                      <label htmlFor="pbca-incident-date">Date rejection or issue occurred</label>
                      <input
                        id="pbca-incident-date"
                        type="date"
                        value={incidentDate}
                        onChange={(e) => setIncidentDate(e.target.value)}
                        aria-invalid={Boolean(prepValidation.errors.incidentDate)}
                        aria-describedby={
                          prepValidation.errors.incidentDate ? 'pbca-date-error' : undefined
                        }
                      />
                      {prepValidation.errors.incidentDate && (
                        <p id="pbca-date-error" className="pbca-error-text" role="alert">
                          {prepValidation.errors.incidentDate}
                        </p>
                      )}
                    </div>

                    <div className="pbca-field">
                      <label htmlFor="pbca-route-hint">
                        Route / depot area (no card or ID numbers)
                      </label>
                      <input
                        id="pbca-route-hint"
                        type="text"
                        maxLength={120}
                        placeholder="e.g., Central Depot, Ordinary city route"
                        value={routeHint}
                        onChange={(e) => setRouteHint(e.target.value)}
                        aria-invalid={Boolean(prepValidation.errors.routeHint)}
                        aria-describedby={
                          prepValidation.errors.routeHint ? 'pbca-route-error' : undefined
                        }
                      />
                      {prepValidation.errors.routeHint && (
                        <p id="pbca-route-error" className="pbca-error-text" role="alert">
                          {prepValidation.errors.routeHint}
                        </p>
                      )}
                    </div>

                    <div className="pbca-field pbca-field--full">
                      <label htmlFor="pbca-summary">
                        Factual summary of rejection wording (redacted before export)
                      </label>
                      <textarea
                        id="pbca-summary"
                        maxLength={650}
                        placeholder="Describe the rejection remark or portal message without entering pass numbers, Aadhaar, phone, email, OTP, or bank details."
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        aria-invalid={Boolean(prepValidation.errors.summary)}
                        aria-describedby={
                          prepValidation.errors.summary ? 'pbca-summary-error' : undefined
                        }
                      />
                      {prepValidation.errors.summary && (
                        <p id="pbca-summary-error" className="pbca-error-text" role="alert">
                          {prepValidation.errors.summary}
                        </p>
                      )}
                    </div>
                  </div>

                  {prepValidation.warnings.map((warning) => (
                    <div key={warning} className="pbca-banner pbca-banner--error" role="alert">
                      {warning}
                    </div>
                  ))}

                  <div className="pbca-actions">
                    <button
                      type="button"
                      className="pbca-btn pbca-btn--primary"
                      onClick={handleGenerateSummary}
                    >
                      Generate redacted note
                    </button>
                    {generatedNote && (
                      <>
                        <button type="button" className="pbca-btn" onClick={handleCopySummary}>
                          Copy note
                        </button>
                        <button type="button" className="pbca-btn" onClick={handleDownloadSummary}>
                          Download .txt
                        </button>
                      </>
                    )}
                    <button type="button" className="pbca-btn" onClick={handleClearDraft}>
                      Clear draft
                    </button>
                  </div>

                  {statusMessage && (
                    <p className="pbca-status" aria-live="polite">
                      {statusMessage}
                    </p>
                  )}

                  {generatedNote && (
                    <div className="pbca-preview">
                      <h3>Generated redacted note preview</h3>
                      <pre className="pbca-pre">{generatedNote}</pre>
                    </div>
                  )}
                </article>
              </section>
            )}

            {activeTab === 'sources' && (
              <section
                id="pbca-panel-sources"
                role="tabpanel"
                aria-labelledby="pbca-tab-sources"
                className="pbca-card"
              >
                <h2>Authoritative official sources and verification dates</h2>
                <p className="pbca-body">
                  Sources older than {GUIDE_META.staleAfterDays} days relative to {referenceDate}{' '}
                  are automatically flagged as outdated so you know to re-verify before paying fees
                  or submitting documents.
                </p>
                <div className="pbca-source-grid">
                  {evaluatedSources.map((source) => (
                    <article key={source.id} className="pbca-source-card">
                      <div className="pbca-card__head">
                        <h3>{source.title}</h3>
                        <StatusBadge status={source.effectiveStatus} label={source.statusLabel} />
                      </div>
                      <p className="pbca-meta">
                        <strong>Authority:</strong> {source.authority}
                      </p>
                      <p className="pbca-meta">
                        <strong>Jurisdiction:</strong> {source.jurisdiction} ·{' '}
                        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not verified'}
                      </p>
                      <p className="pbca-body">{source.note}</p>
                      <p className="pbca-break">
                        <SourceLink source={source} />
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
