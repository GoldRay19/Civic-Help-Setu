/**
 * @file HubPanels.jsx
 * @description Modular, accessible, low-bandwidth-friendly UI panels for
 * Issue #8033: Industrial Incident Public Advisory & Authority Contact Hub.
 */

import { useState } from 'react';
import {
  EMERGENCY_SHORTCODES,
  OFFICIAL_PUBLIC_INSTRUCTIONS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildAuthoritySummaryText,
  buildPublicSourceCsv,
  evaluateSourceRecord,
  getSourceById,
  getStateProfile,
  resolveDistrictContactState,
  validateCorrectionDraft,
} from './advisoryEngine.js';
import { getSafeEmergencyTelHref } from './privacy.js';
import { CORRECTION_CATEGORIES } from './schema.js';

function StatusBadge({ status, compact = false }) {
  if (compact && status === 'verified') return null;
  const label = String(status || 'unavailable').replace(/_/g, ' ');
  return <span className={`iiah-badge iiah-badge--${status}`}>{label}</span>;
}

function SourceLinkLine({ source, copy, onReportSource }) {
  if (!source) {
    return <p className="iiah-muted">{copy.authorities.linkWithheld}</p>;
  }
  return (
    <div className="iiah-source-meta">
      <p>
        <strong>{copy.advisories.jurisdictionLabel}:</strong> {source.jurisdiction}
      </p>
      <p>
        <strong>{copy.advisories.publishedLabel}:</strong>{' '}
        {source.publicationDate || copy.advisories.noDateStated} ·{' '}
        <strong>{copy.advisories.verifiedLabel}:</strong>{' '}
        {source.lastVerifiedDate || 'unknown'}
        {source.freshness && source.freshness.ageDays !== null
          ? ` (${source.freshness.ageDays}d ago)`
          : ''}
      </p>
      <p>
        <strong>{copy.advisories.sourceUrlLabel}:</strong>{' '}
        {source.urlValid && source.safeUrl ? (
          <a
            href={source.safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${source.title} (new tab)`}
          >
            {source.safeUrl}
          </a>
        ) : (
          <span>{copy.authorities.linkWithheld}</span>
        )}
      </p>
      {source.warnings && source.warnings.length > 0 && (
        <ul className="iiah-warnings-list">
          {source.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}
      {onReportSource && (
        <button
          type="button"
          className="iiah-link-btn"
          onClick={() => onReportSource(source.id)}
        >
          {copy.reportIncorrectInfo}
        </button>
      )}
    </div>
  );
}

export function ScopeAndSafetyBanner({ copy, isOffline, lowBandwidthMode }) {
  return (
    <div className="iiah-banners">
      <aside className="iiah-banner iiah-banner--emergency" aria-label={copy.emergencyTitle}>
        <strong>{copy.emergencyTitle}</strong>
        <p>{copy.emergencyBody}</p>
        <ul className="iiah-emergency-list">
          {EMERGENCY_SHORTCODES.map((entry) => {
            const href = getSafeEmergencyTelHref(entry.code);
            return (
              <li key={entry.code}>
                {href ? (
                  <a href={href} className="iiah-emergency-link">
                    <strong>{entry.code}</strong> — {copy[entry.labelKey]}
                  </a>
                ) : (
                  <span>
                    <strong>{entry.code}</strong> — {copy[entry.labelKey]}
                  </span>
                )}
                {!lowBandwidthMode && <span className="iiah-muted"> ({entry.scope})</span>}
              </li>
            );
          })}
        </ul>
      </aside>

      <aside className="iiah-banner iiah-banner--safety" aria-label={copy.safetyBoundaryTitle}>
        <strong>{copy.safetyBoundaryTitle}</strong>
        <p>{copy.safetyBoundaryBody}</p>
      </aside>

      <div className="iiah-banner iiah-banner--scope" role="note">
        <strong>{copy.scopeTitle}</strong>
        <p>{copy.scopeBody}</p>
      </div>

      <div className="iiah-banner iiah-banner--live" role="note">
        <strong>{copy.liveFeedNoticeTitle}</strong>
        <p>{copy.liveFeedNoticeBody}</p>
      </div>

      {isOffline && (
        <div className="iiah-banner iiah-banner--offline" role="status" aria-live="polite">
          <strong>Offline</strong>
          <p>{copy.offlineBanner}</p>
        </div>
      )}
    </div>
  );
}

export function AdvisoriesPanel({
  copy,
  viewModel,
  filters,
  plainLanguageSummary,
  lowBandwidthMode,
  onUpdateFilters,
  onTogglePlainSummary,
  onResetFilters,
  onReportSource,
}) {
  const { viewState, items, hasStale, hasUnavailable, referenceDate } = viewModel;
  const statuses = ['active', 'withdrawn', 'conflicting', 'stale', 'unavailable'];

  return (
    <section aria-labelledby="iiah-advisories-heading" className="iiah-stack">
      <div className="iiah-card">
        <h2 id="iiah-advisories-heading">{copy.advisories.heading}</h2>
        <p className="iiah-muted">
          Reference date: <strong>{referenceDate}</strong> · {copy.translationNotice}
        </p>

        <div className="iiah-filters">
          <div className="iiah-field">
            <label htmlFor="iiah-filter-state">{copy.advisories.stateFilterLabel}</label>
            <select
              id="iiah-filter-state"
              value={filters.stateCode}
              onChange={(e) => onUpdateFilters({ stateCode: e.target.value })}
            >
              <option value="ALL">{copy.advisories.allStates}</option>
              {STATE_PROFILES.filter((p) => p.code !== 'OTHER').map((profile) => (
                <option key={profile.code} value={profile.code}>
                  {profile.name}
                </option>
              ))}
            </select>
          </div>

          <div className="iiah-field">
            <label htmlFor="iiah-filter-status">{copy.advisories.statusFilterLabel}</label>
            <select
              id="iiah-filter-status"
              value={filters.statusFilter}
              onChange={(e) => onUpdateFilters({ statusFilter: e.target.value })}
            >
              <option value="ALL">{copy.advisories.allStatuses}</option>
              {statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="iiah-field">
            <label htmlFor="iiah-filter-search">{copy.advisories.searchLabel}</label>
            <input
              id="iiah-filter-search"
              type="search"
              value={filters.searchQuery}
              placeholder={copy.advisories.searchPlaceholder}
              onChange={(e) => onUpdateFilters({ searchQuery: e.target.value })}
            />
          </div>
        </div>

        <div className="iiah-toggles">
          <label className="iiah-check">
            <input
              type="checkbox"
              checked={filters.includeWithdrawn}
              onChange={(e) => onUpdateFilters({ includeWithdrawn: e.target.checked })}
            />
            <span>{copy.advisories.includeWithdrawnLabel}</span>
          </label>

          <label className="iiah-check">
            <input
              type="checkbox"
              checked={filters.includeDemoRecords}
              onChange={(e) => onUpdateFilters({ includeDemoRecords: e.target.checked })}
            />
            <span>{copy.advisories.includeDemoLabel}</span>
          </label>

          <label className="iiah-check">
            <input
              type="checkbox"
              checked={plainLanguageSummary}
              onChange={(e) => onTogglePlainSummary(e.target.checked)}
            />
            <span>{copy.advisories.plainSummaryLabel}</span>
          </label>
        </div>
      </div>

      {hasStale && (
        <div className="iiah-banner iiah-banner--stale" role="status" aria-live="polite">
          <strong>{copy.staleBannerTitle}</strong>
          <p>{copy.staleBannerBody}</p>
        </div>
      )}

      {(hasUnavailable || viewState === 'unavailable-source') && (
        <div className="iiah-banner iiah-banner--unavailable" role="status" aria-live="polite">
          <strong>{copy.unavailableSourceBannerTitle}</strong>
          <p>{copy.unavailableSourceBannerBody}</p>
        </div>
      )}

      {items.length === 0 ? (
        <div className="iiah-card iiah-empty" role="status" aria-live="polite">
          <h3>{copy.emptyTitle}</h3>
          <p>{copy.emptyBody}</p>
          <button type="button" className="iiah-btn iiah-btn--primary" onClick={onResetFilters}>
            {copy.emptyReset}
          </button>
        </div>
      ) : (
        <ul className="iiah-card-list" aria-label="Advisory notices">
          {items.map((item) => (
            <li
              key={item.id}
              className={`iiah-card iiah-advisory iiah-advisory--${item.displayStatus}`}
            >
              <div className="iiah-advisory-header">
                <StatusBadge status={item.displayStatus} compact={lowBandwidthMode} />
                {item.isIllustrative && (
                  <span className="iiah-badge iiah-badge--demo">{copy.advisories.demoBadge}</span>
                )}
              </div>

              <h3>{item.title}</h3>
              <p className="iiah-muted">
                <strong>{copy.advisories.jurisdictionLabel}:</strong> {item.jurisdiction}
              </p>
              <p className="iiah-muted">{item.affectedAreaSummary}</p>

              <p>{plainLanguageSummary ? item.plainLanguageSummary : item.technicalSummary}</p>

              {item.flags.isWithdrawn && (
                <div className="iiah-alert-inline iiah-alert-inline--withdrawn" role="alert">
                  <strong>{copy.advisories.withdrawnWarning}</strong>
                  {item.withdrawalReason && <p>{item.withdrawalReason}</p>}
                </div>
              )}

              {item.flags.hasConflict && (
                <div className="iiah-alert-inline iiah-alert-inline--conflict" role="alert">
                  <strong>{copy.advisories.conflictWarning}</strong>
                  <ul className="iiah-conflict-list">
                    {item.conflictingUpdates.map((update) => {
                      const updSource = evaluateSourceRecord(
                        getSourceById(update.sourceId),
                        referenceDate
                      );
                      return (
                        <li key={update.id}>
                          <strong>
                            {update.date} — {update.authority}:
                          </strong>{' '}
                          {update.statement}{' '}
                          {updSource.safeUrl && (
                            <a href={updSource.safeUrl} target="_blank" rel="noopener noreferrer">
                              ({updSource.title})
                            </a>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {item.resolutionGuidance && <p>{item.resolutionGuidance}</p>}
                </div>
              )}

              {item.flags.isStale && (
                <div className="iiah-alert-inline iiah-alert-inline--stale" role="status">
                  <strong>{copy.advisories.staleWarning}</strong>
                </div>
              )}

              {item.flags.isUnavailable && (
                <div className="iiah-alert-inline iiah-alert-inline--unavailable" role="status">
                  <strong>{copy.advisories.unavailableWarning}</strong>
                </div>
              )}

              <p className="iiah-dates">
                <strong>{copy.advisories.issuedLabel}:</strong> {item.issuedDate}
                {item.withdrawnDate ? (
                  <>
                    {' '}
                    · <strong>{copy.advisories.withdrawnOnLabel}:</strong> {item.withdrawnDate}
                  </>
                ) : null}{' '}
                · <strong>{copy.advisories.verifiedLabel}:</strong>{' '}
                {item.lastVerifiedDate || 'unavailable'}
              </p>

              <SourceLinkLine
                source={item.source}
                copy={copy}
                onReportSource={onReportSource}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function AuthoritiesPanel({
  copy,
  selectedState,
  referenceDate,
  lowBandwidthMode,
  onSelectState,
  onReportSource,
}) {
  const profile = getStateProfile(selectedState);
  const district = resolveDistrictContactState(selectedState, referenceDate);

  const pollutionSources = profile.pollutionSourceIds
    .map((id) => evaluateSourceRecord(getSourceById(id), referenceDate))
    .filter(Boolean);
  const sdmaSources = profile.sdmaSourceIds
    .map((id) => evaluateSourceRecord(getSourceById(id), referenceDate))
    .filter(Boolean);
  const safetySources = profile.safetySourceIds
    .map((id) => evaluateSourceRecord(getSourceById(id), referenceDate))
    .filter(Boolean);

  return (
    <section aria-labelledby="iiah-authorities-heading" className="iiah-stack">
      <div className="iiah-card">
        <h2 id="iiah-authorities-heading">{copy.authorities.heading}</h2>
        <div className="iiah-field">
          <label htmlFor="iiah-authority-state">{copy.authorities.selectStateLabel}</label>
          <select
            id="iiah-authority-state"
            value={selectedState}
            onChange={(e) => onSelectState(e.target.value)}
          >
            {STATE_PROFILES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        {profile.isNcr && <p className="iiah-note">{copy.authorities.ncrNote}</p>}
      </div>

      <article className="iiah-card iiah-card--unavailable" aria-labelledby="iiah-district-heading">
        <div className="iiah-advisory-header">
          <StatusBadge status={district.status} compact={lowBandwidthMode} />
        </div>
        <h3 id="iiah-district-heading">
          {copy.authorities.districtCardTitle} — {district.stateName}
        </h3>
        <div className="iiah-alert-inline iiah-alert-inline--unavailable" role="status">
          <strong>{copy.authorities.districtUnavailableTitle}</strong>
          <p>{copy.authorities.districtUnavailableBody}</p>
        </div>
        <p>{district.explanation}</p>
        <p className="iiah-muted">{copy.authorities.contactHoursNotListed}</p>
        <ul className="iiah-simple-list">
          {district.fallbackSources.map((source) => (
            <li key={source.id}>
              <strong>{source.title}</strong>
              <SourceLinkLine source={source} copy={copy} onReportSource={onReportSource} />
            </li>
          ))}
        </ul>
      </article>

      <article className="iiah-card" aria-labelledby="iiah-pollution-heading">
        <h3 id="iiah-pollution-heading">{copy.authorities.pollutionCardTitle}</h3>
        <ul className="iiah-simple-list">
          {pollutionSources.map((source) => (
            <li key={source.id}>
              <div className="iiah-row-head">
                <strong>{source.title}</strong>
                <StatusBadge status={source.effectiveStatus} compact={lowBandwidthMode} />
              </div>
              <p>{source.notes}</p>
              <SourceLinkLine source={source} copy={copy} onReportSource={onReportSource} />
            </li>
          ))}
        </ul>
      </article>

      <article className="iiah-card" aria-labelledby="iiah-sdma-heading">
        <h3 id="iiah-sdma-heading">{copy.authorities.sdmaCardTitle}</h3>
        {sdmaSources.length === 0 ? (
          <div className="iiah-alert-inline iiah-alert-inline--unavailable" role="status">
            <p>{copy.authorities.linkWithheld}</p>
          </div>
        ) : (
          <ul className="iiah-simple-list">
            {sdmaSources.map((source) => (
              <li key={source.id}>
                <div className="iiah-row-head">
                  <strong>{source.title}</strong>
                  <StatusBadge status={source.effectiveStatus} compact={lowBandwidthMode} />
                </div>
                <p>{source.notes}</p>
                <SourceLinkLine source={source} copy={copy} onReportSource={onReportSource} />
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="iiah-card" aria-labelledby="iiah-safety-dir-heading">
        <h3 id="iiah-safety-dir-heading">{copy.authorities.workplaceCardTitle}</h3>
        <ul className="iiah-simple-list">
          {safetySources.map((source) => (
            <li key={source.id}>
              <div className="iiah-row-head">
                <strong>{source.title}</strong>
                <StatusBadge status={source.effectiveStatus} compact={lowBandwidthMode} />
              </div>
              <p>{source.notes}</p>
              <SourceLinkLine source={source} copy={copy} onReportSource={onReportSource} />
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

export function PublicInstructionsPanel({
  copy,
  selectedState,
  referenceDate,
  onReportSource,
}) {
  const [downloadStatus, setDownloadStatus] = useState('');
  const ndmaSource = evaluateSourceRecord(
    getSourceById(OFFICIAL_PUBLIC_INSTRUCTIONS.sourceId),
    referenceDate
  );

  function handleDownloadSummary() {
    try {
      const content = buildAuthoritySummaryText({ stateCode: selectedState, referenceDate });
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `industrial-incident-authority-summary-${selectedState.toLowerCase()}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadStatus(copy.instructions.summaryDownloaded);
    } catch {
      setDownloadStatus(copy.instructions.summaryDownloadError);
    }
  }

  return (
    <section aria-labelledby="iiah-instructions-heading" className="iiah-stack">
      <div className="iiah-card">
        <h2 id="iiah-instructions-heading">{copy.instructions.heading}</h2>
        <p>{copy.instructions.intro}</p>
        <div className="iiah-actions">
          <button
            type="button"
            className="iiah-btn iiah-btn--primary"
            onClick={handleDownloadSummary}
          >
            {copy.instructions.downloadSummary}
          </button>
          <button
            type="button"
            className="iiah-btn iiah-btn--secondary"
            onClick={() => window.print()}
          >
            {copy.instructions.printPage}
          </button>
        </div>
        {downloadStatus && (
          <p role="status" aria-live="polite" className="iiah-note">
            {downloadStatus}
          </p>
        )}
      </div>

      <div className="iiah-grid-2">
        <article className="iiah-card">
          <h3>{copy.instructions.dosHeading}</h3>
          <ul className="iiah-guideline-list">
            {OFFICIAL_PUBLIC_INSTRUCTIONS.dos.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>

        <article className="iiah-card">
          <h3>{copy.instructions.dontsHeading}</h3>
          <ul className="iiah-guideline-list">
            {OFFICIAL_PUBLIC_INSTRUCTIONS.donts.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </div>

      <div className="iiah-card">
        <h3>Official Guidance Source</h3>
        <p>
          <strong>{ndmaSource.title}</strong>
        </p>
        <SourceLinkLine source={ndmaSource} copy={copy} onReportSource={onReportSource} />
      </div>
    </section>
  );
}

export function SourcesAndCorrectionPanel({
  copy,
  evaluatedSources,
  referenceDate,
  correctionSourceId,
  onChangeCorrectionSourceId,
  lowBandwidthMode,
}) {
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [observedDate, setObservedDate] = useState('');
  const [replacementUrl, setReplacementUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [csvStatus, setCsvStatus] = useState('');
  const [draftResult, setDraftResult] = useState(null);

  function handleExportCsv() {
    try {
      const csv = buildPublicSourceCsv(OFFICIAL_SOURCES, referenceDate);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'industrial-incident-official-sources.csv';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCsvStatus(copy.sources.csvPrepared);
    } catch {
      setCsvStatus(copy.sources.csvError);
    }
  }

  function handleSubmitDraft(event) {
    event.preventDefault();
    const result = validateCorrectionDraft({
      sourceId: correctionSourceId,
      category,
      observedDate,
      replacementUrl,
      notes,
    });
    setDraftResult(result);
  }

  return (
    <section aria-labelledby="iiah-sources-heading" className="iiah-stack">
      <div className="iiah-card">
        <div className="iiah-row-head">
          <h2 id="iiah-sources-heading">{copy.sources.heading}</h2>
          <button type="button" className="iiah-btn iiah-btn--secondary" onClick={handleExportCsv}>
            {copy.sources.exportCsv}
          </button>
        </div>
        {csvStatus && (
          <p role="status" aria-live="polite" className="iiah-note">
            {csvStatus}
          </p>
        )}

        <ul className="iiah-simple-list">
          {evaluatedSources.map((source) => (
            <li key={source.id}>
              <div className="iiah-row-head">
                <strong>{source.title}</strong>
                <StatusBadge status={source.effectiveStatus} compact={lowBandwidthMode} />
              </div>
              <p className="iiah-muted">
                {source.authority} · {source.version}
              </p>
              <SourceLinkLine source={source} copy={copy} />
            </li>
          ))}
        </ul>
      </div>

      <div className="iiah-card">
        <h3>{copy.sources.correctionHeading}</h3>
        <p className="iiah-muted">{copy.sources.correctionIntro}</p>

        <form onSubmit={handleSubmitDraft} noValidate className="iiah-form">
          <div className="iiah-field">
            <label htmlFor="iiah-corr-source">{copy.sources.sourceFieldLabel}</label>
            <select
              id="iiah-corr-source"
              value={correctionSourceId}
              onChange={(e) => onChangeCorrectionSourceId(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.title} ({source.id})
                </option>
              ))}
            </select>
            {draftResult?.errors?.sourceId && (
              <span className="iiah-error" role="alert">
                {draftResult.errors.sourceId}
              </span>
            )}
          </div>

          <div className="iiah-field">
            <label htmlFor="iiah-corr-category">{copy.sources.categoryFieldLabel}</label>
            <select
              id="iiah-corr-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {copy.sources[item.labelKey]}
                </option>
              ))}
            </select>
          </div>

          <div className="iiah-field">
            <label htmlFor="iiah-corr-date">{copy.sources.observedDateLabel}</label>
            <input
              id="iiah-corr-date"
              type="text"
              placeholder="YYYY-MM-DD"
              value={observedDate}
              aria-invalid={Boolean(draftResult?.errors?.observedDate)}
              aria-describedby={draftResult?.errors?.observedDate ? 'iiah-corr-date-err' : undefined}
              onChange={(e) => setObservedDate(e.target.value)}
            />
            {draftResult?.errors?.observedDate && (
              <span id="iiah-corr-date-err" className="iiah-error" role="alert">
                {draftResult.errors.observedDate}
              </span>
            )}
          </div>

          <div className="iiah-field">
            <label htmlFor="iiah-corr-url">{copy.sources.officialUrlLabel}</label>
            <input
              id="iiah-corr-url"
              type="url"
              placeholder="https://cpcb.gov.in/"
              value={replacementUrl}
              aria-invalid={Boolean(draftResult?.errors?.replacementUrl)}
              aria-describedby={
                draftResult?.errors?.replacementUrl ? 'iiah-corr-url-err' : undefined
              }
              onChange={(e) => setReplacementUrl(e.target.value)}
            />
            {draftResult?.errors?.replacementUrl && (
              <span id="iiah-corr-url-err" className="iiah-error" role="alert">
                {draftResult.errors.replacementUrl}
              </span>
            )}
          </div>

          <div className="iiah-field">
            <label htmlFor="iiah-corr-notes">{copy.sources.notesLabel}</label>
            <textarea
              id="iiah-corr-notes"
              rows={3}
              value={notes}
              aria-invalid={Boolean(draftResult?.errors?.notes)}
              aria-describedby={draftResult?.errors?.notes ? 'iiah-corr-notes-err' : undefined}
              onChange={(e) => setNotes(e.target.value)}
            />
            {draftResult?.errors?.notes && (
              <span id="iiah-corr-notes-err" className="iiah-error" role="alert">
                {draftResult.errors.notes}
              </span>
            )}
          </div>

          <button type="submit" className="iiah-btn iiah-btn--primary">
            {copy.sources.generateDraft}
          </button>
        </form>

        {draftResult?.valid && draftResult.draftRecord && (
          <div className="iiah-draft-output" role="status" aria-live="polite">
            <strong>{copy.sources.draftReady}</strong>
            {draftResult.findings.length > 0 && (
              <p className="iiah-note">
                {copy.sources.draftRemovedPii} {draftResult.findings.join(', ')}
              </p>
            )}
            <pre>{JSON.stringify(draftResult.draftRecord, null, 2)}</pre>
          </div>
        )}
      </div>
    </section>
  );
}

export function PrivacyAndStoragePanel({
  copy,
  consentToStoreLocally,
  storageAvailable,
  storageNotice,
  onToggleConsent,
  onClearAllData,
}) {
  return (
    <section aria-labelledby="iiah-privacy-heading" className="iiah-stack">
      <div className="iiah-card">
        <h2 id="iiah-privacy-heading">{copy.privacy.heading}</h2>
        <p>{copy.privacy.intro}</p>

        <label className="iiah-check">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            disabled={!storageAvailable}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>{copy.privacy.optInLabel}</span>
        </label>

        <p role="status" aria-live="polite" className="iiah-note">
          {consentToStoreLocally ? copy.privacy.localStatus : copy.privacy.memoryStatus}
        </p>

        {storageNotice && (
          <p role="status" aria-live="polite" className="iiah-muted">
            {storageNotice}
          </p>
        )}

        <div className="iiah-actions">
          <button type="button" className="iiah-btn iiah-btn--secondary" onClick={onClearAllData}>
            {copy.privacy.clearAll}
          </button>
        </div>

        <ul className="iiah-guideline-list">
          <li>Stored when opted in: display language, selected state/UT, filter toggles, and low-bandwidth mode.</li>
          <li>Never stored or transmitted: free-text notes, correction drafts, names, phones, emails, GPS coordinates, or medical details.</li>
          <li>Official links are validated against an allowlist of HTTPS government/regulator domains before rendering as anchors.</li>
        </ul>
      </div>
    </section>
  );
}
