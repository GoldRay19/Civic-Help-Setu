import {
  CATALOG_METADATA,
  FRESHNESS_BADGE_LABELS,
  STATE_PROFILES,
} from './catalog.js';
import {
  DEPARTMENT_TYPES,
  FRESHNESS_STATUS,
  HOST_TRUST_TIER,
  NON_CLAIM_NOTICES,
  SERVICE_TYPES,
} from './schema.js';

export function SourceStatusBadge({ source }) {
  if (!source) return null;
  const label = FRESHNESS_BADGE_LABELS[source.freshnessStatus] || source.freshnessStatus;
  const hostTier = source.urlCheck?.hostTier;

  return (
    <span className="odp-kicker-row">
      <span className={`odp-pill odp-pill-${source.freshnessStatus}`}>
        {label}
      </span>
      {hostTier === HOST_TRUST_TIER.OFFICIAL_GOV_NIC && (
        <span className="odp-pill odp-pill-verified">Official .gov.in / .nic.in</span>
      )}
      {hostTier === HOST_TRUST_TIER.RECOGNIZED_INSTITUTIONAL_PARTNER && (
        <span className="odp-pill odp-pill-partner">
          Hospital-Hosted Partner — Cross-Check via NOTTO
        </span>
      )}
      {hostTier === HOST_TRUST_TIER.UNTRUSTED_OR_INVALID && (
        <span className="odp-pill odp-pill-unavailable">
          Untrusted / Invalid URL Blocked
        </span>
      )}
      {source.dataKind === 'synthetic_edge_case' && (
        <span className="odp-pill odp-pill-conflicting">Synthetic Test Fixture</span>
      )}
    </span>
  );
}

export function SourceLink({ source }) {
  if (!source) return <span>Source metadata unavailable.</span>;
  if (!source.isClickable) {
    return (
      <span className="odp-link-suppressed">
        Link suppressed ({source.freshnessStatus === FRESHNESS_STATUS.UNAVAILABLE
          ? 'unavailable or blocked host'
          : 'unverified link'}) — use helpline {CATALOG_METADATA.nationalHelpline}
      </span>
    );
  }
  return (
    <a
      className="odp-source-link"
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {source.url}
    </a>
  );
}

function getFreshnessDateText(source) {
  if (!source) return 'Not available';
  return source.lastVerifiedDate ? source.lastVerifiedDate : 'Missing verification date';
}

export function AuthorityPanel({ authoritySummary, conflictGroups }) {
  const {
    stateProfile,
    usedFallback,
    displayState,
    displayDistrict,
    selectedService,
    primaryAuthority,
    stateSource,
    nottoApex,
    nottoAbdm,
    igodSource,
    recommendedAction,
  } = authoritySummary;

  return (
    <section
      id="panel-authority"
      role="tabpanel"
      aria-labelledby="tab-authority"
      className="odp-panel"
    >
      <h2>Identify the Right Authority &amp; Jurisdiction</h2>
      <p className="odp-lead">
        Showing guidance for <strong>{displayState}</strong> — District:{' '}
        <strong>{displayDistrict}</strong> — Service:{' '}
        <strong>{selectedService.label}</strong>.
      </p>

      {usedFallback && (
        <div className="odp-alert odp-alert-info" role="status">
          <strong>All-India NOTTO Fallback Active:</strong> No standalone state SOTTO portal is
          hard-coded for this selection. Use NOTTO’s national portal and the IGOD directory below
          to find your State Health Department or District Chief Medical Officer.
        </div>
      )}

      {stateSource?.freshnessStatus === FRESHNESS_STATUS.STALE && (
        <div className="odp-alert odp-alert-warn" role="alert">
          <strong>Stale State Source Warning:</strong> {stateSource.freshnessExplanation}
        </div>
      )}

      {stateSource?.urlCheck?.hostTier ===
        HOST_TRUST_TIER.RECOGNIZED_INSTITUTIONAL_PARTNER && (
        <div className="odp-alert odp-alert-warn" role="note">
          <strong>Institutional Partner Domain Notice:</strong> {stateSource.title} is hosted
          outside <code>.gov.in</code> / <code>.nic.in</code>. Always cross-check links and submit
          online Form 7 pledges directly via <code>https://notto.abdm.gov.in/</code>.
        </div>
      )}

      <div className="odp-card-grid">
        <article className="odp-card odp-card-selected">
          <p className="odp-kicker">Recommended First Point of Contact</p>
          <h3>{primaryAuthority?.title || stateProfile.authorityName}</h3>
          <p>{recommendedAction}</p>
          <p className="odp-meta">
            <strong>Jurisdiction:</strong> {displayState} · <strong>Helpline:</strong>{' '}
            {primaryAuthority?.helpline || stateProfile.helpline}
          </p>
          <p className="odp-meta">
            <strong>Last verified:</strong> {getFreshnessDateText(primaryAuthority)}
          </p>
          <SourceStatusBadge source={primaryAuthority} />
          <p>
            <SourceLink source={primaryAuthority} />
          </p>
        </article>

        <article className="odp-card">
          <p className="odp-kicker">State / Regional Authority (SOTTO / ROTTO)</p>
          <h3>{stateProfile.authorityName}</h3>
          <p>{stateProfile.localVariationNote}</p>
          <p className="odp-meta">
            <strong>Local variation note:</strong> {stateProfile.serviceNote}
          </p>
          <p className="odp-meta">
            <strong>Last verified:</strong> {getFreshnessDateText(stateSource)}
          </p>
          <SourceStatusBadge source={stateSource} />
          <p>
            <SourceLink source={stateSource} />
          </p>
        </article>

        <article className="odp-card">
          <p className="odp-kicker">National Apex &amp; Online Pledge Portal</p>
          <h3>NOTTO &amp; NOTTO–ABDM (MoHFW / NHA)</h3>
          <p>
            24x7 toll-free national helpline: <strong>{CATALOG_METADATA.nationalHelpline}</strong>{' '}
            (never pay fees to agents or unofficial websites).
          </p>
          <p className="odp-meta">
            <strong>Apex portal:</strong> <SourceLink source={nottoApex} /> (verified{' '}
            {getFreshnessDateText(nottoApex)})
          </p>
          <p className="odp-meta">
            <strong>Online Form 7 portal:</strong> <SourceLink source={nottoAbdm} /> (verified{' '}
            {getFreshnessDateText(nottoAbdm)})
          </p>
          <p className="odp-meta">
            <strong>District Health Directory (IGOD):</strong> <SourceLink source={igodSource} />{' '}
            (verified {getFreshnessDateText(igodSource)})
          </p>
        </article>
      </div>

      {conflictGroups.length > 0 && (
        <div className="odp-alert odp-alert-info" role="region" aria-label="Procedural differences">
          <strong>Important Distinction Shown Side-by-Side (Form 2 vs Form 7):</strong>
          <div className="odp-card-grid" style={{ marginTop: '0.6rem' }}>
            {conflictGroups[0].items.map((item) => (
              <div key={item.id} className="odp-card">
                <SourceStatusBadge source={item} />
                <h3>{item.title}</h3>
                <p>{item.conflictNote}</p>
                <p className="odp-meta">
                  Jurisdiction: {item.jurisdictionLabel} · Last verified:{' '}
                  {getFreshnessDateText(item)}
                </p>
                <SourceLink source={item} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function RegistrationPanel({ pathways }) {
  return (
    <section
      id="panel-registration"
      role="tabpanel"
      aria-labelledby="tab-registration"
      className="odp-panel"
    >
      <h2>Official Pledge Registration &amp; Identity Requirements</h2>
      <p className="odp-lead">
        Compare recognized government registration routes. The route matching your selected service
        is highlighted first. You never enter Aadhaar, ABHA, or driving licence numbers in Civic
        Help Setu.
      </p>

      <div className="odp-alert odp-alert-warn" role="note">
        <strong>Medical Eligibility Reminder:</strong> {NON_CLAIM_NOTICES.NO_MEDICAL_ELIGIBILITY}
      </div>

      <div className="odp-card-grid">
        {pathways.map((pathway) => (
          <article
            key={pathway.id}
            className={`odp-card ${pathway.isSelected ? 'odp-card-selected' : ''}`}
          >
            <p className="odp-kicker">
              {pathway.isSelected ? 'Selected Service · ' : ''}
              {pathway.badge}
            </p>
            <h3>{pathway.title}</h3>
            <p>
              <strong>Who can pledge:</strong> {pathway.whoCanPledge}
            </p>
            <p>
              <strong>Cost:</strong> {pathway.feeNote}
            </p>

            <h4>Identity &amp; Witness Requirements</h4>
            <ul className="odp-list">
              {pathway.identityRequirements.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>

            <h4>Step-by-Step Process</h4>
            <ol className="odp-list">
              {pathway.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>

            <p className="odp-meta">
              <strong>Key limit:</strong> {pathway.caveat}
            </p>
            {pathway.source && (
              <>
                <SourceStatusBadge source={pathway.source} />
                <p className="odp-meta">
                  <strong>Jurisdiction:</strong> {pathway.source.jurisdictionLabel} ·{' '}
                  <strong>Last verified:</strong> {getFreshnessDateText(pathway.source)}
                </p>
                <p>
                  <SourceLink source={pathway.source} />
                </p>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function UpdatesPanel({ updateRoutes }) {
  return (
    <section
      id="panel-updates"
      role="tabpanel"
      aria-labelledby="tab-updates"
      className="odp-panel"
    >
      <h2>Record Updates, Withdrawal &amp; Status Inquiries</h2>
      <p className="odp-lead">
        A voluntary organ donation pledge can be modified or withdrawn at any time directly through
        the responsible government authority. Civic Help Setu does not submit updates, cancel
        pledges, or look up live government records.
      </p>

      <div className="odp-card-grid">
        {updateRoutes.map((route) => (
          <article
            key={route.id}
            className={`odp-card ${route.isSelected ? 'odp-card-selected' : ''}`}
          >
            <p className="odp-kicker">
              {route.isSelected ? 'Selected Service · ' : ''}
              {route.channel}
            </p>
            <h3>{route.title}</h3>
            <ol className="odp-list">
              {route.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="odp-meta">
              <strong>Privacy tip:</strong> {route.privacyNote}
            </p>
            <p className="odp-meta">
              <strong>Verification boundary:</strong> {route.officialVerificationLimit}
            </p>
            {route.source && (
              <>
                <SourceStatusBadge source={route.source} />
                <p className="odp-meta">
                  <strong>Last verified:</strong> {getFreshnessDateText(route.source)}
                </p>
                <p>
                  <SourceLink source={route.source} />
                </p>
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

export function FamilyPanel({
  checklistState,
  onToggleItem,
  referenceNotes,
  formValues,
  formErrors,
  onFormChange,
  onFormSubmit,
  onRemoveNote,
  onLoadSampleNotes,
  eligibilityCheckText,
  onEligibilityCheckChange,
  eligibilityCheckResult,
  persistLocally,
  onTogglePersist,
  onClearAll,
  onDownloadText,
  onDownloadJson,
  onPrint,
}) {
  const showCustomState = formValues.stateCode === 'other_state_ut';

  return (
    <section
      id="panel-family"
      role="tabpanel"
      aria-labelledby="tab-family"
      className="odp-panel"
    >
      <h2>Family Communication Guide &amp; Hospital Coordination (Form 8 / Form 10)</h2>
      <p className="odp-lead">
        Under THOTA, signing Form 7 or carrying a donor card expresses personal intent — near-relative
        written consent (<strong>Form 8</strong>) is still required at the relevant time. Sharing
        your wish calmly with family is the most important practical step after pledging.
      </p>

      <div className="odp-card-grid">
        <article className="odp-card">
          <h3>Interactive Family Discussion Checklist</h3>
          <p className="odp-meta">
            Progress: <strong>{checklistState.completedCount}</strong> of{' '}
            <strong>{checklistState.totalCount}</strong> topics ({checklistState.percent}%) — local
            only, no medical details required.
          </p>
          <progress
            className="odp-progress"
            max={checklistState.totalCount}
            value={checklistState.completedCount}
            aria-label="Family discussion checklist completion"
          />
          <ul className="odp-checklist">
            {checklistState.items.map((item) => (
              <li key={item.id}>
                <label className="odp-check-label">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => onToggleItem(item.id)}
                    aria-describedby={`hint-${item.id}`}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <br />
                    <span id={`hint-${item.id}`} className="odp-meta">
                      {item.detail}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </article>

        <article className="odp-card">
          <h3>How Authorized Hospital Coordination Works</h3>
          <p className="odp-meta">
            Statutory sequence under THOTA, 1994 &amp; Rules, 2014 (life-saving care always comes
            first):
          </p>
          <ol className="odp-list">
            {checklistState.hospitalStages.map((stage) => (
              <li key={stage.order}>
                <strong>{stage.title}</strong> ({stage.statutoryRef}): {stage.summary}
              </li>
            ))}
          </ol>

          <div className="odp-alert odp-alert-warn" role="region" aria-label="Medical eligibility boundary checker">
            <label htmlFor="odp-medical-question">
              <strong>Have a question about medical eligibility?</strong>
            </label>
            <p className="odp-meta">
              Test what this guide refuses to predict (nothing typed here is uploaded or saved).
            </p>
            <input
              id="odp-medical-question"
              type="text"
              value={eligibilityCheckText}
              onChange={(e) => onEligibilityCheckChange(e.target.value)}
              placeholder="e.g., Am I eligible to donate with diabetes?"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                marginTop: '0.4rem',
                padding: '0.5rem 0.65rem',
                border: '1px solid #d97706',
                borderRadius: '8px',
                font: 'inherit',
              }}
            />
            {eligibilityCheckResult.requested && (
              <p className="odp-field-error" role="alert" style={{ marginTop: '0.45rem' }}>
                Refused: {eligibilityCheckResult.matchedReason} Call NOTTO{' '}
                {CATALOG_METADATA.nationalHelpline} or ask an authorized physician at the relevant
                time.
              </p>
            )}
          </div>
        </article>
      </div>

      <article className="odp-card odp-card-dashed odp-no-print" style={{ marginTop: '1rem' }}>
        <p className="odp-kicker">Local User Note Layer · Not Verified Government Data</p>
        <h3>Optional Privacy-Masked Reference Reminder</h3>
        <p className="odp-meta">{NON_CLAIM_NOTICES.PRIVACY_LOCAL_ONLY}</p>

        <form onSubmit={onFormSubmit} noValidate className="odp-selector-grid">
          <div className="odp-field">
            <label htmlFor="ref-state">State / UT</label>
            <select
              id="ref-state"
              value={formValues.stateCode}
              onChange={(e) => onFormChange('stateCode', e.target.value)}
              aria-invalid={Boolean(formErrors.stateCode)}
              aria-describedby={formErrors.stateCode ? 'err-ref-state' : undefined}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            {formErrors.stateCode && (
              <span id="err-ref-state" className="odp-field-error" role="alert">
                {formErrors.stateCode}
              </span>
            )}
          </div>

          {showCustomState && (
            <div className="odp-field">
              <label htmlFor="ref-custom-state">Custom State / UT Name</label>
              <input
                id="ref-custom-state"
                type="text"
                value={formValues.customStateName}
                onChange={(e) => onFormChange('customStateName', e.target.value)}
                placeholder="e.g., Himachal Pradesh"
                aria-invalid={Boolean(formErrors.customStateName)}
                aria-describedby={
                  formErrors.customStateName ? 'err-ref-custom-state' : undefined
                }
              />
              {formErrors.customStateName && (
                <span id="err-ref-custom-state" className="odp-field-error" role="alert">
                  {formErrors.customStateName}
                </span>
              )}
            </div>
          )}

          <div className="odp-field">
            <label htmlFor="ref-district">District (optional)</label>
            <input
              id="ref-district"
              type="text"
              value={formValues.district}
              onChange={(e) => onFormChange('district', e.target.value)}
              placeholder="e.g., Pune"
              aria-invalid={Boolean(formErrors.district)}
              aria-describedby={formErrors.district ? 'err-ref-district' : undefined}
            />
            {formErrors.district && (
              <span id="err-ref-district" className="odp-field-error" role="alert">
                {formErrors.district}
              </span>
            )}
          </div>

          <div className="odp-field">
            <label htmlFor="ref-service">Related Service</label>
            <select
              id="ref-service"
              value={formValues.serviceId}
              onChange={(e) => onFormChange('serviceId', e.target.value)}
            >
              {SERVICE_TYPES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="odp-field">
            <label htmlFor="ref-label">Reminder Label (required)</label>
            <input
              id="ref-label"
              type="text"
              value={formValues.referenceLabel}
              onChange={(e) => onFormChange('referenceLabel', e.target.value)}
              placeholder="e.g., Family binder PDF location"
              aria-invalid={Boolean(formErrors.referenceLabel)}
              aria-describedby={formErrors.referenceLabel ? 'err-ref-label' : undefined}
            />
            {formErrors.referenceLabel && (
              <span id="err-ref-label" className="odp-field-error" role="alert">
                {formErrors.referenceLabel}
              </span>
            )}
          </div>

          <div className="odp-field">
            <label htmlFor="ref-code">Acknowledgment Code (masked to last 4 chars)</label>
            <input
              id="ref-code"
              type="text"
              value={formValues.referenceCode}
              onChange={(e) => onFormChange('referenceCode', e.target.value)}
              placeholder="Optional — full value is discarded"
              aria-invalid={Boolean(formErrors.referenceCode)}
              aria-describedby={formErrors.referenceCode ? 'err-ref-code' : undefined}
            />
            {formErrors.referenceCode && (
              <span id="err-ref-code" className="odp-field-error" role="alert">
                {formErrors.referenceCode}
              </span>
            )}
          </div>

          <div className="odp-field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="ref-note">Personal Reminder Note (no health data or IDs)</label>
            <textarea
              id="ref-note"
              rows={2}
              value={formValues.note}
              onChange={(e) => onFormChange('note', e.target.value)}
              placeholder="e.g., Shared printed Form 7 location with spouse and sister."
              aria-invalid={Boolean(formErrors.note)}
              aria-describedby={formErrors.note ? 'err-ref-note' : undefined}
            />
            {formErrors.note && (
              <span id="err-ref-note" className="odp-field-error" role="alert">
                {formErrors.note}
              </span>
            )}
          </div>

          <div className="odp-actions" style={{ gridColumn: '1 / -1', marginTop: 0 }}>
            <button type="submit" className="odp-btn">
              Add Masked Local Reminder
            </button>
            <button
              type="button"
              className="odp-btn odp-btn-secondary"
              onClick={onLoadSampleNotes}
            >
              Load Illustrative Sample Notes
            </button>
          </div>
        </form>

        <div style={{ marginTop: '1rem' }}>
          <label className="odp-toggle-inline">
            <input
              type="checkbox"
              checked={persistLocally}
              onChange={(e) => onTogglePersist(e.target.checked)}
            />
            Save checklist &amp; masked reminders in this browser (opt-in, off by default)
          </label>
        </div>

        <div className="odp-actions">
          <button type="button" className="odp-btn odp-btn-secondary" onClick={onDownloadText}>
            Export Family Summary (.txt)
          </button>
          <button type="button" className="odp-btn odp-btn-secondary" onClick={onDownloadJson}>
            Export Redacted Data (.json)
          </button>
          <button type="button" className="odp-btn odp-btn-secondary" onClick={onPrint}>
            Print Summary
          </button>
          <button type="button" className="odp-btn odp-btn-danger" onClick={onClearAll}>
            Clear All Local Data
          </button>
        </div>
      </article>

      <div style={{ marginTop: '1rem' }}>
        <h3>Saved Local Reminders ({referenceNotes.length})</h3>
        {referenceNotes.length === 0 ? (
          <p className="odp-empty">
            No local reminders saved yet. Add a masked reminder above or load illustrative sample
            notes (zero real personal data).
          </p>
        ) : (
          <ul className="odp-source-list">
            {referenceNotes.map((entry) => (
              <li key={entry.id} className="odp-card odp-card-dashed">
                <span className="odp-kicker-row">
                  <span className="odp-pill odp-pill-partner">Local Note (Not Official)</span>
                  {entry.isIllustrativeSample && (
                    <span className="odp-pill odp-pill-conflicting">Illustrative Sample</span>
                  )}
                  {entry.maskedReference && (
                    <span className="odp-pill">{entry.maskedReference}</span>
                  )}
                </span>
                <h3>{entry.referenceLabel}</h3>
                {entry.note && <p>{entry.note}</p>}
                <p className="odp-meta">
                  Location: {entry.district ? `${entry.district}, ` : ''}
                  {entry.customStateName || entry.stateCode} · Saved locally: {entry.savedDate}
                </p>
                {entry.redactedCategories?.length > 0 && (
                  <p className="odp-field-error" role="status">
                    Automatically redacted sensitive pattern(s):{' '}
                    {entry.redactedCategories.join(', ')}.
                  </p>
                )}
                {entry.medicalEligibilityFlagged && (
                  <p className="odp-field-error" role="status">
                    Medical-eligibility phrasing detected — consult authorized medical professionals
                    at the relevant time.
                  </p>
                )}
                <div className="odp-actions odp-no-print">
                  <button
                    type="button"
                    className="odp-btn odp-btn-secondary"
                    onClick={() => onRemoveNote(entry.id)}
                  >
                    Remove Reminder
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function SourcesPanel({
  filteredSources,
  freshnessSummary,
  sourceQuery,
  onSourceQueryChange,
  freshnessFilter,
  onFreshnessFilterChange,
  includeEdgeCases,
  onToggleEdgeCases,
  onResetFilters,
  onDownloadCsv,
}) {
  return (
    <section
      id="panel-sources"
      role="tabpanel"
      aria-labelledby="tab-sources"
      className="odp-panel"
    >
      <h2>Official Sources, Trust Tiers &amp; Verification Dates</h2>
      <p className="odp-lead">
        Every time-sensitive claim is linked to its recognized authority, jurisdiction, and
        last-verified date. Unavailable or untrusted links are automatically suppressed.
      </p>

      <div className="odp-summary-strip" aria-label="Source freshness summary">
        <div className="odp-stat">
          <span className="odp-stat-label">Total Shown / Loaded</span>
          <span className="odp-stat-value">
            {filteredSources.length} / {freshnessSummary.total}
          </span>
        </div>
        <div className="odp-stat">
          <span className="odp-stat-label">Verified (≤ 60 Days)</span>
          <span className="odp-stat-value">{freshnessSummary[FRESHNESS_STATUS.VERIFIED]}</span>
        </div>
        <div className="odp-stat">
          <span className="odp-stat-label">Stale / Missing Date</span>
          <span className="odp-stat-value">
            {freshnessSummary[FRESHNESS_STATUS.STALE] +
              freshnessSummary[FRESHNESS_STATUS.MISSING_DATE]}
          </span>
        </div>
        <div className="odp-stat">
          <span className="odp-stat-label">Unavailable / Blocked</span>
          <span className="odp-stat-value">
            {freshnessSummary[FRESHNESS_STATUS.UNAVAILABLE]}
          </span>
        </div>
      </div>

      <div className="odp-selector-grid odp-no-print">
        <div className="odp-field">
          <label htmlFor="src-search">Search Sources</label>
          <input
            id="src-search"
            type="search"
            value={sourceQuery}
            onChange={(e) => onSourceQueryChange(e.target.value)}
            placeholder="e.g., Form 7, Parivahan, TRANSTAN"
          />
        </div>

        <div className="odp-field">
          <label htmlFor="src-freshness-filter">Freshness Filter</label>
          <select
            id="src-freshness-filter"
            value={freshnessFilter}
            onChange={(e) => onFreshnessFilterChange(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="attention">Needs review / cross-check</option>
            <option value={FRESHNESS_STATUS.VERIFIED}>Verified (≤ 60 days)</option>
            <option value={FRESHNESS_STATUS.REVIEW_DUE_SOON}>Review due soon (61–90 days)</option>
            <option value={FRESHNESS_STATUS.STALE}>Stale (&gt; 90 days)</option>
            <option value={FRESHNESS_STATUS.MISSING_DATE}>Missing date</option>
            <option value={FRESHNESS_STATUS.UNAVAILABLE}>Unavailable / blocked</option>
            <option value={FRESHNESS_STATUS.CONFLICTING}>Conflicting / distinct rules</option>
            <option value={FRESHNESS_STATUS.INCOMPLETE}>Incomplete coverage</option>
          </select>
        </div>

        <div className="odp-field">
          <label className="odp-toggle-inline" style={{ paddingTop: '0.5rem' }}>
            <input
              type="checkbox"
              checked={includeEdgeCases}
              onChange={(e) => onToggleEdgeCases(e.target.checked)}
            />
            Include synthetic stale / unavailable source fixtures
          </label>
        </div>
      </div>

      <div className="odp-actions odp-no-print">
        <button type="button" className="odp-btn odp-btn-secondary" onClick={onResetFilters}>
          Reset Source Filters
        </button>
        <button type="button" className="odp-btn odp-btn-secondary" onClick={onDownloadCsv}>
          Export Sources (.csv)
        </button>
      </div>

      {filteredSources.length === 0 ? (
        <div className="odp-empty" style={{ marginTop: '1rem' }}>
          <h3>No matching sources</h3>
          <p>
            No sources matched your current state, department, service, or freshness filters. Reset
            filters or enable national fallback view.
          </p>
          <button type="button" className="odp-btn odp-btn-secondary" onClick={onResetFilters}>
            Reset Filters
          </button>
        </div>
      ) : (
        <ul className="odp-source-list">
          {filteredSources.map((src) => {
            const deptLabel =
              DEPARTMENT_TYPES.find((d) => d.id === src.departmentId)?.label || src.departmentId;
            return (
              <li key={src.id} className="odp-card">
                <SourceStatusBadge source={src} />
                <h3>{src.title}</h3>
                <p>{src.summary}</p>
                <p className="odp-meta">
                  <strong>Authority:</strong> {src.authority} · <strong>Jurisdiction:</strong>{' '}
                  {src.jurisdictionLabel} · <strong>Department:</strong> {deptLabel}
                </p>
                <p className="odp-meta">
                  <strong>Rule / Form:</strong> {src.ruleRef} · <strong>Helpline:</strong>{' '}
                  {src.helpline}
                </p>
                <p className="odp-meta">
                  <strong>Last verified:</strong> {getFreshnessDateText(src)} —{' '}
                  {src.freshnessExplanation}
                </p>
                <p>
                  <SourceLink source={src} />
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
