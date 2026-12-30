/**
 * @file NavigatorPanels.jsx
 * @description Modular, accessible, low-bandwidth UI panels for the Anganwadi
 * Centre Service Information and Grievance Navigator (#7865).
 */

import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  BENEFICIARY_GROUPS,
  DELIVERY_MODES,
  GRIEVANCE_ISSUES,
  GUIDE_META,
  SAKSHAM_UPGRADE_FEATURES,
  SOURCE_CATEGORIES,
  STATUS_META,
} from './catalog.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.incomplete;
  return (
    <span className={`acsn-badge acsn-badge--${meta.code}`} title={meta.label}>
      {meta.tag}
    </span>
  );
}

export function OfficialSourceLink({ source, compact = false }) {
  const href = safeHttpUrl(source?.sourceUrl);
  const status = source?.evaluation?.status || source?.freshnessState || 'incomplete';
  if (!source) return null;

  return (
    <article className={`acsn-source-item${compact ? ' acsn-source-item--compact' : ''}`}>
      <div className="acsn-source-item__top">
        <div className="acsn-source-item__title-wrap">
          <StatusBadge status={status} />
          <span className="acsn-chip">{source.geography}</span>
          <span className="acsn-chip acsn-chip--muted">{source.tier}</span>
        </div>
        <span className="acsn-source-item__date">
          Last verified: <time dateTime={source.lastVerifiedAt}>{source.lastVerifiedAt}</time>
        </span>
      </div>
      <h4 className="acsn-source-item__title">{source.title}</h4>
      <p className="acsn-source-item__meta">{source.authority} — {source.ruleVersion}</p>
      <p className="acsn-source-item__summary">{source.summary}</p>
      {source.evaluation?.reason && status !== 'verified' && (
        <p className="acsn-inline-note">{source.evaluation.reason}</p>
      )}
      {href ? (
        <a
          className="acsn-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {href}
          <span className="acsn-sr-only"> (opens official government site in a new tab)</span>
        </a>
      ) : (
        <p className="acsn-inline-note">Official URL unavailable or failed safety check.</p>
      )}
    </article>
  );
}

export function LocatePanel({ guidance, onDownloadSummary }) {
  return (
    <section aria-labelledby="acsn-locate-heading" className="acsn-stack">
      <div className="acsn-card">
        <div className="acsn-card__head">
          <h2 id="acsn-locate-heading">Locate Anganwadi services</h2>
          <StatusBadge status={guidance.profile.localStatus} />
        </div>
        <p className="acsn-lead">
          Selected jurisdiction: <strong>{guidance.profile.label}</strong>.{' '}
          {guidance.profile.scopeNote}
        </p>
        <div className="acsn-callout acsn-callout--warn" role="note">
          <strong>Availability boundary [UNAVAILABLE]:</strong>{' '}
          {guidance.profile.localGapNote} This guide never guesses centre opening hours,
          daily meal stock, staff names, or street addresses.
        </div>
        {guidance.isFallback && (
          <p className="acsn-inline-note">
            Unknown jurisdiction selected — showing National fallback directory [INCOMPLETE].
          </p>
        )}
      </div>

      <div className="acsn-card">
        <h3>Plain-language locating steps (digital &amp; offline)</h3>
        <ol className="acsn-steps">
          {guidance.locateSteps.map((step) => (
            <li key={step.id} className="acsn-steps__item">
              <div className="acsn-steps__head">
                <strong>{step.title}</strong>
                <span className="acsn-chip">
                  {step.mode === 'low_bandwidth' ? 'Low-bandwidth / offline' : 'Official web portal'}
                </span>
              </div>
              <p>{step.plainText}</p>
            </li>
          ))}
        </ol>
        <div className="acsn-actions">
          <button type="button" className="acsn-btn" onClick={onDownloadSummary}>
            Download text-only summary (.txt)
          </button>
          <button
            type="button"
            className="acsn-btn acsn-btn--secondary"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print low-bandwidth guide
          </button>
        </div>
      </div>

      <div className="acsn-card">
        <h3>Helpline update</h3>
        <p>
          Toll-free POSHAN &amp; PMMVY helpline:{' '}
          <strong>{GUIDE_META.helplineCurrent}</strong> (replaced{' '}
          <strong>{GUIDE_META.helplinePrevious}</strong> effective{' '}
          <time dateTime={GUIDE_META.helplineEffectiveDate}>
            {GUIDE_META.helplineEffectiveDate}
          </time>
          ). {GUIDE_META.helplineNote}
        </p>
      </div>

      <div className="acsn-card">
        <h3>Official sources for {guidance.profile.label}</h3>
        <div className="acsn-source-list">
          {guidance.sources.map((source) => (
            <OfficialSourceLink key={source.id} source={source} compact />
          ))}
        </div>
      </div>
    </section>
  );
}

export function ServicesPanel({
  services,
  deliveryMode,
  beneficiaryGroup,
  serviceQuery,
  onDeliveryModeChange,
  onBeneficiaryChange,
  onQueryChange,
  onResetFilters,
}) {
  return (
    <section aria-labelledby="acsn-services-heading" className="acsn-stack">
      <div className="acsn-card">
        <h2 id="acsn-services-heading">Six publicly documented core service categories</h2>
        <p className="acsn-lead">
          Under Mission Saksham Anganwadi &amp; Poshan 2.0 (subsuming erstwhile ICDS),
          six core services are listed by the Ministry of Women and Child Development.
          Three are delivered directly via the Anganwadi Centre and three in convergence
          with the National Health Mission (NHM) / Public Health Infrastructure.
        </p>

        <div className="acsn-filters" role="search" aria-label="Filter Anganwadi service categories">
          <div className="acsn-field">
            <label htmlFor="acsn-service-mode">Delivery mode</label>
            <select
              id="acsn-service-mode"
              value={deliveryMode}
              onChange={(e) => onDeliveryModeChange(e.target.value)}
            >
              {DELIVERY_MODES.map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.label}
                </option>
              ))}
            </select>
          </div>
          <div className="acsn-field">
            <label htmlFor="acsn-service-group">Beneficiary group</label>
            <select
              id="acsn-service-group"
              value={beneficiaryGroup}
              onChange={(e) => onBeneficiaryChange(e.target.value)}
            >
              {BENEFICIARY_GROUPS.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label}
                </option>
              ))}
            </select>
          </div>
          <div className="acsn-field">
            <label htmlFor="acsn-service-query">Keyword search</label>
            <input
              id="acsn-service-query"
              type="search"
              value={serviceQuery}
              placeholder="e.g. nutrition, immunization, pre-school"
              onChange={(e) => onQueryChange(e.target.value)}
            />
          </div>
        </div>
      </div>

      {services.length === 0 ? (
        <EmptyState
          title="No service categories match your filter"
          message="Try clearing the keyword or selecting 'All' for delivery mode and beneficiary group."
          actionLabel="Reset service filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="acsn-grid">
          {services.map((service) => (
            <article key={service.id} className="acsn-card acsn-service-card">
              <div className="acsn-card__head">
                <h3>{service.title}</h3>
                <span className="acsn-chip">
                  {service.deliveryMode === 'nhm_convergence'
                    ? 'NHM convergence'
                    : 'Direct AWC'}
                </span>
              </div>
              <p className="acsn-muted">{service.deliveryLabel}</p>
              <p>{service.plainSummary}</p>
              <p className="acsn-inline-note">{service.scopeNote}</p>
              <h4>Questions to verify locally</h4>
              <ul className="acsn-list">
                {service.whatToAskLocally.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}

      <div className="acsn-card">
        <h3>Saksham Anganwadi upgrade components (where sanctioned)</h3>
        <p className="acsn-muted">
          Upgrades are rolled out progressively by Government of India and State/UT
          governments; availability at any individual centre is [UNAVAILABLE] here and
          must be confirmed locally.
        </p>
        <ul className="acsn-list">
          {SAKSHAM_UPGRADE_FEATURES.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function GrievancePanel({
  issueId,
  priorContacted,
  locality,
  observedDate,
  summary,
  route,
  prepResult,
  storageConsent,
  storageNotice,
  onIssueChange,
  onPriorContactedChange,
  onLocalityChange,
  onObservedDateChange,
  onSummaryChange,
  onPrepareDraft,
  onDownloadDraft,
  onConsentToggle,
  onSaveDraft,
  onClearSaved,
}) {
  const isSheBox = route.specialRoute === 'she_box';

  return (
    <section aria-labelledby="acsn-grievance-heading" className="acsn-stack">
      <div className="acsn-card">
        <div className="acsn-card__head">
          <h2 id="acsn-grievance-heading">Raise a facility-level grievance</h2>
          <StatusBadge status={route.jurisdiction.profile.localStatus} />
        </div>
        <p className="acsn-lead">
          Choose the issue type to see the appropriate official escalation route.
          Civic Help Setu does <strong>not</strong> file complaints, collect uploads,
          or guarantee response times.
        </p>

        <div className="acsn-filters">
          <div className="acsn-field">
            <label htmlFor="acsn-issue-select">Facility issue type</label>
            <select
              id="acsn-issue-select"
              value={issueId}
              onChange={(e) => onIssueChange(e.target.value)}
            >
              {GRIEVANCE_ISSUES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="acsn-field">
            <label htmlFor="acsn-prior-contacted">Highest office already contacted</label>
            <select
              id="acsn-prior-contacted"
              value={priorContacted}
              onChange={(e) => onPriorContactedChange(e.target.value)}
              disabled={isSheBox}
            >
              <option value="none">None yet</option>
              <option value="centre">Anganwadi Centre / Sector Supervisor</option>
              <option value="cdpo">Block CDPO office</option>
              <option value="dpo_state">District DPO / State WCD department</option>
            </select>
          </div>
        </div>

        <div className={`acsn-callout${isSheBox ? ' acsn-callout--alert' : ''}`} role="note">
          <strong>{route.issue.label}:</strong> {route.guidanceNote}
        </div>
      </div>

      {isSheBox ? (
        <div className="acsn-card">
          <h3>Official workplace complaint portal</h3>
          <p>
            For privacy and safety, do not enter names, phone numbers, or incident
            narratives into Civic Help Setu. Open the official Government of India
            SHe-Box portal directly:
          </p>
          <div className="acsn-source-list">
            {route.primarySources.map((source) => (
              <OfficialSourceLink key={source.id} source={source} compact />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="acsn-card">
            <h3>Recommended escalation path (no guaranteed timelines)</h3>
            <ol className="acsn-steps">
              {route.ladder.map((step) => {
                const isRecommended = route.recommendedStep?.id === step.id;
                return (
                  <li
                    key={step.id}
                    className={`acsn-steps__item${isRecommended ? ' acsn-steps__item--active' : ''}`}
                  >
                    <div className="acsn-steps__head">
                      <strong>
                        Step {step.step}: {step.level} — {step.authority}
                      </strong>
                      {isRecommended && <span className="acsn-chip acsn-chip--accent">Suggested next step</span>}
                    </div>
                    <p>{step.howToApproach}</p>
                    <p className="acsn-inline-note">{step.slaNote}</p>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="acsn-card">
            <h3>What to keep ready (non-sensitive only)</h3>
            <ul className="acsn-list">
              {route.issue.checklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="acsn-inline-note">
              Do NOT enter child names, dates of birth, Aadhaar, PAN, RCH/MCTS IDs,
              ration card numbers, OTPs, phone numbers, bank details, or medical records.
              File uploads and photos are intentionally disabled.
            </p>
          </div>

          <div className="acsn-card">
            <h3>Prepare an unsent local grievance note</h3>
            <p className="acsn-muted">
              Stays strictly on your device unless you choose to download a plain-text
              copy for your own use. It is never transmitted to any server.
            </p>

            <form
              className="acsn-form"
              onSubmit={(e) => {
                e.preventDefault();
                onPrepareDraft();
              }}
              noValidate
            >
              <div className="acsn-filters">
                <div className="acsn-field">
                  <label htmlFor="acsn-locality">General area (Block, Ward, or District)</label>
                  <input
                    id="acsn-locality"
                    type="text"
                    value={locality}
                    maxLength={120}
                    placeholder="e.g. Ward 4, Haveli Block, Pune District"
                    onChange={(e) => onLocalityChange(e.target.value)}
                  />
                </div>
                <div className="acsn-field">
                  <label htmlFor="acsn-observed-date">Date observed (optional, YYYY-MM-DD)</label>
                  <input
                    id="acsn-observed-date"
                    type="text"
                    inputMode="numeric"
                    value={observedDate}
                    maxLength={10}
                    placeholder="e.g. 2026-12-28"
                    onChange={(e) => onObservedDateChange(e.target.value)}
                  />
                </div>
              </div>

              <div className="acsn-field">
                <label htmlFor="acsn-summary">Factual facility summary (min 15 characters, no personal IDs)</label>
                <textarea
                  id="acsn-summary"
                  rows={4}
                  value={summary}
                  maxLength={800}
                  placeholder="Describe the facility service gap plainly without names, phone numbers, or ID numbers."
                  onChange={(e) => onSummaryChange(e.target.value)}
                />
              </div>

              <div className="acsn-actions">
                <button type="submit" className="acsn-btn">
                  Validate &amp; build unsent note
                </button>
                {prepResult?.ok && (
                  <button
                    type="button"
                    className="acsn-btn acsn-btn--secondary"
                    onClick={onDownloadDraft}
                  >
                    Download note (.txt)
                  </button>
                )}
              </div>
            </form>

            {prepResult && !prepResult.ok && prepResult.errors?.length > 0 && (
              <div className="acsn-callout acsn-callout--alert" role="alert">
                <strong>Please review before building your note:</strong>
                <ul className="acsn-list">
                  {prepResult.errors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {prepResult?.ok && (
              <div className="acsn-preview" role="status" aria-live="polite">
                <strong>Unsent draft ready (not submitted to any government portal):</strong>
                <pre className="acsn-pre">{prepResult.exportText}</pre>
              </div>
            )}

            <div className="acsn-consent">
              <label className="acsn-checkbox">
                <input
                  type="checkbox"
                  checked={storageConsent}
                  onChange={(e) => onConsentToggle(e.target.checked)}
                />
                <span>
                  Optional: allow saving this redacted note locally in my browser
                  (nothing is saved before you check this box).
                </span>
              </label>
              <div className="acsn-actions">
                <button
                  type="button"
                  className="acsn-btn acsn-btn--secondary"
                  onClick={onSaveDraft}
                  disabled={!storageConsent}
                >
                  Save locally
                </button>
                <button
                  type="button"
                  className="acsn-btn acsn-btn--ghost"
                  onClick={onClearSaved}
                >
                  Clear saved data
                </button>
              </div>
              {storageNotice && (
                <p className="acsn-inline-note" role="status" aria-live="polite">
                  {storageNotice}
                </p>
              )}
            </div>
          </div>

          <div className="acsn-card">
            <h3>Official grievance &amp; support channels</h3>
            <div className="acsn-source-list">
              {route.primarySources.map((source) => (
                <OfficialSourceLink key={source.id} source={source} compact />
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function SourcesPanel({
  sources,
  health,
  category,
  statusFilter,
  query,
  onCategoryChange,
  onStatusChange,
  onQueryChange,
  onResetFilters,
}) {
  return (
    <section aria-labelledby="acsn-sources-heading" className="acsn-stack">
      <div className="acsn-card">
        <h2 id="acsn-sources-heading">Authoritative government sources &amp; freshness</h2>
        <p className="acsn-lead">
          Every link is verified to use HTTPS on an official Indian government host
          (<code>.gov.in</code>, <code>.nic.in</code>, or exact verified MoWCD / state
          Anganwadi hosts). Records older than {GUIDE_META.freshnessWindowDays} days
          relative to <time dateTime={GUIDE_META.referenceDate}>{GUIDE_META.referenceDate}</time>{' '}
          are flagged <strong>[OUTDATED]</strong> automatically.
        </p>

        <dl className="acsn-stats" aria-label="Source verification summary">
          <div>
            <dt>Total</dt>
            <dd>{health.total}</dd>
          </div>
          <div>
            <dt>Verified</dt>
            <dd>{health.verified}</dd>
          </div>
          <div>
            <dt>Outdated</dt>
            <dd>{health.outdated}</dd>
          </div>
          <div>
            <dt>Conflict</dt>
            <dd>{health.conflicting}</dd>
          </div>
          <div>
            <dt>Incomplete</dt>
            <dd>{health.incomplete}</dd>
          </div>
          <div>
            <dt>Unavailable</dt>
            <dd>{health.unavailable}</dd>
          </div>
        </dl>

        <div className="acsn-filters" role="search" aria-label="Filter official sources">
          <div className="acsn-field">
            <label htmlFor="acsn-source-category">Category</label>
            <select
              id="acsn-source-category"
              value={category}
              onChange={(e) => onCategoryChange(e.target.value)}
            >
              {SOURCE_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div className="acsn-field">
            <label htmlFor="acsn-source-status">Verification status</label>
            <select
              id="acsn-source-status"
              value={statusFilter}
              onChange={(e) => onStatusChange(e.target.value)}
            >
              <option value="all">All statuses</option>
              {Object.values(STATUS_META).map((meta) => (
                <option key={meta.code} value={meta.code}>
                  {meta.tag} {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="acsn-field">
            <label htmlFor="acsn-source-query">Search sources</label>
            <input
              id="acsn-source-query"
              type="search"
              value={query}
              placeholder="e.g. Bhuvan, Delhi, CPGRAMS, 1515"
              onChange={(e) => onQueryChange(e.target.value)}
            />
          </div>
        </div>
      </div>

      {sources.length === 0 ? (
        <EmptyState
          title="No sources match your filters"
          message="Clear the search or choose 'All' for category and status."
          actionLabel="Reset source filters"
          onAction={onResetFilters}
        />
      ) : (
        <div className="acsn-source-list">
          {sources.map((source) => (
            <OfficialSourceLink key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  );
}
