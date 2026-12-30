/**
 * Reusable accessible panels for the Dam Release & Downstream Flood Warning Hub (#8096).
 * Integrates with Civic Help Setu's shared SourceCard component and safe URL helpers.
 */

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileWarning,
  Info,
  PhoneCall,
  Printer,
  ShieldAlert,
  Trash2,
  WifiOff,
} from 'lucide-react';
import SourceCard from '../../components/SourceCard.jsx';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { safePublicHelplineHref } from './privacy.js';
import { buildRevisionChain, evaluateNoticeLifecycle } from './noticeEngine.js';
import { EVACUATION_GUIDANCE } from './sources.js';

function getLocalizedText(value, language) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  return value[language] || value.en || '';
}

function getLifecycleBadgeLabel(lifecycle, copy) {
  if (lifecycle.isWithdrawn) return copy.withdrawnBadge;
  if (lifecycle.isSuperseded) return copy.supersededBadge;
  if (lifecycle.isExpired) return copy.expiredBadge;
  if (lifecycle.lifecycleState === 'revised') return copy.revisedBadge;
  return copy.activeBadge;
}

export function StatusBanners({
  copy,
  isPlainLanguage,
  isOnline,
  datasetMode,
  lowBandwidth,
  controlRoomFormats,
}) {
  return (
    <div className="drfw-banners">
      <section className="drfw-banner drfw-banner--authority" aria-label={copy.disclaimerTitle}>
        <div className="drfw-banner__head">
          {!lowBandwidth && <ShieldAlert size={18} aria-hidden="true" />}
          <strong>{copy.disclaimerTitle}</strong>
        </div>
        <p>{isPlainLanguage ? copy.plainDisclaimerBody : copy.disclaimerBody}</p>
      </section>

      <section className="drfw-banner drfw-banner--emergency" aria-label={copy.emergencyTitle}>
        <div className="drfw-banner__head">
          {!lowBandwidth && <PhoneCall size={18} aria-hidden="true" />}
          <strong>{copy.emergencyTitle}</strong>
        </div>
        <p>{copy.emergencyNote}</p>
        <div className="drfw-helpline-row">
          {controlRoomFormats.map((item) => {
            const telHref = safePublicHelplineHref(item.number);
            return (
              <span key={item.id} className="drfw-helpline-chip">
                {telHref ? (
                  <a href={telHref} className="drfw-helpline-link">
                    {item.number}
                  </a>
                ) : (
                  <strong>{item.number}</strong>
                )}{' '}
                <span>{item.jurisdiction}</span>
              </span>
            );
          })}
        </div>
      </section>

      {!isOnline && (
        <section className="drfw-banner drfw-banner--offline" role="status" aria-live="polite">
          <div className="drfw-banner__head">
            {!lowBandwidth && <WifiOff size={18} aria-hidden="true" />}
            <strong>{copy.offlineBannerTitle}</strong>
          </div>
          <p>{copy.offlineBannerBody}</p>
        </section>
      )}

      {datasetMode === 'illustrative' && (
        <section className="drfw-banner drfw-banner--demo" role="alert">
          <div className="drfw-banner__head">
            {!lowBandwidth && <FileWarning size={18} aria-hidden="true" />}
            <strong>{copy.demoBannerTitle}</strong>
          </div>
          <p>{copy.demoBannerBody}</p>
        </section>
      )}
    </div>
  );
}

export function NoticesPanel({
  copy,
  language,
  lowBandwidth,
  datasetMode,
  isLoading,
  loadError,
  onRetry,
  onLoadDemo,
  onReturnOfficial,
  onResetFilters,
  filters,
  onFilterChange,
  filteredNotices,
  allNotices,
  selectedNoticeId,
  onSelectNotice,
  conflicts,
  overlaps,
  metrics,
  referenceDate,
  staleThresholds,
}) {
  if (isLoading) {
    return (
      <div className="drfw-state-card" role="status" aria-live="polite">
        <h2>{copy.loadingTitle}</h2>
        <p>{copy.loadingBody}</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="drfw-state-card drfw-state-card--error" role="alert">
        <h2>{copy.errorTitle}</h2>
        <p>{copy.errorBody}</p>
        <p className="drfw-muted">{String(loadError)}</p>
        <button type="button" className="drfw-btn drfw-btn--primary" onClick={onRetry}>
          {copy.retryBtn}
        </button>
      </div>
    );
  }

  const selectedNotice =
    filteredNotices.find((n) => n.id === selectedNoticeId) || filteredNotices[0] || null;
  const selectedLifecycle = selectedNotice
    ? evaluateNoticeLifecycle(selectedNotice, referenceDate, staleThresholds)
    : null;
  const selectedChain = selectedNotice ? buildRevisionChain(selectedNotice, allNotices) : [];

  return (
    <div className="drfw-notices-layout">
      <div className="drfw-mode-bar">
        {datasetMode === 'official' ? (
          <button type="button" className="drfw-btn" onClick={onLoadDemo}>
            {copy.loadDemoBtn}
          </button>
        ) : (
          <button type="button" className="drfw-btn" onClick={onReturnOfficial}>
            {copy.returnOfficialBtn}
          </button>
        )}

        {allNotices.length > 0 && (
          <div className="drfw-inline-checks">
            <label className="drfw-check">
              <input
                type="checkbox"
                checked={filters.includeHistory}
                onChange={(e) => onFilterChange({ includeHistory: e.target.checked })}
              />
              <span>{copy.showHistoryLabel}</span>
            </label>
            <label className="drfw-check">
              <input
                type="checkbox"
                checked={filters.staleOnly}
                onChange={(e) => onFilterChange({ staleOnly: e.target.checked })}
              />
              <span>{copy.staleOnlyLabel}</span>
            </label>
          </div>
        )}
      </div>

      {allNotices.length > 0 && (
        <dl className="drfw-metrics" aria-label="Notice summary counts">
          <div><dt>{copy.metricsLabels.visible}</dt><dd>{metrics.visible}</dd></div>
          <div><dt>{copy.metricsLabels.stale}</dt><dd>{metrics.stale}</dd></div>
          <div><dt>{copy.metricsLabels.expired}</dt><dd>{metrics.expired}</dd></div>
          <div><dt>{copy.metricsLabels.conflicts}</dt><dd>{metrics.conflicts}</dd></div>
          <div><dt>{copy.metricsLabels.unavailable}</dt><dd>{metrics.unavailable}</dd></div>
          <div><dt>{copy.metricsLabels.excluded}</dt><dd>{metrics.excludedCount}</dd></div>
        </dl>
      )}

      {(metrics.excludedCount > 0 || metrics.redactedCount > 0) && (
        <p className="drfw-safeguard-note" role="status">
          {!lowBandwidth && <Info size={16} aria-hidden="true" />}{' '}
          {copy.redactionSummaryLabel}: {metrics.excludedCount} unapproved/invalid hidden,{' '}
          {metrics.redactedCount} record(s) redacted for safety.
        </p>
      )}

      {conflicts.length > 0 && (
        <section className="drfw-alert-box drfw-alert-box--conflict" role="alert">
          <div className="drfw-banner__head">
            {!lowBandwidth && <AlertTriangle size={18} aria-hidden="true" />}
            <strong>{copy.conflictTitle}</strong>
          </div>
          <p>{copy.conflictBody}</p>
          <ul>
            {conflicts.map((c) => (
              <li key={c.id}>{c.summary}</li>
            ))}
          </ul>
        </section>
      )}

      {overlaps.hasOverlap && allNotices.length > 0 && (
        <section className="drfw-alert-box drfw-alert-box--overlap" aria-label={copy.overlapTitle}>
          <div className="drfw-banner__head">
            {!lowBandwidth && <Info size={18} aria-hidden="true" />}
            <strong>{copy.overlapTitle}</strong>
          </div>
          <p>{copy.overlapBody}</p>
          {overlaps.duplicateDamNames.length > 0 && (
            <p className="drfw-small">
              Duplicate display name(s) disambiguated by Dam ID:{' '}
              {overlaps.duplicateDamNames.map((d) => `${d.damIds.join(' vs ')}`).join('; ')}
            </p>
          )}
          {overlaps.multiStateBasins.length > 0 && (
            <p className="drfw-small">
              Inter-state basin(s):{' '}
              {overlaps.multiStateBasins
                .map((b) => `${b.riverBasin} (${b.states.join(', ')})`)
                .join('; ')}
            </p>
          )}
        </section>
      )}

      {allNotices.length === 0 ? (
        <div className="drfw-state-card" role="status">
          <h2>{copy.emptyOfficialTitle}</h2>
          <p>{copy.emptyOfficialBody}</p>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="drfw-state-card" role="status">
          <h2>{copy.emptyFilteredTitle}</h2>
          <p>{copy.emptyFilteredBody}</p>
          <button type="button" className="drfw-btn" onClick={onResetFilters}>
            {copy.resetFiltersBtn}
          </button>
        </div>
      ) : (
        <div className="drfw-split">
          <div className="drfw-list" role="list" aria-label="Published notices">
            {filteredNotices.map((notice) => {
              const lc = evaluateNoticeLifecycle(notice, referenceDate, staleThresholds);
              const isSelected = selectedNotice?.id === notice.id;
              return (
                <div role="listitem" key={notice.id}>
                  <button
                    type="button"
                    className={`drfw-notice-item${isSelected ? ' drfw-notice-item--selected' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectNotice(notice.id)}
                  >
                    <div className="drfw-badge-row">
                      <span className={`drfw-badge drfw-badge--${lc.lifecycleState}`}>
                        {getLifecycleBadgeLabel(lc, copy)}
                      </span>
                      {lc.isStale && (
                        <span className="drfw-badge drfw-badge--stale">{copy.staleBadge}</span>
                      )}
                      {lc.isUnavailableSource && (
                        <span className="drfw-badge drfw-badge--unavailable">
                          {copy.unavailableBadge}
                        </span>
                      )}
                      {notice.isIllustrative && (
                        <span className="drfw-badge drfw-badge--demo">
                          {copy.illustrativeBadge}
                        </span>
                      )}
                    </div>
                    <strong className="drfw-notice-title">{notice.damName}</strong>
                    <span className="drfw-notice-meta">
                      {notice.damId} · {notice.riverBasin} · {notice.district} ({notice.stateCode})
                    </span>
                    <span className="drfw-notice-meta">
                      {copy.publishedLabel}: {notice.publishedAt} · {copy.lastVerifiedLabel}:{' '}
                      {notice.lastVerifiedDate || '—'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {selectedNotice && selectedLifecycle && (
            <article className="drfw-detail" aria-label={`Details for ${selectedNotice.id}`}>
              <div className="drfw-badge-row">
                <span className={`drfw-badge drfw-badge--${selectedLifecycle.lifecycleState}`}>
                  {getLifecycleBadgeLabel(selectedLifecycle, copy)}
                </span>
                <span className="drfw-badge">{selectedNotice.alertLevel}</span>
                <span className="drfw-badge">rev {selectedNotice.revision}</span>
                {selectedNotice.isIllustrative && (
                  <span className="drfw-badge drfw-badge--demo">{copy.illustrativeBadge}</span>
                )}
              </div>

              <h3>{selectedNotice.damName}</h3>
              <p className="drfw-detail-summary">
                {getLocalizedText(selectedNotice.plainSummary, language)}
              </p>

              <dl className="drfw-detail-grid">
                <div><dt>Notice ID</dt><dd>{selectedNotice.id}</dd></div>
                <div><dt>Dam ID</dt><dd>{selectedNotice.damId}</dd></div>
                <div><dt>Authority</dt><dd>{selectedNotice.authority}</dd></div>
                <div><dt>{copy.jurisdictionLabel}</dt><dd>{selectedNotice.jurisdiction}</dd></div>
                <div><dt>{copy.publishedLabel}</dt><dd>{selectedNotice.publishedAt}</dd></div>
                <div><dt>{copy.lastVerifiedLabel}</dt><dd>{selectedNotice.lastVerifiedDate || 'Not verified'}</dd></div>
                <div><dt>{copy.expiresLabel}</dt><dd>{selectedNotice.expiresAt || 'Not specified'}</dd></div>
                <div>
                  <dt>Affected districts</dt>
                  <dd>{(selectedNotice.affectedDistricts || [selectedNotice.district]).join(', ')}</dd>
                </div>
              </dl>

              <div className="drfw-uncertainty">
                <strong>{copy.uncertaintyLabel}:</strong> {selectedLifecycle.uncertaintyNote}
              </div>

              {selectedNotice.wasRedacted && (
                <p className="drfw-small drfw-muted">
                  Sensitive or personal text was automatically redacted ({selectedNotice.redactedRules.join(', ')}).
                </p>
              )}

              <div className="drfw-detail-source">
                {selectedLifecycle.isUnavailableSource ? (
                  <div className="drfw-unavailable-card" role="status">
                    <strong>{copy.unavailableBadge}</strong>
                    <p>{copy.unavailableSourceText}</p>
                  </div>
                ) : (
                  <SourceCard
                    source={{
                      name: `${selectedNotice.authority} — Official Source`,
                      url: selectedNotice.sourceUrl,
                      verified: true,
                      lastVerified: selectedNotice.lastVerifiedDate,
                    }}
                  />
                )}
              </div>

              <details className="drfw-revisions">
                <summary>{copy.revisionHistoryLabel} ({selectedChain.length})</summary>
                <ol>
                  {selectedChain.map((item) => (
                    <li key={item.id}>
                      <strong>{item.id}</strong> (rev {item.revision}, {item.status}) — {copy.publishedLabel}:{' '}
                      {item.publishedAt}
                      {item.withdrawalReason ? ` · ${item.withdrawalReason}` : ''}
                    </li>
                  ))}
                </ol>
                {selectedNotice.revisionHistory?.length > 0 && (
                  <ul>
                    {selectedNotice.revisionHistory.map((rev, idx) => (
                      <li key={`${selectedNotice.id}-rev-${idx}`}>
                        r{rev.revision} ({rev.date || 'date unknown'}): {rev.note}
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            </article>
          )}
        </div>
      )}
    </div>
  );
}

export function SourcesPanel({ copy, language, context }) {
  return (
    <div className="drfw-panel-stack">
      <div>
        <h2>{copy.sourcesTitle}</h2>
        <p className="drfw-muted">{copy.sourcesIntro}</p>
      </div>

      <section className="drfw-alert-box drfw-alert-box--overlap" aria-label={copy.districtGapTitle}>
        <strong>{copy.districtGapTitle}</strong>
        <p>{copy.districtGapBody}</p>
      </section>

      <h3>Standard National Control-Room Formats</h3>
      <div className="drfw-card-grid">
        {context.controlRoomFormats.map((item) => {
          const telHref = safePublicHelplineHref(item.number);
          const url = safeHttpUrl(item.sourceUrl);
          return (
            <div key={item.id} className="drfw-card">
              <div className="drfw-card__top">
                <strong className="drfw-helpline-number">{item.number}</strong>
                <span className="drfw-badge">Confirm locally</span>
              </div>
              <h4>{getLocalizedText(item.label, language)}</h4>
              <p className="drfw-small">{getLocalizedText(item.note, language)}</p>
              <p className="drfw-small drfw-muted">
                {copy.jurisdictionLabel}: {item.jurisdiction} · {copy.lastVerifiedLabel}:{' '}
                {item.lastVerifiedDate}
              </p>
              <div className="drfw-card-actions">
                {telHref && <a className="drfw-btn" href={telHref}>Call {item.number}</a>}
                {url && (
                  <a className="drfw-btn" href={url} target="_blank" rel="noopener noreferrer">
                    Reference portal
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <h3>
        {context.stateProfile
          ? `State / UT Portals — ${context.stateProfile.name}`
          : 'State / UT Official Portals'}
      </h3>
      <div className="drfw-card-grid">
        {context.stateSources.map((src) => (
          <div key={src.id} className="drfw-source-wrap">
            {src.sourceUrl && src.sourceStatus !== 'unavailable' ? (
              <SourceCard
                source={{
                  name: src.name,
                  url: src.sourceUrl,
                  verified: src.verified,
                  lastVerified: src.lastVerifiedDate,
                }}
              />
            ) : (
              <div className="drfw-unavailable-card" role="status">
                <strong>{src.name}</strong>
                <p>{src.scopeNote || copy.unavailableSourceText}</p>
              </div>
            )}
            <p className="drfw-small drfw-muted">
              {copy.jurisdictionLabel}: {src.jurisdiction} · {copy.lastVerifiedLabel}:{' '}
              {src.lastVerifiedDate} · Status: {src.sourceStatus}
              {src.freshness?.state === 'stale' ? ` (${copy.staleBadge})` : ''}
            </p>
          </div>
        ))}
      </div>

      <h3>National Authoritative Portals</h3>
      <div className="drfw-card-grid">
        {context.nationalSources.map((src) => (
          <div key={src.id} className="drfw-source-wrap">
            <SourceCard
              source={{
                name: src.name,
                url: src.sourceUrl,
                verified: src.verified,
                lastVerified: src.lastVerifiedDate,
              }}
            />
            <p className="drfw-small drfw-muted">
              {copy.jurisdictionLabel}: {src.jurisdiction} · {copy.lastVerifiedLabel}:{' '}
              {src.lastVerifiedDate}
            </p>
            {src.scopeNote && <p className="drfw-small">{src.scopeNote}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function EvacuationPanel({ copy, language, isPlainLanguage }) {
  return (
    <div className="drfw-panel-stack">
      <div>
        <h2>{copy.evacuationTitle}</h2>
        <p className="drfw-muted">{copy.evacuationIntro}</p>
      </div>
      <div className="drfw-card-grid">
        {EVACUATION_GUIDANCE.map((item) => {
          const url = safeHttpUrl(item.sourceUrl);
          return (
            <article key={item.id} className="drfw-card">
              <h3>{getLocalizedText(item.title, language)}</h3>
              <p>
                {isPlainLanguage
                  ? getLocalizedText(item.plainBody, language)
                  : getLocalizedText(item.body, language)}
              </p>
              <p className="drfw-small drfw-muted">
                Source:{' '}
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {item.sourceName}
                  </a>
                ) : (
                  item.sourceName
                )}{' '}
                · {copy.lastVerifiedLabel}: {item.lastVerifiedDate}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function OfflineExportPanel({
  copy,
  lowBandwidth,
  offlineSnapshot,
  storageNotice,
  onSaveSnapshot,
  onClearSnapshot,
  onPrint,
  onDownloadText,
}) {
  return (
    <div className="drfw-panel-stack">
      <div>
        <h2>{copy.offlineTitle}</h2>
        <p className="drfw-muted">{copy.offlineStorageNote}</p>
      </div>

      {storageNotice && (
        <div className="drfw-safeguard-note" role="status" aria-live="polite">
          {!lowBandwidth && <CheckCircle2 size={16} aria-hidden="true" />} {storageNotice}
        </div>
      )}

      <div className="drfw-card">
        {offlineSnapshot?.savedAt ? (
          <p>
            <strong>{copy.offlineSavedLabel}:</strong> {offlineSnapshot.savedAt} · Scope:{' '}
            {offlineSnapshot.selectedState} / {offlineSnapshot.selectedDistrict} · Cached notices:{' '}
            {offlineSnapshot.cachedNotices.length} ({offlineSnapshot.datasetMode})
          </p>
        ) : (
          <p>{copy.offlineNoneLabel}</p>
        )}
        <div className="drfw-card-actions">
          <button type="button" className="drfw-btn drfw-btn--primary" onClick={onSaveSnapshot}>
            {copy.offlineSaveBtn}
          </button>
          <button type="button" className="drfw-btn" onClick={onClearSnapshot}>
            {!lowBandwidth && <Trash2 size={16} aria-hidden="true" />} {copy.offlineClearBtn}
          </button>
          <button type="button" className="drfw-btn" onClick={onPrint}>
            {!lowBandwidth && <Printer size={16} aria-hidden="true" />} {copy.offlinePrintBtn}
          </button>
          <button type="button" className="drfw-btn" onClick={onDownloadText}>
            {!lowBandwidth && <Download size={16} aria-hidden="true" />} {copy.offlineDownloadBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ReportDraftPanel({
  copy,
  sourceOptions,
  formState,
  formErrors,
  draft,
  copyStatus,
  onFieldChange,
  onSubmit,
  onCopyDraft,
}) {
  return (
    <div className="drfw-panel-stack">
      <div>
        <h2>{copy.reportTitle}</h2>
        <p className="drfw-muted">{copy.reportIntro}</p>
        <p className="drfw-small">{copy.reportNoPersonalData}</p>
      </div>

      <form className="drfw-form" onSubmit={onSubmit} noValidate>
        <div className="drfw-field">
          <label htmlFor="drfw-draft-source">Source / notice ID</label>
          <select
            id="drfw-draft-source"
            value={formState.sourceId}
            onChange={(e) => onFieldChange('sourceId', e.target.value)}
          >
            {sourceOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
          {formErrors.sourceId && <span className="drfw-error-text">{formErrors.sourceId}</span>}
        </div>

        <div className="drfw-field">
          <label htmlFor="drfw-draft-reason">Issue type</label>
          <select
            id="drfw-draft-reason"
            value={formState.reason}
            onChange={(e) => onFieldChange('reason', e.target.value)}
          >
            <option value="stale_notice">Stale or expired notice</option>
            <option value="wrong_url">Broken or outdated official URL</option>
            <option value="missing_revision">Missing revision or withdrawal</option>
            <option value="jurisdiction_mismatch">Jurisdiction or district mismatch</option>
            <option value="other">Other source correction</option>
          </select>
          {formErrors.reason && <span className="drfw-error-text">{formErrors.reason}</span>}
        </div>

        <div className="drfw-field">
          <label htmlFor="drfw-draft-date">Observed date (optional, YYYY-MM-DD)</label>
          <input
            id="drfw-draft-date"
            type="text"
            placeholder="2026-12-30"
            value={formState.observedDate}
            onChange={(e) => onFieldChange('observedDate', e.target.value)}
          />
          {formErrors.observedDate && (
            <span className="drfw-error-text">{formErrors.observedDate}</span>
          )}
        </div>

        <div className="drfw-field">
          <label htmlFor="drfw-draft-url">Official HTTPS URL (optional)</label>
          <input
            id="drfw-draft-url"
            type="url"
            placeholder="https://sachet.ndma.gov.in/"
            value={formState.proposedUrl}
            onChange={(e) => onFieldChange('proposedUrl', e.target.value)}
          />
        </div>

        <div className="drfw-field drfw-field--wide">
          <label htmlFor="drfw-draft-summary">What changed? (auto-redacted locally)</label>
          <textarea
            id="drfw-draft-summary"
            rows={4}
            value={formState.summary}
            onChange={(e) => onFieldChange('summary', e.target.value)}
            placeholder="Describe the outdated link, notice revision, or jurisdiction discrepancy without personal data."
          />
          {formErrors.summary && <span className="drfw-error-text">{formErrors.summary}</span>}
        </div>

        <div className="drfw-field--wide">
          <button type="submit" className="drfw-btn drfw-btn--primary">
            {copy.reportGenerateBtn}
          </button>
        </div>
      </form>

      {draft && (
        <div className="drfw-card" role="status" aria-live="polite">
          <div className="drfw-card__top">
            <strong>Local Redacted Draft (isPublicView: false)</strong>
            <button type="button" className="drfw-btn" onClick={onCopyDraft}>
              {copy.reportCopyBtn}
            </button>
          </div>
          {draft.wasRedacted && (
            <p className="drfw-small">
              Personal or infrastructure-sensitive text was redacted ({draft.redactedRules.join(', ')}).
            </p>
          )}
          {draft.urlRejectedReason && (
            <p className="drfw-error-text">
              Proposed URL was rejected ({draft.urlRejectedReason}); only allowlisted HTTPS government domains are accepted.
            </p>
          )}
          {copyStatus && <p className="drfw-small">{copyStatus}</p>}
          <pre className="drfw-pre">{JSON.stringify(draft, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
