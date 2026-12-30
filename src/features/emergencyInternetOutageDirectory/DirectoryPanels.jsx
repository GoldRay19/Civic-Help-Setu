/**
 * @file DirectoryPanels.jsx
 * @description Accessible, low-bandwidth, text-first UI panels for Issue #8132.
 * Reuses Civic Help Setu EmptyState, safeHttpUrl/safeTelHref, and printHtml helpers.
 * Status indicators always combine symbol + text label (never color alone).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  fillTextPrintWindow,
  PETITION_PRINT_BODY_STYLE,
} from '../../utils/printHtml.js';
import {
  CORRECTION_ISSUE_TYPES,
  OUTAGE_TYPE_LABELS,
  FRESHNESS_THRESHOLDS_DAYS,
} from './schema.js';
import {
  NO_ASSUMPTION_WARNING,
  NON_AUTHORITY_DISCLAIMER,
  PRIVACY_WARNING,
} from './catalog.js';
import {
  buildOfflineContactCard,
  exportPublicSourcesCsv,
  validateCorrectionDraft,
} from './engine.js';
import {
  safeHttpUrl,
  safeOfficialHttpsUrl,
  safeTelHref,
} from './privacy.js';

function StatusBadge({ tone = 'muted', symbol = '•', label }) {
  return (
    <span className={`eio-badge eio-badge--${tone}`}>
      <span aria-hidden="true">{symbol}</span>
      <span>{label}</span>
    </span>
  );
}

function noticeToneAndSymbol(state) {
  switch (state) {
    case 'current':
      return { tone: 'ok', symbol: '✓', cardClass: 'eio-card--current' };
    case 'aging':
      return { tone: 'warn', symbol: '!', cardClass: 'eio-card--stale' };
    case 'stale':
      return { tone: 'warn', symbol: '⏱', cardClass: 'eio-card--stale' };
    case 'missing_timestamp':
      return { tone: 'danger', symbol: '?', cardClass: 'eio-card--unavailable' };
    case 'superseded':
      return { tone: 'muted', symbol: '→', cardClass: 'eio-card--unavailable' };
    case 'unavailable':
    default:
      return { tone: 'muted', symbol: '×', cardClass: 'eio-card--unavailable' };
  }
}

function channelToneAndSymbol(state) {
  switch (state) {
    case 'confirmed_current':
    case 'confirmed_active_recent':
      return { tone: 'ok', symbol: '✓', cardClass: 'eio-card--current' };
    case 'aging_reconfirm':
    case 'stale_confirmation':
      return { tone: 'warn', symbol: '⏱', cardClass: 'eio-card--stale' };
    case 'rejected_unverified_publisher':
      return { tone: 'danger', symbol: '⊘', cardClass: 'eio-card--conflict' };
    case 'unavailable':
      return { tone: 'muted', symbol: '×', cardClass: 'eio-card--unavailable' };
    default:
      return { tone: 'warn', symbol: '?', cardClass: 'eio-card--unavailable' };
  }
}

function formatDateOrUnknown(value) {
  return value ? String(value) : 'Not published / unconfirmed';
}

function triggerTextDownload(filename, text, mimeType) {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined' ||
    !URL.createObjectURL
  ) {
    return false;
  }
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export function ScopeAndSafetyBanner({ isOffline, referenceDate, includeExamples }) {
  return (
    <div aria-label="Scope and safety notices">
      {isOffline && (
        <div className="eio-banner eio-banner--offline" role="alert">
          <strong>Offline connection detected:</strong>
          <p>
            You appear to be offline. Previously loaded text guidance and the Offline Contact Card
            remain readable here, but live portal links cannot be checked until signal returns.
          </p>
        </div>
      )}
      <div className="eio-banner" role="note">
        <strong>Independent directory — not a government service:</strong>
        <p>{NON_AUTHORITY_DISCLAIMER}</p>
        <p>
          <strong>Do not assume connectivity:</strong> {NO_ASSUMPTION_WARNING}
        </p>
        <p className="eio-muted">
          Reference date: {referenceDate} · Mode:{' '}
          {includeExamples
            ? 'Official references + ILLUSTRATIVE sample scenarios (NOT live outages)'
            : 'Official references only (no live district outage feed connected)'}
        </p>
      </div>
    </div>
  );
}

export function OutageNoticesPanel({
  resolved,
  stateProfile,
  includeExamples,
  sourceUnavailable,
  onEnableExamples,
  onClearFilters,
}) {
  const { notices, conflicts } = resolved;

  return (
    <section aria-labelledby="eio-outages-heading">
      <h2 id="eio-outages-heading" className="eio-section-title">
        Reported Internet &amp; Telecom Outage Notices
      </h2>
      <p className="eio-muted">
        District-level notices show issuing authority, timestamps, freshness status, and official
        source links. Notices older than {FRESHNESS_THRESHOLDS_DAYS.outage_notice.staleAfterDays}{' '}
        days without re-verification are flagged as stale.
      </p>

      {sourceUnavailable && (
        <div className="eio-banner eio-banner--offline" role="alert">
          <strong>Upstream outage feed unavailable:</strong>
          <p>
            Live district internet outage and suspension notices could not be loaded. Do not assume
            service is normal or restored. Check your State SDMA, District Collectorate / DEOC
            (1077), or eGazette / DoT directly.
          </p>
          {stateProfile && safeOfficialHttpsUrl(stateProfile.sourceUrl) && (
            <p>
              Official State/UT authority:{' '}
              <a
                href={safeHttpUrl(stateProfile.sourceUrl)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {stateProfile.sdmaName}
              </a>
            </p>
          )}
        </div>
      )}

      {conflicts.length > 0 && (
        <div className="eio-banner eio-banner--conflict" role="alert">
          <strong>
            Conflicting operator / authority updates detected ({conflicts.length}{' '}
            {conflicts.length === 1 ? 'district' : 'districts'})
          </strong>
          {conflicts.map((conflict) => (
            <div key={conflict.groupKey}>
              <p>
                <strong>{conflict.jurisdiction}:</strong> {conflict.reason}
              </p>
              <div className="eio-conflict-compare">
                <div className="eio-conflict-box">
                  <strong>Reports restored ({conflict.restoredNotices.length}):</strong>
                  <ul>
                    {conflict.restoredNotices.map((n) => (
                      <li key={n.id}>
                        {n.operatorName || n.authority} — {n.headline} (verified{' '}
                        {formatDateOrUnknown(n.lastVerifiedAt)})
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="eio-conflict-box">
                  <strong>Reports disrupted ({conflict.disruptedNotices.length}):</strong>
                  <ul>
                    {conflict.disruptedNotices.map((n) => (
                      <li key={n.id}>
                        {n.operatorName || n.authority} — {n.headline} (verified{' '}
                        {formatDateOrUnknown(n.lastVerifiedAt)})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {notices.length === 0 ? (
        <EmptyState
          title={
            includeExamples
              ? 'No outage notices match your current filters'
              : 'No live district outage notices connected'
          }
          message={
            includeExamples
              ? 'Clear or broaden your State, District, freshness, or search filter to inspect matching notices.'
              : 'Civic Help Setu does not have a live government feed for district internet shutdowns or commercial telecom outages. Use the official links under Alternative Channels and Sources & Privacy, or load clearly marked illustrative sample scenarios to inspect how stale notices, conflicting operator updates, and unavailable sources are handled.'
          }
          actionLabel={
            includeExamples
              ? 'Clear filters'
              : 'Show illustrative sample scenarios (not live outages)'
          }
          onAction={includeExamples ? onClearFilters : onEnableExamples}
          provenanceNote="Never interpret an empty list as confirmation that internet or telecom service is functioning."
        />
      ) : (
        <ul className="eio-list">
          {notices.map((notice) => {
            const meta = noticeToneAndSymbol(notice.freshness.state);
            const verifiedHref = notice.verifiedUrl ? safeHttpUrl(notice.verifiedUrl) : '';
            const cardClasses = [
              'eio-card',
              meta.cardClass,
              notice.hasConflict ? 'eio-card--conflict' : '',
              notice.isSyntheticExample ? 'eio-card--synthetic' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <li key={notice.id} className={cardClasses}>
                <div className="eio-badges">
                  <StatusBadge
                    tone={meta.tone}
                    symbol={meta.symbol}
                    label={notice.freshness.label}
                  />
                  {notice.hasConflict && (
                    <StatusBadge
                      tone="danger"
                      symbol="!"
                      label="Conflicting update — verify locally"
                    />
                  )}
                  {notice.isSyntheticExample && (
                    <StatusBadge
                      tone="sample"
                      symbol="△"
                      label="Illustrative sample — NOT a live outage"
                    />
                  )}
                </div>

                <h3>{notice.headline}</h3>
                <p>{notice.summary}</p>

                <dl className="eio-dl">
                  <div>
                    <dt>Jurisdiction</dt>
                    <dd>{notice.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt>Issuing authority / operator</dt>
                    <dd>
                      {notice.authority}
                      {notice.operatorName ? ` (${notice.operatorName})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Outage type</dt>
                    <dd>{OUTAGE_TYPE_LABELS[notice.outageType] || OUTAGE_TYPE_LABELS.unknown}</dd>
                  </div>
                  <div>
                    <dt>Published at</dt>
                    <dd>{formatDateOrUnknown(notice.publishedAt)}</dd>
                  </div>
                  <div>
                    <dt>Effective from</dt>
                    <dd>{formatDateOrUnknown(notice.effectiveFrom)}</dd>
                  </div>
                  <div>
                    <dt>Last verified at</dt>
                    <dd>{formatDateOrUnknown(notice.lastVerifiedAt)}</dd>
                  </div>
                  <div>
                    <dt>Restoration estimate</dt>
                    <dd>{notice.estimatedRestorationText || 'Not confirmed'}</dd>
                  </div>
                  <div>
                    <dt>Official source link</dt>
                    <dd>
                      {verifiedHref ? (
                        <a href={verifiedHref} target="_blank" rel="noopener noreferrer">
                          {notice.sourceLabel || verifiedHref}
                        </a>
                      ) : (
                        <span>Unavailable — upstream source link missing or unverified</span>
                      )}
                    </dd>
                  </div>
                </dl>

                {notice.supersededById && (
                  <p className="eio-muted">
                    Superseded by notice ID: <code>{notice.supersededById}</code>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AlternativeChannelsPanel({ alternativeChannels, onClearFilters }) {
  return (
    <section aria-labelledby="eio-alternatives-heading">
      <h2 id="eio-alternatives-heading" className="eio-section-title">
        Alternative Government Communication Channels
      </h2>
      <p className="eio-muted">
        Fallback communication routes during internet or mobile outages. A channel is never shown as
        confirmed working unless an official source confirmed it within the last{' '}
        {FRESHNESS_THRESHOLDS_DAYS.alternative_channel.staleAfterDays} days.
      </p>

      {alternativeChannels.length === 0 ? (
        <EmptyState
          title="No alternative channels match this filter"
          message="Broaden your district, state, or search filter to view national emergency numbers and public broadcast fallbacks."
          actionLabel="Clear filters"
          onAction={onClearFilters}
        />
      ) : (
        <ul className="eio-list">
          {alternativeChannels.map((channel) => {
            const meta = channelToneAndSymbol(channel.statusInfo.state);
            const verifiedHref = channel.verifiedUrl ? safeHttpUrl(channel.verifiedUrl) : '';
            const telHref = channel.telAllowed ? safeTelHref(channel.contactValue) : '';
            const cardClasses = [
              'eio-card',
              meta.cardClass,
              channel.isSyntheticExample ? 'eio-card--synthetic' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <li key={channel.id} className={cardClasses}>
                <div className="eio-badges">
                  <StatusBadge tone={meta.tone} symbol={meta.symbol} label={channel.statusInfo.label} />
                  <StatusBadge
                    tone={channel.worksWithoutInternet ? 'ok' : 'muted'}
                    symbol={channel.worksWithoutInternet ? '✓' : 'i'}
                    label={
                      channel.worksWithoutInternet
                        ? 'Does not require mobile data'
                        : 'Needs active internet/portal'
                    }
                  />
                  {channel.isSyntheticExample && (
                    <StatusBadge
                      tone="sample"
                      symbol="△"
                      label="Illustrative sample — NOT live"
                    />
                  )}
                </div>

                <h3>{channel.name}</h3>
                <dl className="eio-dl">
                  <div>
                    <dt>Channel type</dt>
                    <dd>{channel.channelType}</dd>
                  </div>
                  <div>
                    <dt>How to reach</dt>
                    <dd>
                      {telHref ? (
                        <a href={telHref}>{channel.contactValue}</a>
                      ) : (
                        channel.contactValue
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Jurisdiction</dt>
                    <dd>{channel.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt>Authority</dt>
                    <dd>{channel.authority}</dd>
                  </div>
                  <div>
                    <dt>Last confirmed working</dt>
                    <dd>{formatDateOrUnknown(channel.lastConfirmedAt)}</dd>
                  </div>
                  <div>
                    <dt>Official source</dt>
                    <dd>
                      {verifiedHref ? (
                        <a href={verifiedHref} target="_blank" rel="noopener noreferrer">
                          {verifiedHref}
                        </a>
                      ) : (
                        <span>No district-level live URL available</span>
                      )}
                    </dd>
                  </div>
                </dl>
                <p>{channel.limitationNote}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function PublicWifiPointsPanel({ wifiPoints, onClearFilters }) {
  return (
    <section aria-labelledby="eio-wifi-heading">
      <h2 id="eio-wifi-heading" className="eio-section-title">
        Authority-Published Public Wi-Fi &amp; Information Points
      </h2>
      <div className="eio-banner eio-banner--info" role="note">
        <strong>Strict verification policy:</strong>
        <p>
          Public Wi-Fi or emergency information kiosks are listed as eligible only where an official
          government authority publishes them. Crowd-sourced or unverified social-media hotspots are
          excluded, and no hotspot is implied to be working without a dated confirmation within{' '}
          {FRESHNESS_THRESHOLDS_DAYS.public_wifi_point.staleAfterDays} days.
        </p>
      </div>

      {wifiPoints.length === 0 ? (
        <EmptyState
          title="No public Wi-Fi points match this filter"
          message="No verified emergency public Wi-Fi point is confirmed for the current filter. Do not travel assuming a public hotspot is active."
          actionLabel="Clear filters"
          onAction={onClearFilters}
        />
      ) : (
        <ul className="eio-list">
          {wifiPoints.map((point) => {
            const meta = channelToneAndSymbol(point.statusInfo.state);
            const verifiedHref = point.verifiedUrl ? safeHttpUrl(point.verifiedUrl) : '';
            const cardClasses = [
              'eio-card',
              meta.cardClass,
              point.isSyntheticExample ? 'eio-card--synthetic' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <li key={point.id} className={cardClasses}>
                <div className="eio-badges">
                  <StatusBadge tone={meta.tone} symbol={meta.symbol} label={point.statusInfo.label} />
                  <StatusBadge
                    tone={point.publishedByAuthority ? 'ok' : 'danger'}
                    symbol={point.publishedByAuthority ? '✓' : '×'}
                    label={
                      point.publishedByAuthority
                        ? 'Authority-published record'
                        : 'Unofficial publisher — excluded'
                    }
                  />
                  {point.isSyntheticExample && (
                    <StatusBadge
                      tone="sample"
                      symbol="△"
                      label="Illustrative sample — NOT a real hotspot"
                    />
                  )}
                </div>

                <h3>{point.name}</h3>
                <dl className="eio-dl">
                  <div>
                    <dt>Location</dt>
                    <dd>{point.locationLabel}</dd>
                  </div>
                  <div>
                    <dt>Jurisdiction</dt>
                    <dd>{point.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt>Publisher / authority</dt>
                    <dd>{point.authority}</dd>
                  </div>
                  <div>
                    <dt>Last confirmed active</dt>
                    <dd>{formatDateOrUnknown(point.lastConfirmedAt)}</dd>
                  </div>
                  <div>
                    <dt>Official source</dt>
                    <dd>
                      {verifiedHref ? (
                        <a href={verifiedHref} target="_blank" rel="noopener noreferrer">
                          {verifiedHref}
                        </a>
                      ) : (
                        <span>No verified official URL</span>
                      )}
                    </dd>
                  </div>
                </dl>
                <p>{point.limitationNote}</p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function OfflineContactCardPanel({
  stateProfile,
  districtLabel,
  alternativeChannels,
  wifiPoints,
  referenceDate,
  includeExamples,
}) {
  const [actionMessage, setActionMessage] = useState('');

  const cardText = buildOfflineContactCard({
    stateProfile,
    districtLabel,
    alternativeChannels,
    wifiPoints,
    referenceDate,
    includeExamples,
  });

  async function handleCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setActionMessage('Clipboard unavailable in this browser. Use Download (.txt) instead.');
      return;
    }
    try {
      await navigator.clipboard.writeText(cardText);
      setActionMessage('Offline contact card copied as plain text.');
    } catch {
      setActionMessage('Could not copy automatically. Use Download (.txt) instead.');
    }
  }

  function handleDownload() {
    const slug = (stateProfile?.code || 'india').toLowerCase();
    const ok = triggerTextDownload(
      `offline-emergency-comms-card-${slug}.txt`,
      cardText,
      'text/plain;charset=utf-8'
    );
    setActionMessage(
      ok
        ? 'Downloaded plain-text offline contact card (.txt).'
        : 'Download unavailable here. Select and copy the text card below.'
    );
  }

  function handlePrint() {
    if (typeof window === 'undefined' || typeof window.open !== 'function') {
      setActionMessage('Printing is unavailable in this environment. Use Download (.txt) instead.');
      return;
    }
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWin || !printWin.document) {
      setActionMessage('Print popup was blocked. Use your browser print menu or Download (.txt).');
      return;
    }
    fillTextPrintWindow(
      printWin,
      'Offline Emergency Communication Card',
      cardText,
      PETITION_PRINT_BODY_STYLE
    );
    if (typeof printWin.focus === 'function') printWin.focus();
    if (typeof printWin.print === 'function') printWin.print();
    setActionMessage('Opened plain-text print preview.');
  }

  return (
    <section aria-labelledby="eio-offline-card-heading">
      <h2 id="eio-offline-card-heading" className="eio-section-title">
        Printable &amp; Downloadable Offline Contact Card
      </h2>
      <p className="eio-muted">
        Save or print this text-first card before an outage. It contains official emergency
        numbers, verified authority portals, and zero personal data or credentials.
      </p>

      <div className="eio-actions eio-no-print">
        <button type="button" className="eio-btn" onClick={handleDownload}>
          Download offline card (.txt)
        </button>
        <button type="button" className="eio-btn eio-btn--secondary" onClick={handlePrint}>
          Print plain-text card
        </button>
        <button type="button" className="eio-btn eio-btn--secondary" onClick={handleCopy}>
          Copy text card
        </button>
      </div>

      {actionMessage && (
        <p className="eio-muted eio-no-print" role="status" aria-live="polite">
          {actionMessage}
        </p>
      )}

      <pre className="eio-card-text" tabIndex={0} aria-label="Plain-text offline contact card">
        {cardText}
      </pre>
    </section>
  );
}

export function SourcesAndPrivacyPanel({
  officialSources,
  stateProfiles,
  consentToStoreLocally,
  storageAvailable,
  storageNotice,
  onToggleConsent,
  onClearAllData,
}) {
  const [exportMessage, setExportMessage] = useState('');
  const [sourceId, setSourceId] = useState(officialSources[0]?.id || 'src-dot-home');
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [observedDate, setObservedDate] = useState('');
  const [proposedOfficialUrl, setProposedOfficialUrl] = useState('');
  const [description, setDescription] = useState('');
  const [draftResult, setDraftResult] = useState(null);

  function handleExportCsv() {
    const csv = exportPublicSourcesCsv(officialSources);
    const ok = triggerTextDownload(
      'emergency-internet-outage-sources.csv',
      csv,
      'text/csv;charset=utf-8'
    );
    setExportMessage(
      ok
        ? 'Exported public official source catalog (CSV, formula-injection neutralized).'
        : 'CSV export unavailable in this environment.'
    );
  }

  function handleDraftSubmit(event) {
    event.preventDefault();
    const res = validateCorrectionDraft({
      sourceId,
      issueType,
      observedDate,
      proposedOfficialUrl,
      description,
    });
    setDraftResult(res);
  }

  return (
    <section aria-labelledby="eio-sources-heading">
      <h2 id="eio-sources-heading" className="eio-section-title">
        Official Sources, Freshness &amp; Privacy Controls
      </h2>
      <p className="eio-muted">{PRIVACY_WARNING}</p>

      <div className="eio-actions">
        <button type="button" className="eio-btn eio-btn--secondary" onClick={handleExportCsv}>
          Export official source list (CSV)
        </button>
      </div>
      {exportMessage && (
        <p className="eio-muted" role="status" aria-live="polite">
          {exportMessage}
        </p>
      )}

      <div className="eio-source-table-wrap">
        <table className="eio-source-table">
          <caption className="eio-muted">
            Authoritative references with jurisdiction, publication date, last-verified date, and
            freshness status
          </caption>
          <thead>
            <tr>
              <th scope="col">Source &amp; authority</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Published / version</th>
              <th scope="col">Last verified</th>
              <th scope="col">Status &amp; notes</th>
            </tr>
          </thead>
          <tbody>
            {officialSources.map((src) => {
              const verifiedHref = src.verifiedUrl ? safeHttpUrl(src.verifiedUrl) : '';
              return (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <br />
                    <span className="eio-muted">{src.authority}</span>
                    <br />
                    {verifiedHref ? (
                      <a href={verifiedHref} target="_blank" rel="noopener noreferrer">
                        {verifiedHref}
                      </a>
                    ) : (
                      <span className="eio-muted">Source URL unavailable</span>
                    )}
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>
                    {formatDateOrUnknown(src.publishedAt)}
                    {src.ruleOrNoticeVersion ? (
                      <>
                        <br />
                        <span className="eio-muted">{src.ruleOrNoticeVersion}</span>
                      </>
                    ) : null}
                  </td>
                  <td>{formatDateOrUnknown(src.lastVerifiedAt)}</td>
                  <td>
                    <strong>{src.freshness.label}</strong>
                    {src.conflictOrGapNote ? (
                      <>
                        <br />
                        <span>{src.conflictOrGapNote}</span>
                      </>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3 style={{ marginTop: '1.5rem' }}>State / UT Disaster Management Authorities</h3>
      <ul className="eio-list">
        {stateProfiles.map((st) => {
          const verifiedHref = safeOfficialHttpsUrl(st.sourceUrl) ? safeHttpUrl(st.sourceUrl) : '';
          return (
            <li key={st.code} className="eio-card">
              <strong>
                {st.name} — {st.sdmaName}
              </strong>
              <p className="eio-muted">
                Last verified: {st.lastVerifiedAt} · {st.note}
              </p>
              {verifiedHref && (
                <a href={verifiedHref} target="_blank" rel="noopener noreferrer">
                  {verifiedHref}
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <h3 style={{ marginTop: '1.5rem' }}>Local Storage &amp; Privacy</h3>
      <div className="eio-card">
        <p>
          <strong>Default: memory-only.</strong> Nothing is saved to your browser unless you opt in.
          Even when enabled, only your State filter, District filter, and sample-toggle choice are
          stored locally.
        </p>
        <label className="eio-checkbox">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            disabled={!storageAvailable}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>Remember non-sensitive filter preferences in this browser</span>
        </label>
        <div className="eio-actions">
          <button type="button" className="eio-btn eio-btn--secondary" onClick={onClearAllData}>
            Clear all saved data
          </button>
        </div>
        {storageNotice && (
          <p className="eio-muted" role="status" aria-live="polite">
            {storageNotice}
          </p>
        )}
      </div>

      <h3 style={{ marginTop: '1.5rem' }}>Prepare Redacted Stale-Source Report (Local Draft Only)</h3>
      <div className="eio-card">
        <p className="eio-muted">
          This form does not submit anything online. It checks your note locally and blocks account
          passwords, OTPs, SIM PIN/PUK, Wi-Fi keys, private messages, and personal identifiers.
        </p>
        <form className="eio-form" onSubmit={handleDraftSubmit} noValidate>
          <label className="eio-field">
            <span>Source entry to review</span>
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {officialSources.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.title}
                </option>
              ))}
            </select>
            {draftResult?.errors?.sourceId && (
              <span className="eio-error-text" role="alert">
                {draftResult.errors.sourceId}
              </span>
            )}
          </label>

          <label className="eio-field">
            <span>Issue category</span>
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="eio-field">
            <span>Date observed (optional, YYYY-MM-DD)</span>
            <input
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
            {draftResult?.errors?.observedDate && (
              <span className="eio-error-text" role="alert">
                {draftResult.errors.observedDate}
              </span>
            )}
          </label>

          <label className="eio-field">
            <span>Official HTTPS source URL (optional, allowlisted domain only)</span>
            <input
              type="url"
              value={proposedOfficialUrl}
              onChange={(e) => setProposedOfficialUrl(e.target.value)}
              placeholder="https://www.dot.gov.in/..."
            />
            {draftResult?.errors?.proposedOfficialUrl && (
              <span className="eio-error-text" role="alert">
                {draftResult.errors.proposedOfficialUrl}
              </span>
            )}
          </label>

          <label className="eio-field">
            <span>What looks outdated or conflicting? (No credentials or private messages)</span>
            <textarea
              value={description}
              maxLength={1200}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: The notice link returned 404 or a newer official order replaced it."
            />
            {draftResult?.errors?.description && (
              <span className="eio-error-text" role="alert">
                {draftResult.errors.description}
              </span>
            )}
          </label>

          <div>
            <button type="submit" className="eio-btn">
              Generate redacted local draft
            </button>
          </div>
        </form>

        {draftResult?.valid && draftResult.draft && (
          <div style={{ marginTop: '1rem' }} role="status" aria-live="polite">
            <p>
              <strong>{draftResult.draft.notice}</strong>
            </p>
            <pre className="eio-card-text">
              {[
                `Issue: #${draftResult.draft.issueNumber}`,
                `Source ID: ${draftResult.draft.sourceId}`,
                `Category: ${draftResult.draft.issueType}`,
                `Observed date: ${draftResult.draft.observedDate}`,
                `Official URL: ${draftResult.draft.proposedOfficialUrl}`,
                `Summary: ${draftResult.draft.summary}`,
                `Public view allowed: ${draftResult.draft.isPublicView ? 'yes' : 'no'}`,
              ].join('\n')}
            </pre>
          </div>
        )}
      </div>
    </section>
  );
}
