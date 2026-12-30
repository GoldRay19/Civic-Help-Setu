import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APPLICANT_ROLES,
  DISCREPANCY_TYPES,
  MUNICIPALITIES,
  NAVIGATOR_META,
  PAYMENT_CHANNELS,
} from './catalog.js';
import {
  buildCorrectionPlan,
  loadSavedState,
  matchMunicipalTerminology,
  saveState,
  validateNavigatorInput,
} from './engine.js';
import './workspace.css';

const TABS = [
  { id: 'setup', label: '1. Find authority & issue' },
  { id: 'steps', label: '2. Steps & official portals' },
  { id: 'documents', label: '3. Safe document checklist' },
  { id: 'draft', label: '4. Correction draft' },
];

const INITIAL_FORM = {
  municipalityId: '',
  discrepancyId: '',
  applicantRole: 'owner',
  paymentChannel: 'upi',
  paymentDate: '',
  financialYear: '',
  note: '',
  termQuery: '',
};

function createDraftBlobDownload(filename, content) {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof Blob === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  if (typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(objectUrl);
  }
  return true;
}

export default function ReceiptCorrectionNavigator() {
  const initialLoad = useMemo(() => loadSavedState(), []);
  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    ...(initialLoad.data || {}),
    termQuery: '',
  }));
  const [checkedDocs, setCheckedDocs] = useState(() => initialLoad.data?.checkedDocs || []);
  const [activeTab, setActiveTab] = useState('setup');
  const [submitted, setSubmitted] = useState(false);
  const [statusMessage, setStatusMessage] = useState(() => initialLoad.error || '');
  const [storageWarning, setStorageWarning] = useState(() => initialLoad.error || '');
  const tabRefs = useRef({});

  const validation = useMemo(() => validateNavigatorInput(form), [form]);
  const termResults = useMemo(() => matchMunicipalTerminology(form.termQuery), [form.termQuery]);
  const plan = useMemo(
    () => (validation.valid ? buildCorrectionPlan(form) : null),
    [form, validation.valid],
  );

  useEffect(() => {
    const result = saveState({
      municipalityId: form.municipalityId,
      discrepancyId: form.discrepancyId,
      applicantRole: form.applicantRole,
      paymentChannel: form.paymentChannel,
      paymentDate: form.paymentDate,
      financialYear: form.financialYear,
      note: form.note,
      checkedDocs,
    });
    if (!result.ok) {
      setStorageWarning(result.error);
    } else if (storageWarning && !initialLoad.error) {
      setStorageWarning('');
    }
  }, [
    form.municipalityId,
    form.discrepancyId,
    form.applicantRole,
    form.paymentChannel,
    form.paymentDate,
    form.financialYear,
    form.note,
    checkedDocs,
    storageWarning,
    initialLoad.error,
  ]);

  const checklist = plan?.checklist || [];
  const checkedCount = checklist.filter((item) => checkedDocs.includes(item.id)).length;
  const progressPct = checklist.length > 0 ? Math.round((checkedCount / checklist.length) * 100) : 0;

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[targetTab.id]?.focus();
    setStatusMessage(`Switched to ${targetTab.label}.`);
  }

  function handleBuildPlan(event) {
    event.preventDefault();
    setSubmitted(true);
    if (!validation.valid) {
      setStatusMessage('Please fix the highlighted fields before opening the correction steps.');
      return;
    }
    setActiveTab('steps');
    tabRefs.current.steps?.focus();
    setStatusMessage('Correction steps and official portals are ready.');
  }

  function toggleDoc(docId) {
    setCheckedDocs((prev) => (prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]));
  }

  async function handleCopyDraft() {
    if (!plan?.draftText) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      setStatusMessage('Clipboard copy is unavailable in this browser. Select the draft text below or download it as a text file.');
      return;
    }
    try {
      await navigator.clipboard.writeText(plan.draftText);
      setStatusMessage('Redacted correction request draft copied to clipboard.');
    } catch {
      setStatusMessage('Could not copy automatically. Select the draft text below or use Download (.txt).');
    }
  }

  function handleDownloadDraft() {
    if (!plan?.draftText) return;
    const ok = createDraftBlobDownload('property-tax-receipt-correction-draft.txt', plan.draftText);
    setStatusMessage(
      ok
        ? 'Downloaded redacted draft text file.'
        : 'File download is unavailable in this browser. Copy the draft text directly from the preview below.',
    );
  }

  function handleReset() {
    setForm(INITIAL_FORM);
    setCheckedDocs([]);
    setSubmitted(false);
    setActiveTab('setup');
    setStatusMessage('Cleared your selections and started a new session.');
    tabRefs.current.setup?.focus();
  }

  function applyTerminologyMatch(municipalityId) {
    updateField('municipalityId', municipalityId);
    setStatusMessage('Updated selected municipality from terminology match.');
  }

  return (
    <div className="mtrc-page">
      <a className="mtrc-skip-link" href="#mtrc-main">
        Skip to navigator content
      </a>

      <header className="mtrc-hero">
        <p className="mtrc-eyebrow">Civic Preparation Guide · Reference date {NAVIGATOR_META.asOfDate}</p>
        <h1>Municipal Property Tax Payment Receipt Correction Navigator</h1>
        <p className="mtrc-lead">
          Identify the local property-tax authority responsible for your receipt or account mismatch, understand
          municipal terminology, prepare redacted offline proof, and draft a plain-language correction request using
          official government portals.
        </p>
      </header>

      <div className="mtrc-banner mtrc-banner--info" role="note">
        <strong>Independent guide:</strong> {NAVIGATOR_META.disclaimer}
      </div>

      <div className="mtrc-banner mtrc-banner--warning" role="alert">
        <strong>Protect your privacy:</strong> {NAVIGATOR_META.privacyWarning}
      </div>

      {storageWarning && (
        <div className="mtrc-banner mtrc-banner--warning" role="status">
          {storageWarning}
        </div>
      )}

      <div aria-live="polite" className="mtrc-sr-only" data-testid="mtrc-live-status">
        {statusMessage}
      </div>

      <nav aria-label="Navigator sections">
        <div className="mtrc-tablist" role="tablist" aria-label="Receipt correction workflow steps">
          {TABS.map((tab, index) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`mtrc-tab-${tab.id}`}
                type="button"
                role="tab"
                className="mtrc-tab"
                aria-selected={isSelected}
                aria-controls={`mtrc-panel-${tab.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab.id);
                  setStatusMessage(`Viewing ${tab.label}.`);
                }}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <main id="mtrc-main">
        {activeTab === 'setup' && (
          <section
            id="mtrc-panel-setup"
            role="tabpanel"
            aria-labelledby="mtrc-tab-setup"
            className="mtrc-panel"
          >
            <h2>Step 1: Identify your local authority and receipt issue</h2>
            <p className="mtrc-hint">
              Different cities use different names for the same tax account (such as UPIC, PID/SAS, PTIN, Assessee
              Number, or Tenement Number). Do not enter your actual number below.
            </p>

            <div className="mtrc-field" style={{ marginTop: '0.9rem' }}>
              <label htmlFor="mtrc-term-query">Unsure which municipality term is on your bill?</label>
              <input
                id="mtrc-term-query"
                className="mtrc-input"
                type="text"
                value={form.termQuery}
                onChange={(e) => updateField('termQuery', e.target.value)}
                placeholder="Type a label such as UPIC, PID, PTIN, SAC, Tenement, Assessee, or Holding No"
                autoComplete="off"
              />
              {termResults.query && (
                <div className="mtrc-glossary" aria-label="Terminology matches">
                  {termResults.unrecognized ? (
                    <p className="mtrc-hint">
                      No exact match found for &ldquo;{termResults.query}&rdquo;. Select &ldquo;Other / Unlisted
                      Municipality&rdquo; and verify the issuing authority printed on your demand bill.
                    </p>
                  ) : (
                    <>
                      <strong>Possible matches:</strong>
                      <ul>
                        {termResults.matchedTerms.map((item) => (
                          <li key={item.term}>
                            <strong>{item.term}:</strong> {item.meaning}
                          </li>
                        ))}
                      </ul>
                      {termResults.matchedMunicipalities.length > 0 && (
                        <div className="mtrc-actions">
                          {termResults.matchedMunicipalities.map((muni) => (
                            <button
                              key={muni.id}
                              type="button"
                              className="mtrc-btn mtrc-btn--secondary"
                              onClick={() => applyTerminologyMatch(muni.id)}
                            >
                              Use {muni.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {validation.warnings.length > 0 && (
              <div className="mtrc-banner mtrc-banner--error" role="alert">
                <strong>Sensitive data warning:</strong>
                <ul>
                  {validation.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleBuildPlan} noValidate>
              <div className="mtrc-grid">
                <div className="mtrc-field">
                  <label htmlFor="mtrc-municipality">Municipality / local body *</label>
                  <select
                    id="mtrc-municipality"
                    className="mtrc-select"
                    value={form.municipalityId}
                    onChange={(e) => updateField('municipalityId', e.target.value)}
                    aria-invalid={submitted && Boolean(validation.errors.municipalityId)}
                    aria-describedby={submitted && validation.errors.municipalityId ? 'mtrc-err-muni' : undefined}
                  >
                    <option value="">Select municipality...</option>
                    {MUNICIPALITIES.map((muni) => (
                      <option key={muni.id} value={muni.id}>
                        {muni.name} ({muni.state})
                      </option>
                    ))}
                  </select>
                  {submitted && validation.errors.municipalityId && (
                    <p id="mtrc-err-muni" className="mtrc-error" role="alert">
                      {validation.errors.municipalityId}
                    </p>
                  )}
                </div>

                <div className="mtrc-field">
                  <label htmlFor="mtrc-discrepancy">Receipt or account discrepancy *</label>
                  <select
                    id="mtrc-discrepancy"
                    className="mtrc-select"
                    value={form.discrepancyId}
                    onChange={(e) => updateField('discrepancyId', e.target.value)}
                    aria-invalid={submitted && Boolean(validation.errors.discrepancyId)}
                    aria-describedby={submitted && validation.errors.discrepancyId ? 'mtrc-err-disc' : undefined}
                  >
                    <option value="">Select issue type...</option>
                    {DISCREPANCY_TYPES.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                  {submitted && validation.errors.discrepancyId && (
                    <p id="mtrc-err-disc" className="mtrc-error" role="alert">
                      {validation.errors.discrepancyId}
                    </p>
                  )}
                </div>

                <div className="mtrc-field">
                  <label htmlFor="mtrc-role">Who is requesting the correction?</label>
                  <select
                    id="mtrc-role"
                    className="mtrc-select"
                    value={form.applicantRole}
                    onChange={(e) => updateField('applicantRole', e.target.value)}
                  >
                    {APPLICANT_ROLES.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mtrc-field">
                  <label htmlFor="mtrc-channel">How was the payment made?</label>
                  <select
                    id="mtrc-channel"
                    className="mtrc-select"
                    value={form.paymentChannel}
                    onChange={(e) => updateField('paymentChannel', e.target.value)}
                  >
                    {PAYMENT_CHANNELS.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mtrc-field">
                  <label htmlFor="mtrc-date">Payment date (optional)</label>
                  <input
                    id="mtrc-date"
                    className="mtrc-input"
                    type="date"
                    value={form.paymentDate}
                    max={NAVIGATOR_META.asOfDate}
                    onChange={(e) => updateField('paymentDate', e.target.value)}
                    aria-invalid={submitted && Boolean(validation.errors.paymentDate)}
                    aria-describedby={submitted && validation.errors.paymentDate ? 'mtrc-err-date' : undefined}
                  />
                  {submitted && validation.errors.paymentDate && (
                    <p id="mtrc-err-date" className="mtrc-error" role="alert">
                      {validation.errors.paymentDate}
                    </p>
                  )}
                </div>

                <div className="mtrc-field">
                  <label htmlFor="mtrc-fy">Financial year / billing cycle (optional)</label>
                  <input
                    id="mtrc-fy"
                    className="mtrc-input"
                    type="text"
                    value={form.financialYear}
                    onChange={(e) => updateField('financialYear', e.target.value)}
                    placeholder="e.g. 2026-27 (H1)"
                    maxLength={20}
                  />
                </div>

                <div className="mtrc-field mtrc-field--full">
                  <label htmlFor="mtrc-note">Plain-language description of the mismatch (optional, auto-redacted)</label>
                  <textarea
                    id="mtrc-note"
                    className="mtrc-textarea"
                    value={form.note}
                    onChange={(e) => updateField('note', e.target.value)}
                    placeholder="Example: Online payment shows debited on statement, portal still lists current demand unpaid. Do not include account numbers, phone, email, OTP, or receipt IDs."
                  />
                </div>
              </div>

              <div className="mtrc-actions">
                <button type="submit" className="mtrc-btn mtrc-btn--primary">
                  Show correction steps &amp; official links
                </button>
                <button type="button" className="mtrc-btn mtrc-btn--secondary" onClick={handleReset}>
                  Clear form
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'steps' && (
          <section
            id="mtrc-panel-steps"
            role="tabpanel"
            aria-labelledby="mtrc-tab-steps"
            className="mtrc-panel"
          >
            <h2>Step 2: Plain-language steps &amp; official sources</h2>
            {!plan ? (
              <div className="mtrc-banner mtrc-banner--warning">
                Select both your municipality and the receipt discrepancy in Step 1 to generate tailored steps and
                official portal links.
              </div>
            ) : (
              <>
                <div className="mtrc-card" style={{ marginBottom: '1rem' }}>
                  <h3>{plan.municipality.name}</h3>
                  <div className="mtrc-meta-row">
                    <span>
                      <strong>Jurisdiction:</strong> {plan.municipality.state}
                    </span>
                    <span>
                      <strong>Authority:</strong> {plan.municipality.authorityLabel}
                    </span>
                    <span>
                      <strong>Local ID term:</strong> {plan.municipality.primaryIdLabel}
                    </span>
                  </div>
                  <p className="mtrc-hint">{plan.municipality.localNotes}</p>
                </div>

                <div className="mtrc-banner mtrc-banner--info">
                  <strong>{plan.discrepancy.label}:</strong> {plan.discrepancy.plainSummary}
                  <br />
                  <span>{plan.discrepancy.separateWarning}</span>
                </div>

                {plan.staleOrRiskSources.length > 0 && (
                  <div className="mtrc-banner mtrc-banner--warning" role="alert">
                    <strong>Verification needed:</strong> One or more source items below are outdated, conflicting, or
                    unavailable. Re-check your printed bill or the live official municipal portal rather than assuming
                    fees, menus, or deadlines.
                  </div>
                )}

                <h3>Recommended sequence</h3>
                <ol className="mtrc-steps">
                  {plan.steps.map((item) => (
                    <li key={item.step}>
                      <strong>{item.title}:</strong> {item.detail}
                    </li>
                  ))}
                </ol>

                <h3>Authoritative sources &amp; verification status</h3>
                <ul className="mtrc-card-list">
                  {plan.sources.map((src) => (
                    <li key={src.id} className="mtrc-card">
                      <h3>{src.title}</h3>
                      <div className="mtrc-meta-row">
                        <span className={`mtrc-badge mtrc-badge--${src.freshness.status}`}>{src.freshness.label}</span>
                        <span>
                          <strong>Authority:</strong> {src.authority}
                        </span>
                        <span>
                          <strong>Jurisdiction:</strong> {src.jurisdiction}
                        </span>
                        <span>
                          <strong>Last verified:</strong> {src.lastVerifiedDate || 'Not verified'}
                        </span>
                      </div>
                      {src.safeUrl ? (
                        <>
                          <p className="mtrc-url-text">
                            <strong>Official URL:</strong> {src.safeUrl}
                          </p>
                          <a
                            className="mtrc-link"
                            href={src.safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open {src.title} (opens in new tab)
                          </a>
                        </>
                      ) : (
                        <p className="mtrc-error">
                          Official link unavailable — verify directly on your printed demand notice or local municipal
                          office.
                        </p>
                      )}
                      {src.freshness.warning && <p className="mtrc-hint">{src.freshness.warning}</p>}
                      {!src.freshness.warning && src.notes && <p className="mtrc-hint">{src.notes}</p>}
                    </li>
                  ))}
                </ul>

                <div className="mtrc-actions">
                  <button
                    type="button"
                    className="mtrc-btn mtrc-btn--primary"
                    onClick={() => {
                      setActiveTab('documents');
                      tabRefs.current.documents?.focus();
                    }}
                  >
                    Continue to safe document checklist
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {activeTab === 'documents' && (
          <section
            id="mtrc-panel-documents"
            role="tabpanel"
            aria-labelledby="mtrc-tab-documents"
            className="mtrc-panel"
          >
            <h2>Step 3: Safe offline document checklist</h2>
            {!plan ? (
              <div className="mtrc-banner mtrc-banner--warning">
                Complete Step 1 first so the checklist matches your discrepancy type and applicant role.
              </div>
            ) : (
              <>
                <p className="mtrc-hint">
                  Keep original files strictly offline and upload only on verified official portals. Checked:{' '}
                  <strong>
                    {checkedCount} of {checklist.length}
                  </strong>{' '}
                  ({progressPct}%).
                </p>
                <div
                  className="mtrc-progress-track"
                  role="progressbar"
                  aria-label="Offline document readiness"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPct}
                >
                  <div className="mtrc-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>

                <ul className="mtrc-card-list">
                  {checklist.map((doc) => {
                    const checked = checkedDocs.includes(doc.id);
                    return (
                      <li key={doc.id}>
                        <label className="mtrc-check" htmlFor={`mtrc-${doc.id}`}>
                          <input
                            id={`mtrc-${doc.id}`}
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDoc(doc.id)}
                          />
                          <span>
                            <strong>{doc.label}</strong>
                            <br />
                            <span className="mtrc-hint">Safe handling: {doc.safeHandling}</span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <div className="mtrc-actions">
                  <button
                    type="button"
                    className="mtrc-btn mtrc-btn--primary"
                    onClick={() => {
                      setActiveTab('draft');
                      tabRefs.current.draft?.focus();
                    }}
                  >
                    Open redacted correction draft
                  </button>
                </div>
              </>
            )}
          </section>
        )}

        {activeTab === 'draft' && (
          <section
            id="mtrc-panel-draft"
            role="tabpanel"
            aria-labelledby="mtrc-tab-draft"
            className="mtrc-panel"
          >
            <h2>Step 4: Redacted correction request draft</h2>
            {!plan ? (
              <div className="mtrc-banner mtrc-banner--warning">
                Complete Step 1 first to generate a jurisdiction-specific request draft.
              </div>
            ) : (
              <>
                <div className="mtrc-banner mtrc-banner--info">
                  Replace bracketed placeholders like <code>[INSERT_PROPERTY_ID_OFFLINE]</code> and{' '}
                  <code>[INSERT_RECEIPT_OR_UTR_OFFLINE]</code> only when submitting on the official municipal portal or
                  in a signed offline letter. Outcomes, refunds, and timelines are not guaranteed.
                </div>

                {statusMessage && (
                  <div className="mtrc-banner mtrc-banner--success" role="status">
                    {statusMessage}
                  </div>
                )}

                <pre className="mtrc-draft-pre" data-testid="mtrc-draft-output">
                  {plan.draftText}
                </pre>

                <div className="mtrc-actions">
                  <button type="button" className="mtrc-btn mtrc-btn--primary" onClick={handleCopyDraft}>
                    Copy redacted draft
                  </button>
                  <button type="button" className="mtrc-btn mtrc-btn--secondary" onClick={handleDownloadDraft}>
                    Download (.txt)
                  </button>
                  <button type="button" className="mtrc-btn mtrc-btn--secondary" onClick={handleReset}>
                    Start over
                  </button>
                </div>
              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
