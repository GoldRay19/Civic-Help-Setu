/**
 * @file WorkspacePanels.jsx
 * @description Accessible tab panels for the Seed & Fertilizer Dealer Licence Verification,
 * Stock Disclosure & Complaint Workflow (#6449).
 */

import { useMemo, useState } from 'react';
import {
  COMPLAINT_CATEGORIES,
  DEALER_LICENSE_STATUSES,
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_STATES,
  INPUT_TYPES,
  isSafeOfficialGovUrl,
  SOURCE_LAYERS,
  validateComplaintDraft,
  validateDealerLookupInput,
} from './schema.js';
import {
  CENTRAL_HELPLINES,
  DEALER_AUTH_CHECK_ITEMS,
  OFFICIAL_SOURCES,
  SAMPLE_DEALER_FIXTURES,
  STATE_OPTIONS,
  STATUTORY_FORMS,
} from './catalog.js';
import {
  evaluateDealerSelfCheck,
  evaluateEvidenceReadiness,
  evaluatePackageChecks,
  filterDealers,
  filterSources,
  formatDraftMarkdown,
  formatSourcesCsv,
  resolveEscalationRoute,
} from './engine.js';
import { sanitizeDraftForLocalStorage, scanSensitiveInput } from './privacy.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return true;
}

function FreshnessBadge({ freshness }) {
  const tone = freshness?.meta?.tone || 'neutral';
  return (
    <span className={`sfdv-badge sfdv-badge--${tone}`}>
      {freshness?.meta?.label || 'Unknown'}
    </span>
  );
}

function LayerBadge({ layerId }) {
  const layer = SOURCE_LAYERS[layerId] || SOURCE_LAYERS.official_public;
  const tone =
    layer.tone === 'teal'
      ? 'teal'
      : layer.tone === 'amber'
      ? 'warn'
      : layer.tone === 'blue'
      ? 'blue'
      : 'neutral';
  return <span className={`sfdv-badge sfdv-badge--${tone}`}>{layer.label}</span>;
}

export function DealerCheckPanel({
  stateCode,
  setStateCode,
  inputType,
  setInputType,
  selfCheckAnswers,
  setSelfCheckAnswers,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [licenseStatusFilter, setLicenseStatusFilter] = useState('all');
  const [dealerQuery, setDealerQuery] = useState('');
  const [lookupRef, setLookupRef] = useState('');
  const [lookupErrors, setLookupErrors] = useState({});
  const [lookupNotice, setLookupNotice] = useState('');

  const filteredDealers = useMemo(
    () =>
      filterDealers(
        SAMPLE_DEALER_FIXTURES,
        {
          stateCode,
          inputType,
          licenseStatus: licenseStatusFilter,
          query: dealerQuery,
        },
        referenceDate,
      ),
    [stateCode, inputType, licenseStatusFilter, dealerQuery, referenceDate],
  );

  const matchingPortals = useMemo(
    () =>
      filterSources(
        OFFICIAL_SOURCES,
        { stateCode, inputType },
        referenceDate,
      ),
    [stateCode, inputType, referenceDate],
  );

  const effectiveInput = inputType === 'all' ? 'both' : inputType;
  const selfCheckResult = useMemo(
    () => evaluateDealerSelfCheck(selfCheckAnswers, DEALER_AUTH_CHECK_ITEMS, effectiveInput),
    [selfCheckAnswers, effectiveInput],
  );

  const lookupSensitive = useMemo(() => scanSensitiveInput(lookupRef), [lookupRef]);

  function handleLookupSubmit(event) {
    event.preventDefault();
    const check = validateDealerLookupInput({ stateCode, inputType: effectiveInput, licenceRef: lookupRef });
    setLookupErrors(check.errors);
    if (!check.valid) {
      setLookupNotice('');
      return;
    }
    const targetPortal = matchingPortals.find(
      (portal) =>
        portal.stateCode === stateCode &&
        portal.layer === 'official_public' &&
        isSafeOfficialGovUrl(portal.url),
    );
    const portalLabel = targetPortal ? targetPortal.title : 'SATHI / National Portal Directory';
    setLookupNotice(
      lookupSensitive.hasSensitiveData
        ? `Sensitive pattern detected — cleared from note preview. Open "${portalLabel}" directly to verify licence status officially.`
        : `This tool does not connect to live government licence APIs. Open "${portalLabel}" directly and enter the shop’s displayed licence number there.`,
    );
  }

  function handleResetFilters() {
    setStateCode('ALL');
    setInputType('all');
    setLicenseStatusFilter('all');
    setDealerQuery('');
  }

  return (
    <div id="panel-dealer" role="tabpanel" aria-labelledby="tab-dealer" tabIndex={0}>
      <section className="sfdv-section" aria-labelledby="dealer-check-heading">
        <h2 id="dealer-check-heading">1. Check Dealer Authorization &amp; Official Portals</h2>
        <p className="sfdv-muted">
          Rules, licence display forms, and verification portals vary by state and input type. Choose your jurisdiction below to see the right official <code>.gov.in</code> / <code>.nic.in</code> portal and compare example synthetic fixtures.
        </p>

        <div className="sfdv-filters" aria-label="Jurisdiction and input filters">
          <div className="sfdv-field">
            <label htmlFor="sfdv-state-select">State / Union Territory</label>
            <select
              id="sfdv-state-select"
              className="sfdv-select"
              value={stateCode}
              onChange={(event) => setStateCode(event.target.value)}
            >
              {STATE_OPTIONS.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sfdv-field">
            <label htmlFor="sfdv-input-type">Input type</label>
            <select
              id="sfdv-input-type"
              className="sfdv-select"
              value={inputType}
              onChange={(event) => setInputType(event.target.value)}
            >
              {INPUT_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sfdv-field">
            <label htmlFor="sfdv-status-filter">Sample record status</label>
            <select
              id="sfdv-status-filter"
              className="sfdv-select"
              value={licenseStatusFilter}
              onChange={(event) => setLicenseStatusFilter(event.target.value)}
            >
              <option value="all">All sample statuses</option>
              {Object.values(DEALER_LICENSE_STATUSES).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sfdv-field">
            <label htmlFor="sfdv-dealer-search">Filter sample fixtures</label>
            <input
              id="sfdv-dealer-search"
              type="search"
              className="sfdv-input"
              value={dealerQuery}
              onChange={(event) => setDealerQuery(event.target.value)}
              placeholder="e.g., Sample District Alpha or Form O"
            />
          </div>
        </div>

        <form onSubmit={handleLookupSubmit} className="sfdv-card" noValidate>
          <h3>Guided Official Portal Check (Does Not Query Live Databases)</h3>
          <p className="sfdv-muted">
            Optionally note a licence prefix to test length/privacy checks before you open your state’s official portal yourself. Do not enter personal Aadhaar, PAN, bank details, or phone numbers.
          </p>
          <div className="sfdv-form-grid">
            <div className="sfdv-field">
              <label htmlFor="sfdv-lookup-ref">Licence number note (optional, stays local)</label>
              <input
                id="sfdv-lookup-ref"
                type="text"
                className="sfdv-input"
                value={lookupRef}
                onChange={(event) => setLookupRef(event.target.value)}
                aria-invalid={Boolean(lookupErrors.licenceRef || lookupErrors.stateCode)}
                aria-describedby={lookupErrors.licenceRef ? 'sfdv-lookup-ref-err' : undefined}
                placeholder="e.g., SYN-XX-2026-0001"
              />
              {lookupErrors.licenceRef && (
                <p id="sfdv-lookup-ref-err" className="sfdv-error-text" role="alert">
                  {lookupErrors.licenceRef}
                </p>
              )}
              {lookupErrors.stateCode && (
                <p className="sfdv-error-text" role="alert">
                  {lookupErrors.stateCode}
                </p>
              )}
              {lookupSensitive.hasSensitiveData && (
                <p className="sfdv-error-text" role="alert">
                  Privacy warning: detected {lookupSensitive.findings.map((f) => f.label).join(', ')}. Remove personal identifiers before saving or sharing.
                </p>
              )}
            </div>
          </div>
          <div className="sfdv-actions">
            <button type="submit" className="sfdv-btn">
              Show official portal steps
            </button>
            <button
              type="button"
              className="sfdv-btn sfdv-btn--secondary"
              onClick={handleResetFilters}
            >
              Reset filters
            </button>
          </div>
          {lookupNotice && (
            <div className="sfdv-callout sfdv-callout--guidance" role="status" aria-live="polite">
              <strong>Next step (manual official lookup):</strong>
              <p>{lookupNotice}</p>
            </div>
          )}
        </form>
      </section>

      <section className="sfdv-section" aria-labelledby="official-portals-heading">
        <h2 id="official-portals-heading">Official Verification Portals Matching Your Filter</h2>
        <p className="sfdv-muted" role="status" aria-live="polite">
          Showing {matchingPortals.length} official/archived source{matchingPortals.length === 1 ? '' : 's'} (reference date: {referenceDate}).
        </p>

        {matchingPortals.length === 0 ? (
          <div className="sfdv-empty">
            <p>No portals match this filter combination. Reset filters or pick &ldquo;Other State / Union Territory&rdquo;.</p>
          </div>
        ) : (
          <div className="sfdv-grid">
            {matchingPortals.map((source) => (
              <article key={source.id} className="sfdv-card">
                <div className="sfdv-badges">
                  <LayerBadge layerId={source.layer} />
                  <FreshnessBadge freshness={source.freshness} />
                </div>
                <h3>{source.title}</h3>
                <dl className="sfdv-dl">
                  <dt>Authority</dt>
                  <dd>{source.authority}</dd>
                  <dt>Jurisdiction</dt>
                  <dd>{source.jurisdiction}</dd>
                  <dt>Scope</dt>
                  <dd>{source.serviceScope}</dd>
                  <dt>Last verified</dt>
                  <dd>
                    {source.lastVerifiedDate} (review every {source.reviewCadenceDays} days)
                  </dd>
                </dl>
                {source.freshness.warnings.length > 0 && (
                  <div
                    className={`sfdv-callout ${
                      source.freshness.state === 'unavailable'
                        ? 'sfdv-callout--error'
                        : 'sfdv-callout--warn'
                    }`}
                  >
                    <strong>Freshness / availability notice:</strong>
                    <p>{source.freshness.warnings.join(' ')}</p>
                  </div>
                )}
                {source.url && isSafeOfficialGovUrl(source.url) ? (
                  <p>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">
                      Open official portal ({new URL(source.url).hostname})
                    </a>
                  </p>
                ) : (
                  <p className="sfdv-muted">
                    <strong>Link withheld:</strong> {source.legacyHostLabel || 'HTTPS endpoint unavailable.'}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="sfdv-section" aria-labelledby="self-check-heading">
        <h2 id="self-check-heading">In-Shop Authorization Self-Check (Local Only)</h2>
        <p className="sfdv-muted">
          Mark what you can actually observe at the dealer counter. This never verifies legal eligibility or licence validity.
        </p>

        {DEALER_AUTH_CHECK_ITEMS.filter(
          (item) => item.inputTypes.includes(effectiveInput) || item.inputTypes.includes('both'),
        ).map((item) => {
          const current = selfCheckAnswers[item.id] || 'unsure';
          return (
            <fieldset key={item.id} className="sfdv-fieldset">
              <legend>
                {item.label} <span className="sfdv-muted">({item.reference})</span>
              </legend>
              <div className="sfdv-radio-group">
                {['yes', 'no', 'unsure'].map((choice) => (
                  <label key={choice}>
                    <input
                      type="radio"
                      name={`auth-${item.id}`}
                      value={choice}
                      checked={current === choice}
                      onChange={() =>
                        setSelfCheckAnswers((prev) => ({ ...prev, [item.id]: choice }))
                      }
                    />
                    {choice === 'yes' ? 'Yes, observed' : choice === 'no' ? 'No / missing' : 'Not sure'}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}

        <div
          className={`sfdv-callout ${
            selfCheckResult.status === 'RED_FLAGS_NOTED'
              ? 'sfdv-callout--error'
              : selfCheckResult.status === 'NEEDS_OFFICIAL_LOOKUP'
              ? 'sfdv-callout--warn'
              : 'sfdv-callout--guidance'
          }`}
          role="status"
          aria-live="polite"
        >
          <strong>{selfCheckResult.heading}</strong>
          <p>{selfCheckResult.disclaimer}</p>
        </div>
      </section>

      <section className="sfdv-section" aria-labelledby="sample-dealers-heading">
        <h2 id="sample-dealers-heading">Synthetic Sample Dealer Records (Illustration Only)</h2>
        <div className="sfdv-callout sfdv-callout--warn">
          <strong>NOT A LIVE GOVERNMENT REGISTRY:</strong>
          <p>
            Every record below is an invented teaching example showing how active, expired, suspended, missing Form O, and stale stock-board disclosures look. Verify real dealers only on your state portal or at the District Agriculture Office.
          </p>
        </div>

        <p className="sfdv-muted" role="status" aria-live="polite">
          Showing {filteredDealers.length} synthetic sample fixture{filteredDealers.length === 1 ? '' : 's'}.
        </p>

        {filteredDealers.length === 0 ? (
          <div className="sfdv-empty">
            <p>
              No synthetic sample fixtures match this state/filter. That is normal for states without an example fixture — use the Official Verification Portals above.
            </p>
            <button
              type="button"
              className="sfdv-btn sfdv-btn--secondary"
              onClick={handleResetFilters}
            >
              Show all sample fixtures
            </button>
          </div>
        ) : (
          <div className="sfdv-grid">
            {filteredDealers.map((dealer) => {
              const statusMeta = DEALER_LICENSE_STATUSES[dealer.licenseStatus];
              const stockMeta = dealer.stockDisclosure;
              return (
                <article key={dealer.id} className="sfdv-card sfdv-card--sample">
                  <div className="sfdv-badges">
                    <LayerBadge layerId="sample_fixture" />
                    <span className={`sfdv-badge sfdv-badge--${statusMeta?.tone || 'neutral'}`}>
                      {statusMeta?.label || dealer.licenseStatus}
                    </span>
                    <span
                      className={`sfdv-badge sfdv-badge--${
                        stockMeta.status === 'current_sample'
                          ? 'ok'
                          : stockMeta.status === 'stale_board'
                          ? 'warn'
                          : 'error'
                      }`}
                    >
                      {stockMeta.label}
                    </span>
                  </div>
                  <h3>{dealer.displayName}</h3>
                  <dl className="sfdv-dl">
                    <dt>State / District</dt>
                    <dd>
                      {dealer.stateCode} — {dealer.district}
                    </dd>
                    <dt>Sample Ref</dt>
                    <dd>
                      <code>{dealer.licenceRef}</code> (Valid until {dealer.validUntil})
                    </dd>
                    <dt>Displayed forms</dt>
                    <dd>{dealer.formsOnDisplay.join(', ')}</dd>
                    <dt>Stock board</dt>
                    <dd>
                      {dealer.stockBoardDisplayed
                        ? `Displayed (dated ${dealer.stockBoardDate || 'missing'})`
                        : 'Not displayed'}
                    </dd>
                    <dt>Price list</dt>
                    <dd>{dealer.priceListDisplayed ? 'Displayed' : 'Not displayed'}</dd>
                    <dt>Observation</dt>
                    <dd>{dealer.formMIssuedNote}</dd>
                  </dl>
                  {stockMeta.issues.length > 0 && (
                    <p className="sfdv-error-text">
                      <strong>Stock disclosure issues:</strong> {stockMeta.issues.join(' ')}
                    </p>
                  )}
                  <p className="sfdv-muted">{dealer.sourceNote}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function PackageInvoicePanel({
  inputType,
  setInputType,
  checkedPackageItems,
  setCheckedPackageItems,
}) {
  const effectiveInput = inputType === 'all' ? 'both' : inputType;
  const evaluation = useMemo(
    () => evaluatePackageChecks(effectiveInput, checkedPackageItems),
    [effectiveInput, checkedPackageItems],
  );

  function toggleItem(id) {
    setCheckedPackageItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div id="panel-package" role="tabpanel" aria-labelledby="tab-package" tabIndex={0}>
      <section className="sfdv-section" aria-labelledby="pkg-heading">
        <h2 id="pkg-heading">2. Stock Disclosure, Package &amp; Invoice Checks</h2>
        <p className="sfdv-muted">
          Use this checklist before paying or immediately after purchase. Statutory requirements differ between Seeds (Seeds Act 1966 &amp; Seeds Control Order 1983) and Fertilizers (FCO 1985 &amp; e-POS DBT).
        </p>

        <div className="sfdv-filters">
          <div className="sfdv-field">
            <label htmlFor="sfdv-pkg-input-type">Checklist scope</label>
            <select
              id="sfdv-pkg-input-type"
              className="sfdv-select"
              value={effectiveInput}
              onChange={(event) => setInputType(event.target.value)}
            >
              <option value="fertilizers">Fertilizers (FCO 1985 / Form M / e-POS)</option>
              <option value="seeds">Seeds (Seeds Act 1966 / Sec. 6 &amp; 7 Label / Cash Memo)</option>
              <option value="both">Both Seeds &amp; Fertilizers</option>
            </select>
          </div>
          <div className="sfdv-field">
            <strong>
              Checklist progress: {evaluation.passedCount} / {evaluation.total} ({evaluation.percent}%)
            </strong>
            <div
              className="sfdv-progress-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={evaluation.percent}
              aria-label="Package and invoice verification progress"
            >
              <div className="sfdv-progress-fill" style={{ width: `${evaluation.percent}%` }} />
            </div>
          </div>
        </div>

        <div
          className={`sfdv-callout ${
            evaluation.missingCritical.length > 0 ? 'sfdv-callout--warn' : 'sfdv-callout--guidance'
          }`}
          role="status"
          aria-live="polite"
        >
          <strong>{evaluation.summary}</strong>
          <p>
            Checking boxes here helps you inspect carefully; it does not certify authenticity or laboratory quality.
          </p>
        </div>

        <ul className="sfdv-checklist">
          {evaluation.items.map((item) => {
            const checked = checkedPackageItems.includes(item.id);
            return (
              <li key={item.id} className="sfdv-check-row">
                <input
                  id={`pkg-${item.id}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(item.id)}
                />
                <div>
                  <label htmlFor={`pkg-${item.id}`}>
                    <strong>{item.title}</strong>
                  </label>
                  <div className="sfdv-badges">
                    <span className="sfdv-badge sfdv-badge--neutral">{item.group}</span>
                    <span
                      className={`sfdv-badge ${
                        item.severity === 'critical' ? 'sfdv-badge--error' : 'sfdv-badge--blue'
                      }`}
                    >
                      {item.severity === 'critical' ? 'Critical check' : 'Recommended'}
                    </span>
                    <span className="sfdv-badge sfdv-badge--teal">{item.clause}</span>
                  </div>
                  <p className="sfdv-muted" style={{ margin: '0.2rem 0 0' }}>
                    {item.detail}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="sfdv-section" aria-labelledby="forms-heading">
        <h2 id="forms-heading">Statutory Forms Decoder (Plain-Language Guide)</h2>
        <div className="sfdv-table-wrap">
          <table className="sfdv-table">
            <thead>
              <tr>
                <th scope="col">Form</th>
                <th scope="col">Governing Rule</th>
                <th scope="col">Input</th>
                <th scope="col">Purpose</th>
                <th scope="col">What a Citizen Looks For</th>
              </tr>
            </thead>
            <tbody>
              {STATUTORY_FORMS.map((form) => (
                <tr key={form.code}>
                  <td>
                    <strong>{form.code}</strong>
                  </td>
                  <td>{form.instrument}</td>
                  <td>{form.inputType}</td>
                  <td>{form.purpose}</td>
                  <td>{form.whatCitizenLooksFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function ComplaintWorkflowPanel({
  stateCode,
  setStateCode,
  inputType,
  checkedEvidence,
  setCheckedEvidence,
  checkedPackageItems,
  drafts,
  onSaveDraft,
  onDeleteDraft,
  storageMode,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [categoryId, setCategoryId] = useState('suspected_adulteration');
  const [district, setDistrict] = useState('');
  const [shopLabel, setShopLabel] = useState('');
  const [productName, setProductName] = useState('');
  const [licenceRef, setLicenceRef] = useState('');
  const [batchOrLot, setBatchOrLot] = useState('');
  const [acknowledgementRef, setAcknowledgementRef] = useState('');
  const [receiptGiven, setReceiptGiven] = useState('no');
  const [incidentDate, setIncidentDate] = useState('');
  const [listedPrice, setListedPrice] = useState('');
  const [chargedPrice, setChargedPrice] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  const effectiveInput = inputType === 'all' ? 'fertilizers' : inputType;
  const evidenceEval = useMemo(
    () => evaluateEvidenceReadiness(categoryId, checkedEvidence),
    [categoryId, checkedEvidence],
  );

  const liveScan = useMemo(
    () =>
      scanSensitiveInput(
        [district, shopLabel, productName, licenceRef, batchOrLot, acknowledgementRef, summary].join(' '),
      ),
    [district, shopLabel, productName, licenceRef, batchOrLot, acknowledgementRef, summary],
  );

  function toggleEvidence(id) {
    setCheckedEvidence((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSave(event) {
    event.preventDefault();
    const candidate = {
      stateCode: stateCode === 'ALL' ? '' : stateCode,
      district,
      inputType: effectiveInput,
      categoryId,
      shopLabel,
      productName,
      licenceRef,
      batchOrLot,
      acknowledgementRef,
      receiptGiven,
      incidentDate,
      listedPrice,
      chargedPrice,
      summary,
      checkedEvidence,
      checkedPackageItems,
      id: `draft-${Date.now()}`,
      savedAt: new Date().toISOString().slice(0, 10),
    };

    const validation = validateComplaintDraft(candidate);
    setErrors(validation.errors);
    if (!validation.valid) {
      setStatusMessage('');
      return;
    }

    const { sanitized, redactionApplied } = sanitizeDraftForLocalStorage(candidate);
    onSaveDraft(sanitized);
    setStatusMessage(
      redactionApplied
        ? 'Local draft saved with sensitive identifiers redacted and references masked. Nothing was submitted to any government portal.'
        : 'Local draft saved in your browser with reference codes masked. Nothing was submitted to any government portal.',
    );
    setLicenceRef('');
    setBatchOrLot('');
    setAcknowledgementRef('');
    setSummary('');
  }

  function handleExportDraft(draft) {
    const markdown = formatDraftMarkdown(draft, referenceDate);
    triggerDownload(
      `agri-input-complaint-draft-${draft.id}.md`,
      markdown,
      'text/markdown;charset=utf-8',
    );
    setStatusMessage('Downloaded local Markdown preparation dossier (NOT SUBMITTED).');
  }

  return (
    <div id="panel-complaint" role="tabpanel" aria-labelledby="tab-complaint" tabIndex={0}>
      <section className="sfdv-section" aria-labelledby="evidence-heading">
        <h2 id="evidence-heading">3. Evidence Checklist &amp; Local Complaint Draft</h2>
        <div className="sfdv-callout sfdv-callout--error">
          <strong>Safety &amp; Legal Procedure Rule — Do NOT Self-Sample:</strong>
          <p>
            If you suspect adulterated seed or fertilizer, keep the bag/packet intact and ask the notified Seed Inspector or Fertiliser Inspector to draw 3 official sealed samples (Seeds Act Sec. 15; FCO Cl. 28 / Form J). Self-collected loose samples are generally not accepted as statutory lab evidence.
          </p>
        </div>

        <div className="sfdv-filters">
          <div className="sfdv-field">
            <label htmlFor="sfdv-complaint-cat">Issue category</label>
            <select
              id="sfdv-complaint-cat"
              className="sfdv-select"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
            >
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sfdv-field">
            <strong>
              Evidence readiness: {evidenceEval.checkedRelevantCount} / {evidenceEval.totalRelevant} ({evidenceEval.completenessPercent}%)
            </strong>
            <div
              className="sfdv-progress-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={evidenceEval.completenessPercent}
              aria-label="Complaint evidence checklist progress"
            >
              <div
                className="sfdv-progress-fill"
                style={{ width: `${evidenceEval.completenessPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div
          className={`sfdv-callout ${
            evidenceEval.missingCritical.length > 0 ? 'sfdv-callout--warn' : 'sfdv-callout--guidance'
          }`}
          role="status"
          aria-live="polite"
        >
          <strong>{evidenceEval.readinessLabel}:</strong>
          <p>{evidenceEval.warning}</p>
        </div>

        <ul className="sfdv-checklist">
          {evidenceEval.items.map((item) => (
            <li key={item.id} className="sfdv-check-row">
              <input
                id={`ev-${item.id}`}
                type="checkbox"
                checked={item.checked}
                onChange={() => toggleEvidence(item.id)}
              />
              <div>
                <label htmlFor={`ev-${item.id}`}>
                  <strong>{item.label}</strong>
                </label>
                <div className="sfdv-badges">
                  <span
                    className={`sfdv-badge ${
                      item.priority === 'critical'
                        ? 'sfdv-badge--error'
                        : item.priority === 'recommended'
                        ? 'sfdv-badge--warn'
                        : 'sfdv-badge--neutral'
                    }`}
                  >
                    {item.priority === 'critical'
                      ? 'Key proof'
                      : item.priority === 'recommended'
                      ? 'Helpful'
                      : 'Optional'}
                  </span>
                </div>
                <p className="sfdv-muted" style={{ margin: '0.2rem 0 0' }}>
                  {item.note}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="sfdv-section" aria-labelledby="draft-form-heading">
        <h2 id="draft-form-heading">Prepare a Local Draft (Never Submitted Online)</h2>
        <p className="sfdv-muted">
          Storage mode: <strong>{storageMode === 'localStorage' ? 'Browser localStorage (device only)' : 'In-memory session fallback'}</strong>. References are masked (only trailing characters kept) and detected Aadhaar/PAN/phone/email/UPI strings are redacted on save.
        </p>

        {liveScan.hasSensitiveData && (
          <div className="sfdv-callout sfdv-callout--error" role="alert">
            <strong>Sensitive identifier detected — please remove before saving:</strong>
            <p>
              Detected: {liveScan.findings.map((f) => `${f.label} (${f.count})`).join(', ')}. Saving will automatically redact supported patterns, but avoid entering them altogether.
            </p>
          </div>
        )}

        <form onSubmit={handleSave} className="sfdv-card" noValidate>
          <div className="sfdv-form-grid">
            <div className="sfdv-field">
              <label htmlFor="draft-state">State / UT *</label>
              <select
                id="draft-state"
                className="sfdv-select"
                value={stateCode === 'ALL' ? '' : stateCode}
                onChange={(event) => setStateCode(event.target.value || 'ALL')}
                aria-invalid={Boolean(errors.stateCode)}
                aria-describedby={errors.stateCode ? 'draft-state-err' : undefined}
              >
                <option value="">-- Select State / UT --</option>
                {STATE_OPTIONS.filter((s) => s.code !== 'ALL').map((state) => (
                  <option key={state.code} value={state.code}>
                    {state.name}
                  </option>
                ))}
              </select>
              {errors.stateCode && (
                <p id="draft-state-err" className="sfdv-error-text" role="alert">
                  {errors.stateCode}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-district">District *</label>
              <input
                id="draft-district"
                type="text"
                className="sfdv-input"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                aria-invalid={Boolean(errors.district)}
                aria-describedby={errors.district ? 'draft-district-err' : undefined}
                placeholder="District name only (no home address)"
              />
              {errors.district && (
                <p id="draft-district-err" className="sfdv-error-text" role="alert">
                  {errors.district}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-product">Product / seed variety / fertilizer grade *</label>
              <input
                id="draft-product"
                type="text"
                className="sfdv-input"
                value={productName}
                onChange={(event) => setProductName(event.target.value)}
                aria-invalid={Boolean(errors.productName)}
                aria-describedby={errors.productName ? 'draft-product-err' : undefined}
                placeholder="e.g., DAP 18-46-0 (50 kg) or Paddy Seed"
              />
              {errors.productName && (
                <p id="draft-product-err" className="sfdv-error-text" role="alert">
                  {errors.productName}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-shop">Outlet / market landmark (optional)</label>
              <input
                id="draft-shop"
                type="text"
                className="sfdv-input"
                value={shopLabel}
                onChange={(event) => setShopLabel(event.target.value)}
                placeholder="Do not enter owner phone or personal ID"
              />
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-licence">Displayed licence ref (masked on save)</label>
              <input
                id="draft-licence"
                type="text"
                className="sfdv-input"
                value={licenceRef}
                onChange={(event) => setLicenceRef(event.target.value)}
                aria-invalid={Boolean(errors.licenceRef)}
                aria-describedby={errors.licenceRef ? 'draft-licence-err' : undefined}
                placeholder="Optional Form B / A2 ref"
              />
              {errors.licenceRef && (
                <p id="draft-licence-err" className="sfdv-error-text" role="alert">
                  {errors.licenceRef}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-batch">Batch / lot / tag ref (masked on save)</label>
              <input
                id="draft-batch"
                type="text"
                className="sfdv-input"
                value={batchOrLot}
                onChange={(event) => setBatchOrLot(event.target.value)}
                aria-invalid={Boolean(errors.batchOrLot)}
                aria-describedby={errors.batchOrLot ? 'draft-batch-err' : undefined}
                placeholder="Printed on sealed bag or seed tag"
              />
              {errors.batchOrLot && (
                <p id="draft-batch-err" className="sfdv-error-text" role="alert">
                  {errors.batchOrLot}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-date">Incident date (optional)</label>
              <input
                id="draft-date"
                type="date"
                className="sfdv-input"
                value={incidentDate}
                max={referenceDate}
                onChange={(event) => setIncidentDate(event.target.value)}
                aria-invalid={Boolean(errors.incidentDate)}
                aria-describedby={errors.incidentDate ? 'draft-date-err' : undefined}
              />
              {errors.incidentDate && (
                <p id="draft-date-err" className="sfdv-error-text" role="alert">
                  {errors.incidentDate}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-receipt">Form M / e-POS receipt given?</label>
              <select
                id="draft-receipt"
                className="sfdv-select"
                value={receiptGiven}
                onChange={(event) => setReceiptGiven(event.target.value)}
              >
                <option value="no">No — refused or not offered</option>
                <option value="partial">Partial / handwritten slip only</option>
                <option value="yes">Yes — proper printed bill received</option>
                <option value="unknown">Did not buy / unsure</option>
              </select>
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-mrp">Printed MRP / listed rate (INR, optional)</label>
              <input
                id="draft-mrp"
                type="number"
                min="0"
                step="0.01"
                className="sfdv-input"
                value={listedPrice}
                onChange={(event) => setListedPrice(event.target.value)}
                aria-invalid={Boolean(errors.listedPrice)}
                aria-describedby={errors.listedPrice ? 'draft-mrp-err' : undefined}
              />
              {errors.listedPrice && (
                <p id="draft-mrp-err" className="sfdv-error-text" role="alert">
                  {errors.listedPrice}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-charged">Amount charged (INR, optional)</label>
              <input
                id="draft-charged"
                type="number"
                min="0"
                step="0.01"
                className="sfdv-input"
                value={chargedPrice}
                onChange={(event) => setChargedPrice(event.target.value)}
                aria-invalid={Boolean(errors.chargedPrice)}
                aria-describedby={errors.chargedPrice ? 'draft-charged-err' : undefined}
              />
              {errors.chargedPrice && (
                <p id="draft-charged-err" className="sfdv-error-text" role="alert">
                  {errors.chargedPrice}
                </p>
              )}
            </div>

            <div className="sfdv-field">
              <label htmlFor="draft-ack">Official acknowledgement ref (if already filed)</label>
              <input
                id="draft-ack"
                type="text"
                className="sfdv-input"
                value={acknowledgementRef}
                onChange={(event) => setAcknowledgementRef(event.target.value)}
                placeholder="Masked on save"
              />
            </div>

            <div className="sfdv-field sfdv-form-span-full">
              <label htmlFor="draft-summary">Factual description (15–1000 characters) *</label>
              <textarea
                id="draft-summary"
                className="sfdv-textarea"
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                aria-invalid={Boolean(errors.summary)}
                aria-describedby={errors.summary ? 'draft-summary-err' : undefined}
                placeholder="Describe objectively what happened (e.g., bag seal looked re-stitched, no Form M issued, stock board blank)."
              />
              {errors.summary && (
                <p id="draft-summary-err" className="sfdv-error-text" role="alert">
                  {errors.summary}
                </p>
              )}
            </div>
          </div>

          <div className="sfdv-actions">
            <button type="submit" className="sfdv-btn">
              Save local draft (masked)
            </button>
          </div>
          {statusMessage && (
            <div className="sfdv-callout sfdv-callout--guidance" role="status" aria-live="polite">
              <p>{statusMessage}</p>
            </div>
          )}
        </form>
      </section>

      <section className="sfdv-section" aria-labelledby="saved-drafts-heading">
        <h2 id="saved-drafts-heading">Saved Local Drafts ({drafts.length})</h2>
        {drafts.length === 0 ? (
          <div className="sfdv-empty">
            <p>No local complaint drafts saved yet. Drafts stay exclusively on this device.</p>
          </div>
        ) : (
          <div className="sfdv-grid">
            {drafts.map((draft) => (
              <article key={draft.id} className="sfdv-card">
                <div className="sfdv-badges">
                  <LayerBadge layerId="local_draft" />
                  {draft.redactionApplied && (
                    <span className="sfdv-badge sfdv-badge--warn">Sensitive text redacted</span>
                  )}
                </div>
                <h3>{draft.productName}</h3>
                <dl className="sfdv-dl">
                  <dt>Jurisdiction</dt>
                  <dd>
                    {draft.stateCode} — {draft.district}
                  </dd>
                  <dt>Licence (masked)</dt>
                  <dd>{draft.licenceRefMasked || 'Not recorded'}</dd>
                  <dt>Batch / Lot (masked)</dt>
                  <dd>{draft.batchOrLotMasked || 'Not recorded'}</dd>
                  <dt>Saved</dt>
                  <dd>{draft.savedAt}</dd>
                </dl>
                <p>{draft.summary}</p>
                <div className="sfdv-actions">
                  <button
                    type="button"
                    className="sfdv-btn sfdv-btn--secondary"
                    onClick={() => handleExportDraft(draft)}
                  >
                    Download Markdown
                  </button>
                  <button
                    type="button"
                    className="sfdv-btn sfdv-btn--danger"
                    onClick={() => onDeleteDraft(draft.id)}
                  >
                    Delete draft
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function EscalationSourcesPanel({
  stateCode,
  setStateCode,
  inputType,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [complaintCategory, setComplaintCategory] = useState('suspected_adulteration');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [sourceQuery, setSourceQuery] = useState('');
  const [exportNotice, setExportNotice] = useState('');

  const route = useMemo(
    () =>
      resolveEscalationRoute({
        stateCode: stateCode === 'ALL' ? 'OTHER' : stateCode,
        complaintCategory,
        inputType: inputType === 'all' ? 'both' : inputType,
      }),
    [stateCode, complaintCategory, inputType],
  );

  const auditedSources = useMemo(
    () =>
      filterSources(
        OFFICIAL_SOURCES,
        {
          stateCode: 'ALL',
          inputType: 'all',
          freshness: freshnessFilter,
          query: sourceQuery,
        },
        referenceDate,
      ),
    [freshnessFilter, sourceQuery, referenceDate],
  );

  function handleExportCsv() {
    const csv = formatSourcesCsv(auditedSources, referenceDate);
    triggerDownload(
      `seed-fertilizer-official-sources-${referenceDate}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    setExportNotice(
      `Exported ${auditedSources.length} source record${auditedSources.length === 1 ? '' : 's'} as formula-safe CSV.`,
    );
  }

  return (
    <div id="panel-escalation" role="tabpanel" aria-labelledby="tab-escalation" tabIndex={0}>
      <section className="sfdv-section" aria-labelledby="escalation-heading">
        <h2 id="escalation-heading">4. Official Inspection &amp; Department Escalation Routes</h2>
        <p className="sfdv-muted">
          Choose your state and issue type to map the right sequence from immediate advisory to Block Inspector, District Licensing Authority, State Lab, and parallel consumer/public-grievance portals.
        </p>

        <div className="sfdv-filters">
          <div className="sfdv-field">
            <label htmlFor="sfdv-esc-state">State / UT</label>
            <select
              id="sfdv-esc-state"
              className="sfdv-select"
              value={stateCode === 'ALL' ? 'OTHER' : stateCode}
              onChange={(event) => setStateCode(event.target.value)}
            >
              {STATE_OPTIONS.filter((s) => s.code !== 'ALL').map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sfdv-field">
            <label htmlFor="sfdv-esc-cat">Issue category</label>
            <select
              id="sfdv-esc-cat"
              className="sfdv-select"
              value={complaintCategory}
              onChange={(event) => setComplaintCategory(event.target.value)}
            >
              {COMPLAINT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ol className="sfdv-steps">
          {route.steps.map((step) => (
            <li key={step.step} className="sfdv-step">
              <h3>
                Step {step.step}: {step.level}
              </h3>
              <p>
                <strong>Authority:</strong> {step.authority}
              </p>
              <p>{step.action}</p>
              <p className="sfdv-muted">
                <strong>Reference:</strong> {step.reference}
              </p>
              {step.url && isSafeOfficialGovUrl(step.url) && (
                <p style={{ margin: '0.35rem 0 0' }}>
                  <a href={step.url} target="_blank" rel="noopener noreferrer">
                    Visit official site ({new URL(step.url).hostname})
                  </a>
                </p>
              )}
            </li>
          ))}
        </ol>

        <div className="sfdv-grid">
          {CENTRAL_HELPLINES.map((hl) => (
            <article key={hl.id} className="sfdv-card">
              <h3>{hl.agency}</h3>
              <p>
                <strong>Number:</strong> <code>{hl.number}</code>
              </p>
              <p className="sfdv-muted">
                {hl.timing} — {hl.coverage}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="sfdv-section" aria-labelledby="sources-audit-heading">
        <h2 id="sources-audit-heading">Official Source Registry &amp; Freshness Audit</h2>
        <p className="sfdv-muted">
          Every time-sensitive reference is tied to an official domain, jurisdiction, last-verified date, and review cadence. Stale, overdue, archived, and unavailable links are surfaced explicitly.
        </p>

        <div className="sfdv-filters">
          <div className="sfdv-field">
            <label htmlFor="sfdv-src-freshness">Freshness status</label>
            <select
              id="sfdv-src-freshness"
              className="sfdv-select"
              value={freshnessFilter}
              onChange={(event) => setFreshnessFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {Object.values(FRESHNESS_STATES).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sfdv-field">
            <label htmlFor="sfdv-src-search">Search sources</label>
            <input
              id="sfdv-src-search"
              type="search"
              className="sfdv-input"
              value={sourceQuery}
              onChange={(event) => setSourceQuery(event.target.value)}
              placeholder="e.g., SATHI, Bihar, FCO, stale"
            />
          </div>
        </div>

        <div className="sfdv-actions">
          <button type="button" className="sfdv-btn sfdv-btn--secondary" onClick={handleExportCsv}>
            Export source register (CSV)
          </button>
        </div>
        {exportNotice && (
          <p className="sfdv-muted" role="status" aria-live="polite">
            {exportNotice}
          </p>
        )}

        {auditedSources.length === 0 ? (
          <div className="sfdv-empty">
            <p>No official source entries match this freshness filter or search query.</p>
          </div>
        ) : (
          <div className="sfdv-table-wrap">
            <table className="sfdv-table">
              <thead>
                <tr>
                  <th scope="col">Source &amp; Authority</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Status</th>
                  <th scope="col">Official Link / Notes</th>
                </tr>
              </thead>
              <tbody>
                {auditedSources.map((source) => (
                  <tr key={source.id}>
                    <td>
                      <strong>{source.title}</strong>
                      <div className="sfdv-muted">{source.authority}</div>
                    </td>
                    <td>{source.jurisdiction}</td>
                    <td>
                      {source.lastVerifiedDate}
                      <div className="sfdv-muted">Every {source.reviewCadenceDays} days</div>
                    </td>
                    <td>
                      <FreshnessBadge freshness={source.freshness} />
                      <div style={{ marginTop: '0.25rem' }}>
                        <LayerBadge layerId={source.layer} />
                      </div>
                    </td>
                    <td>
                      {source.url && isSafeOfficialGovUrl(source.url) ? (
                        <a href={source.url} target="_blank" rel="noopener noreferrer">
                          {source.url}
                        </a>
                      ) : (
                        <span className="sfdv-error-text">
                          {source.legacyHostLabel || 'Unavailable / link withheld'}
                        </span>
                      )}
                      <div className="sfdv-muted">{source.verificationNote}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
