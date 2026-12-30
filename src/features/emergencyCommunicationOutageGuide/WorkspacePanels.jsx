/**
 * @file WorkspacePanels.jsx
 * @description Accessible, text-first UI panels for #8059:
 * Outage Notices & Conflicts, Alternate Public Channels, Offline Contact Card,
 * Maintainer Verification & Audit, and Plain-Language Guide & Official Sources.
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CONFLICT_RESOLUTION_STEPS,
  GUIDE_META,
  LOW_BANDWIDTH_TIPS,
  PLAIN_LANGUAGE_GLOSSARY,
} from './catalog.js';
import {
  buildSanitizedCorrectionDraft,
  formatOfflineCardText,
  formatTimestamp,
} from './engine.js';
import { PRIVACY_NOTICE, safeOfficialUrl } from './privacy.js';
import {
  CHANNEL_TYPES,
  CHANNEL_VERIFICATION_STATUSES,
  DATA_KINDS,
  NOTICE_STATUSES,
  SERVICE_SCOPES,
} from './schema.js';

function getChannelTypeLabel(id) {
  return CHANNEL_TYPES.find((item) => item.id === id)?.label || id;
}

function getServiceScopeLabel(id) {
  return SERVICE_SCOPES.find((item) => item.id === id)?.label || id;
}

function badgeClass(tone) {
  if (tone === 'success') return 'ecog-badge ecog-badge--success';
  if (tone === 'warning') return 'ecog-badge ecog-badge--warning';
  if (tone === 'danger') return 'ecog-badge ecog-badge--danger';
  if (tone === 'info') return 'ecog-badge ecog-badge--info';
  return 'ecog-badge ecog-badge--neutral';
}

function OfficialSourceLink({ url, label = '' }) {
  const safe = safeOfficialUrl(url);
  if (!safe) return <span>No verified official URL recorded</span>;
  return (
    <a className="ecog-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe} (opens new tab)
    </a>
  );
}

export function OutageNoticesPanel({
  notices,
  conflictGroups,
  onResetFilters,
  includeDemo,
  onToggleDemo,
}) {
  const activeNoticeIds = new Set(notices.map((n) => n.id));
  const visibleConflicts = conflictGroups.filter((g) =>
    g.noticeIds.some((id) => activeNoticeIds.has(id))
  );

  if (notices.length === 0) {
    return (
      <EmptyState
        title="No outage notices match this filter"
        message={
          includeDemo
            ? 'No official or illustrative outage notices match the selected district and search text. Absence of a notice does NOT confirm that networks are operational.'
            : 'Live official outage notices are not connected in this static guide. No live outage notices exist here, and absence of a notice does NOT confirm that networks are operational.'
        }
        actionLabel={includeDemo ? 'Reset filters' : 'Show illustrative edge-case samples'}
        onAction={includeDemo ? onResetFilters : onToggleDemo}
        provenanceNote="Verify current notices directly on SACHET (sachet.ndma.gov.in), your district portal, or Akashvani bulletins."
      />
    );
  }

  return (
    <div className="ecog-stack">
      {visibleConflicts.length > 0 && (
        <section className="ecog-banner ecog-banner--danger" role="alert" aria-live="assertive">
          <strong>Conflicting outage updates detected ({visibleConflicts.length})</strong>
          {visibleConflicts.map((conflict) => (
            <p key={conflict.key}>
              <strong>{conflict.jurisdictionLabel}</strong> · {getServiceScopeLabel(conflict.serviceScope)} ·
              Group <code>{conflict.groupId}</code>: {conflict.warning}
            </p>
          ))}
        </section>
      )}

      <div className="ecog-grid">
        {notices.map((notice) => {
          const statusMeta = NOTICE_STATUSES[notice.status] || NOTICE_STATUSES.unknown;
          const cardClass = notice.isConflicting
            ? 'ecog-card ecog-card--conflict'
            : notice.isSourceUnavailable
              ? 'ecog-card ecog-card--unavailable'
              : notice.isStale
                ? 'ecog-card ecog-card--stale'
                : 'ecog-card';

          return (
            <article key={notice.id} className={cardClass} aria-label={notice.title}>
              <div className="ecog-badges">
                <span className={badgeClass(statusMeta.tone)}>{statusMeta.shortLabel}</span>
                {notice.isConflicting && (
                  <span className="ecog-badge ecog-badge--danger">Conflicting Update</span>
                )}
                {notice.isStale && (
                  <span className="ecog-badge ecog-badge--warning">Stale (&gt;24h)</span>
                )}
                {notice.isSourceUnavailable && (
                  <span className="ecog-badge ecog-badge--danger">Source Unavailable</span>
                )}
                {notice.isFuture && (
                  <span className="ecog-badge ecog-badge--warning">Unverified Timestamp</span>
                )}
                {notice.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE && (
                  <span className="ecog-badge ecog-badge--neutral">Illustrative Sample</span>
                )}
              </div>

              <h3>{notice.title}</h3>
              <p>{notice.summary}</p>

              <dl className="ecog-meta">
                <div>
                  <dt>Jurisdiction</dt>
                  <dd>{notice.jurisdiction?.label || 'Not specified'}</dd>
                </div>
                <div>
                  <dt>Affected Scope</dt>
                  <dd>{getServiceScopeLabel(notice.serviceScope)}</dd>
                </div>
                <div>
                  <dt>Issuing Authority</dt>
                  <dd>{notice.authority}</dd>
                </div>
                <div>
                  <dt>Last Verified</dt>
                  <dd>
                    {formatTimestamp(notice.lastVerifiedAt)}
                    {notice.ageHours !== null ? ` (${notice.ageHours}h ago)` : ''}
                  </dd>
                </div>
                <div>
                  <dt>Effective / Published</dt>
                  <dd>{formatTimestamp(notice.effectiveAt)}</dd>
                </div>
                <div>
                  <dt>Official Source</dt>
                  <dd>
                    <OfficialSourceLink url={notice.resolvedUrl} />
                  </dd>
                </div>
              </dl>

              <p className="ecog-muted">
                <strong>Uncertainty note:</strong> {notice.uncertaintyNote}
              </p>
              <p className="ecog-muted">
                No restoration time is estimated here. Version {notice.version || 1} · Group{' '}
                <code>{notice.groupId}</code>
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function ChannelsPanel({ channels, onResetFilters, onCopyChannelText }) {
  if (channels.length === 0) {
    return (
      <EmptyState
        title="No alternate channels match this filter"
        message="Try another channel type, status filter, or search term. Missing entries do not imply no local emergency channel exists."
        actionLabel="Reset filters"
        onAction={onResetFilters}
        provenanceNote="Check igod.gov.in/districts to find your district administration portal directly."
      />
    );
  }

  return (
    <div className="ecog-grid">
      {channels.map((ch) => {
        const meta =
          CHANNEL_VERIFICATION_STATUSES[ch.effectiveStatus] ||
          CHANNEL_VERIFICATION_STATUSES.unverified;
        const cardClass =
          ch.effectiveStatus === 'unavailable'
            ? 'ecog-card ecog-card--unavailable'
            : ch.effectiveStatus === 'stale' || ch.effectiveStatus === 'outdated'
              ? 'ecog-card ecog-card--stale'
              : 'ecog-card';

        return (
          <article key={ch.id} className={cardClass} aria-label={ch.title}>
            <div className="ecog-badges">
              <span className={badgeClass(meta.tone)}>{meta.shortLabel}</span>
              <span className="ecog-badge ecog-badge--info">{getChannelTypeLabel(ch.channelType)}</span>
              {ch.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE && (
                <span className="ecog-badge ecog-badge--neutral">Illustrative Sample</span>
              )}
              {ch.effectiveStatus === 'superseded' && (
                <span className="ecog-badge ecog-badge--neutral">v{ch.version || 1} History</span>
              )}
            </div>

            <h3>{ch.title}</h3>
            <p>{ch.description}</p>

            {ch.shortcode && (
              <p>
                <strong>Official shortcode:</strong> <code>{ch.shortcode}</code>{' '}
                <span className="ecog-muted">(reachable only if telephone path is working)</span>
              </p>
            )}

            <dl className="ecog-meta">
              <div>
                <dt>Jurisdiction</dt>
                <dd>{ch.jurisdiction?.label}</dd>
              </div>
              <div>
                <dt>Authority / Owner</dt>
                <dd>{ch.authority}</dd>
              </div>
              <div>
                <dt>Last Verified</dt>
                <dd>
                  {ch.lastVerifiedDate || 'Not verified'}
                  {ch.ageDays !== null && ch.ageDays >= 0 ? ` (${ch.ageDays}d ago)` : ''}
                </dd>
              </div>
              <div>
                <dt>Official Source</dt>
                <dd>
                  <OfficialSourceLink url={ch.resolvedUrl} />
                </dd>
              </div>
            </dl>

            <p className="ecog-muted">
              <strong>Availability caveat:</strong> {ch.availabilityCaveat || 'Not confirmed live.'}
            </p>
            <p className="ecog-muted">
              <strong>Uncertainty:</strong> {ch.uncertaintyNote}
            </p>
            {ch.reasons.length > 0 && (
              <div className="ecog-banner ecog-banner--warning" role="note">
                <strong>Review flag:</strong> {ch.reasons.join(' ')}
              </div>
            )}

            <div className="ecog-actions ecog-no-print">
              <button
                type="button"
                className="ecog-btn ecog-btn--secondary"
                onClick={() => onCopyChannelText(ch)}
              >
                Copy plain-text summary
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function OfflineCardPanel({
  card,
  localNotes,
  onAddNote,
  onDeleteNote,
  onClearNotes,
  onPrintCard,
  onDownloadTxt,
  onDownloadJson,
  onDownloadCsv,
}) {
  const [label, setLabel] = useState('');
  const [text, setText] = useState('');
  const [noteError, setNoteError] = useState('');

  const previewText = formatOfflineCardText(card);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!text.trim()) {
      setNoteError('Enter a short non-personal note (for example, a local FM frequency).');
      return;
    }
    setNoteError('');
    onAddNote({ label: label.trim() || 'Local note', text: text.trim() });
    setLabel('');
    setText('');
  };

  return (
    <div className="ecog-stack">
      <section className="ecog-card" aria-labelledby="ecog-card-heading">
        <h2 id="ecog-card-heading">Offline Contact Card — {card.districtLabel}</h2>
        <p>
          Text-first card designed for low-bandwidth devices and printing. Generated{' '}
          <strong>{card.generatedDisplay}</strong>. Verified current references are kept separate
          from stale, unverified, or unavailable entries.
        </p>

        {card.hasConflicts && (
          <div className="ecog-banner ecog-banner--danger" role="alert">
            <strong>Conflicting updates active for this district.</strong> Do not assume mobile or
            internet services are operational.
          </div>
        )}
        {card.hasStaleContacts && (
          <div className="ecog-banner ecog-banner--warning" role="note">
            <strong>Stale contact entries detected.</strong> Outdated or stale entries are excluded
            from the verified list below and shown in the caution section.
          </div>
        )}

        <div className="ecog-actions ecog-no-print">
          <button type="button" className="ecog-btn" onClick={onPrintCard}>
            Print card
          </button>
          <button type="button" className="ecog-btn ecog-btn--secondary" onClick={onDownloadTxt}>
            Download .txt
          </button>
          <button type="button" className="ecog-btn ecog-btn--secondary" onClick={onDownloadJson}>
            Download .json
          </button>
          <button type="button" className="ecog-btn ecog-btn--secondary" onClick={onDownloadCsv}>
            Export channels .csv
          </button>
        </div>

        <h3 style={{ marginTop: '1rem' }}>Plain-text card preview</h3>
        <pre className="ecog-pre" aria-label="Offline contact card plain-text preview">
          {previewText}
        </pre>
      </section>

      <section className="ecog-card ecog-no-print" aria-labelledby="ecog-notes-heading">
        <h2 id="ecog-notes-heading">Personal Local Backup Notes (Not Official)</h2>
        <p className="ecog-muted">{PRIVACY_NOTICE}</p>

        <form onSubmit={handleSubmit} className="ecog-stack" noValidate>
          <div className="ecog-grid">
            <div className="ecog-field">
              <label htmlFor="ecog-note-label">Note label</label>
              <input
                id="ecog-note-label"
                type="text"
                maxLength={80}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Local Akashvani FM dial"
              />
            </div>
            <div className="ecog-field">
              <label htmlFor="ecog-note-text">Reminder detail</label>
              <textarea
                id="ecog-note-text"
                maxLength={320}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Non-personal backup reminder (auto-redacts phones, emails, IDs, OTPs)"
                aria-invalid={noteError ? 'true' : undefined}
                aria-describedby={noteError ? 'ecog-note-error' : undefined}
              />
            </div>
          </div>
          {noteError && (
            <p id="ecog-note-error" className="ecog-banner ecog-banner--danger" role="alert">
              {noteError}
            </p>
          )}
          <div className="ecog-actions">
            <button type="submit" className="ecog-btn">
              Add local note
            </button>
            {localNotes.length > 0 && (
              <button
                type="button"
                className="ecog-btn ecog-btn--secondary"
                onClick={onClearNotes}
              >
                Clear all notes
              </button>
            )}
          </div>
        </form>

        {localNotes.length === 0 ? (
          <p className="ecog-muted" style={{ marginTop: '0.75rem' }}>
            No personal backup notes saved yet.
          </p>
        ) : (
          <ul style={{ paddingLeft: '1.2rem', marginTop: '0.85rem' }}>
            {localNotes.map((note) => (
              <li key={note.id} style={{ marginBottom: '0.5rem' }}>
                <strong>{note.label}</strong> ({note.districtCode}) — {note.text}{' '}
                <span className="ecog-muted">[User-entered, not official]</span>{' '}
                <button
                  type="button"
                  className="ecog-btn ecog-btn--secondary"
                  style={{ minHeight: '32px', padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                  onClick={() => onDeleteNote(note.id)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function MaintainerPanel({
  canMaintain,
  channels,
  notices,
  auditLog,
  referenceDate,
  districtLabel,
  onUpdateChannelStatus,
  onAddNotice,
  onResetWorkspace,
}) {
  const activeChannels = channels.filter((c) => c.effectiveStatus !== 'superseded');
  const attentionChannels = activeChannels.filter((c) => c.effectiveStatus !== 'verified');
  const attentionNotices = notices.filter(
    (n) => n.isConflicting || n.isStale || n.isSourceUnavailable
  );

  // Maintainer status change state
  const [selectedChannelId, setSelectedChannelId] = useState(activeChannels[0]?.id || '');
  const [nextStatus, setNextStatus] = useState('unverified');
  const [reason, setReason] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(referenceDate);
  const [statusErrors, setStatusErrors] = useState([]);

  // Maintainer outage notice form state
  const [noticeForm, setNoticeForm] = useState({
    seriesId: '',
    groupId: 'DEMO-OD-BAL-TELECOM-01',
    stateCode: 'OD',
    district: 'Balasore',
    serviceScope: 'mobile_data_internet',
    status: 'active_outage',
    title: '',
    summary: '',
    authority: '',
    sourceUrl: 'https://balasore.nic.in/disaster-management/',
    uncertaintyNote: 'Unconfirmed update — keep alternate offline channels ready.',
  });
  const [noticeErrors, setNoticeErrors] = useState([]);

  // Public local-only correction draft state
  const [corrTitle, setCorrTitle] = useState('');
  const [corrType, setCorrType] = useState('stale_contact');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [draftResult, setDraftResult] = useState(null);

  const handleStatusSubmit = (event) => {
    event.preventDefault();
    const targetId = activeChannels.some((c) => c.id === selectedChannelId)
      ? selectedChannelId
      : activeChannels[0]?.id || '';
    const result = onUpdateChannelStatus({
      channelId: targetId,
      nextStatus,
      reason,
      sourceUrl,
      lastVerifiedDate,
    });
    if (!result.ok) {
      setStatusErrors(result.errors);
      return;
    }
    setStatusErrors([]);
    setReason('');
    setSelectedChannelId(result.updatedEntry?.id || '');
  };

  const handleNoticeSubmit = (event) => {
    event.preventDefault();
    const labelMap = {
      OD: 'Odisha',
      KL: 'Kerala',
      AS: 'Assam',
    };
    const nowIso = `${referenceDate}T08:30:00Z`;
    const result = onAddNotice({
      seriesId: noticeForm.seriesId.trim() || `LOCAL-${Date.now().toString(36)}`,
      groupId: noticeForm.groupId.trim(),
      jurisdiction: {
        stateCode: noticeForm.stateCode,
        stateName: labelMap[noticeForm.stateCode] || noticeForm.stateCode,
        district: noticeForm.district.trim(),
        label: `${labelMap[noticeForm.stateCode] || noticeForm.stateCode} · ${noticeForm.district.trim()}`,
      },
      serviceScope: noticeForm.serviceScope,
      status: noticeForm.status,
      title: noticeForm.title.trim(),
      summary: noticeForm.summary.trim(),
      authority: noticeForm.authority.trim(),
      sourceUrl: noticeForm.sourceUrl.trim(),
      publishedAt: nowIso,
      effectiveAt: nowIso,
      lastVerifiedAt: nowIso,
      uncertaintyNote: noticeForm.uncertaintyNote.trim(),
      dataKind: DATA_KINDS.ILLUSTRATIVE_EDGE_CASE,
    });
    if (!result.ok) {
      setNoticeErrors(result.errors);
      return;
    }
    setNoticeErrors([]);
    setNoticeForm((prev) => ({ ...prev, title: '', summary: '' }));
  };

  const handleDraftSubmit = (event) => {
    event.preventDefault();
    setDraftResult(
      buildSanitizedCorrectionDraft({
        districtLabel,
        channelTitle: corrTitle,
        issueType: corrType,
        summary: corrSummary,
        officialUrl: corrUrl,
      })
    );
  };

  return (
    <div className="ecog-stack">
      <section className="ecog-card" aria-labelledby="ecog-queue-heading">
        <h2 id="ecog-queue-heading">Maintainer Review Queue</h2>
        <p>
          Channels requiring attention: <strong>{attentionChannels.length}</strong> · Notices
          requiring attention (conflicting / stale / unavailable):{' '}
          <strong>{attentionNotices.length}</strong>
        </p>
        {attentionChannels.length === 0 && attentionNotices.length === 0 ? (
          <p className="ecog-muted">No stale, unverified, unavailable, or conflicting records.</p>
        ) : (
          <ul style={{ paddingLeft: '1.2rem' }}>
            {attentionChannels.map((ch) => (
              <li key={ch.id}>
                <strong>[{ch.effectiveStatus.toUpperCase()}]</strong> {ch.title} —{' '}
                {ch.jurisdiction?.label}
              </li>
            ))}
            {attentionNotices.map((nt) => (
              <li key={nt.id}>
                <strong>[{nt.flags.join(', ').toUpperCase()}]</strong> {nt.title} —{' '}
                {nt.jurisdiction?.label}
              </li>
            ))}
          </ul>
        )}
      </section>

      {canMaintain ? (
        <>
          <section className="ecog-card" aria-labelledby="ecog-status-heading">
            <h2 id="ecog-status-heading">Mark Channel Verification Status</h2>
            <p className="ecog-muted">
              Role-gated action (<code>availabilityNotices.manage</code>). Changes append a new
              version and preserve the prior record as superseded in local history.
            </p>
            <form onSubmit={handleStatusSubmit} className="ecog-stack" noValidate>
              <div className="ecog-grid">
                <div className="ecog-field">
                  <label htmlFor="ecog-maint-channel">Channel</label>
                  <select
                    id="ecog-maint-channel"
                    value={activeChannels.some((c) => c.id === selectedChannelId) ? selectedChannelId : activeChannels[0]?.id || ''}
                    onChange={(e) => setSelectedChannelId(e.target.value)}
                  >
                    {activeChannels.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        [{ch.effectiveStatus}] {ch.title} ({ch.jurisdiction?.label})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-maint-status">New status</label>
                  <select
                    id="ecog-maint-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                  >
                    <option value="unverified">Unverified (hold for review)</option>
                    <option value="unavailable">Unavailable (do not rely on)</option>
                    <option value="verified">Verified (requires official HTTPS URL & date)</option>
                  </select>
                </div>
                {nextStatus === 'verified' && (
                  <>
                    <div className="ecog-field">
                      <label htmlFor="ecog-maint-url">Official HTTPS source URL</label>
                      <input
                        id="ecog-maint-url"
                        type="url"
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        placeholder="https://ndma.gov.in/"
                      />
                    </div>
                    <div className="ecog-field">
                      <label htmlFor="ecog-maint-date">Last verified date</label>
                      <input
                        id="ecog-maint-date"
                        type="date"
                        value={lastVerifiedDate}
                        onChange={(e) => setLastVerifiedDate(e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>
              <div className="ecog-field">
                <label htmlFor="ecog-maint-reason">Maintainer reason (no personal data)</label>
                <textarea
                  id="ecog-maint-reason"
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Example: District circular removed old relay listing; re-verification needed."
                />
              </div>
              {statusErrors.length > 0 && (
                <div className="ecog-banner ecog-banner--danger" role="alert">
                  <strong>Status change blocked:</strong>
                  <ul className="ecog-error-list">
                    {statusErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="ecog-actions">
                <button type="submit" className="ecog-btn">
                  Apply status update
                </button>
                <button
                  type="button"
                  className="ecog-btn ecog-btn--secondary"
                  onClick={onResetWorkspace}
                >
                  Reset demo state
                </button>
              </div>
            </form>
          </section>

          <section className="ecog-card" aria-labelledby="ecog-add-notice-heading">
            <h2 id="ecog-add-notice-heading">Record Test / Amended Outage Notice</h2>
            <p className="ecog-muted">
              Validates official HTTPS URL, ISO timestamps, PII redaction, and rejects speculative
              restoration timelines or unqualified operational claims.
            </p>
            <form onSubmit={handleNoticeSubmit} className="ecog-stack" noValidate>
              <div className="ecog-grid">
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-group">Incident group ID</label>
                  <input
                    id="ecog-nt-group"
                    type="text"
                    value={noticeForm.groupId}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, groupId: e.target.value }))}
                  />
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-series">Series ID (optional, for amendment)</label>
                  <input
                    id="ecog-nt-series"
                    type="text"
                    value={noticeForm.seriesId}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, seriesId: e.target.value }))}
                    placeholder="Leave blank for new notice"
                  />
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-state">State</label>
                  <select
                    id="ecog-nt-state"
                    value={noticeForm.stateCode}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, stateCode: e.target.value }))}
                  >
                    <option value="OD">Odisha</option>
                    <option value="KL">Kerala</option>
                    <option value="AS">Assam</option>
                  </select>
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-district">District</label>
                  <input
                    id="ecog-nt-district"
                    type="text"
                    value={noticeForm.district}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, district: e.target.value }))}
                  />
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-scope">Service scope</label>
                  <select
                    id="ecog-nt-scope"
                    value={noticeForm.serviceScope}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, serviceScope: e.target.value }))}
                  >
                    {SERVICE_SCOPES.map((scope) => (
                      <option key={scope.id} value={scope.id}>
                        {scope.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-status">Reported status</label>
                  <select
                    id="ecog-nt-status"
                    value={noticeForm.status}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    {Object.values(NOTICE_STATUSES).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-title">Notice title</label>
                  <input
                    id="ecog-nt-title"
                    type="text"
                    value={noticeForm.title}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, title: e.target.value }))}
                  />
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-authority">Authority name</label>
                  <input
                    id="ecog-nt-authority"
                    type="text"
                    value={noticeForm.authority}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, authority: e.target.value }))}
                  />
                </div>
                <div className="ecog-field">
                  <label htmlFor="ecog-nt-url">Official HTTPS URL</label>
                  <input
                    id="ecog-nt-url"
                    type="url"
                    value={noticeForm.sourceUrl}
                    onChange={(e) => setNoticeForm((p) => ({ ...p, sourceUrl: e.target.value }))}
                  />
                </div>
              </div>
              <div className="ecog-field">
                <label htmlFor="ecog-nt-summary">Notice summary</label>
                <textarea
                  id="ecog-nt-summary"
                  value={noticeForm.summary}
                  onChange={(e) => setNoticeForm((p) => ({ ...p, summary: e.target.value }))}
                />
              </div>
              {noticeErrors.length > 0 && (
                <div className="ecog-banner ecog-banner--danger" role="alert">
                  <strong>Notice rejected:</strong>
                  <ul className="ecog-error-list">
                    {noticeErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="ecog-actions">
                <button type="submit" className="ecog-btn">
                  Save notice version locally
                </button>
              </div>
            </form>
          </section>

          <section className="ecog-card" aria-labelledby="ecog-audit-heading">
            <h2 id="ecog-audit-heading">Redacted Local Audit Log</h2>
            {auditLog.length === 0 ? (
              <p className="ecog-muted">No maintainer actions recorded in this browser yet.</p>
            ) : (
              <div className="ecog-table-wrap">
                <table className="ecog-table">
                  <caption>Append-only maintainer changes (browser-local, PII redacted)</caption>
                  <thead>
                    <tr>
                      <th scope="col">Time</th>
                      <th scope="col">Action</th>
                      <th scope="col">Record</th>
                      <th scope="col">Detail</th>
                      <th scope="col">Actor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLog.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.at}</td>
                        <td>{entry.action}</td>
                        <td>{entry.channelId || entry.noticeId}</td>
                        <td>
                          {entry.previousStatus ? `${entry.previousStatus} → ${entry.nextStatus}` : entry.status}
                          {entry.reason ? ` · ${entry.reason}` : ''}
                        </td>
                        <td>{entry.actor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="ecog-banner ecog-banner--info" role="note">
          <strong>Maintainer controls are restricted:</strong> Sign in as an authorized maintainer
          with <code>availabilityNotices.manage</code> permission to mark channels
          unverified/unavailable, record notice updates, or inspect the audit log. Client-side
          checks guard the UI and data helpers; shared multi-user enforcement requires a backend.
        </div>
      )}

      <section className="ecog-card" aria-labelledby="ecog-corr-heading">
        <h2 id="ecog-corr-heading">Prepare a Privacy-Safe Correction Draft (Local Only)</h2>
        <p className="ecog-muted">
          Spotted a stale link or wrong channel? Build a redacted markdown note locally. Nothing is
          transmitted or stored on a server.
        </p>
        <form onSubmit={handleDraftSubmit} className="ecog-stack">
          <div className="ecog-grid">
            <div className="ecog-field">
              <label htmlFor="ecog-corr-title">Channel or notice title</label>
              <input
                id="ecog-corr-title"
                type="text"
                value={corrTitle}
                onChange={(e) => setCorrTitle(e.target.value)}
              />
            </div>
            <div className="ecog-field">
              <label htmlFor="ecog-corr-type">Issue type</label>
              <select
                id="ecog-corr-type"
                value={corrType}
                onChange={(e) => setCorrType(e.target.value)}
              >
                <option value="stale_contact">Stale contact or date</option>
                <option value="broken_source">Unavailable or broken official link</option>
                <option value="conflicting_notice">Conflicting outage updates</option>
                <option value="missing_channel">Missing verified channel</option>
              </select>
            </div>
            <div className="ecog-field">
              <label htmlFor="ecog-corr-url">Official HTTPS URL (optional)</label>
              <input
                id="ecog-corr-url"
                type="url"
                value={corrUrl}
                onChange={(e) => setCorrUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>
          <div className="ecog-field">
            <label htmlFor="ecog-corr-summary">Summary (no personal data)</label>
            <textarea
              id="ecog-corr-summary"
              value={corrSummary}
              onChange={(e) => setCorrSummary(e.target.value)}
              placeholder="Describe the discrepancy briefly; personal data patterns are redacted automatically."
            />
          </div>
          <div className="ecog-actions">
            <button type="submit" className="ecog-btn ecog-btn--secondary">
              Generate redacted draft
            </button>
          </div>
        </form>
        {draftResult && (
          <div style={{ marginTop: '0.85rem' }}>
            <p className="ecog-muted">
              Status: <code>{draftResult.submissionState}</code>
              {draftResult.redactionCount > 0
                ? ` · ${draftResult.redactionCount} sensitive item(s) redacted automatically (${draftResult.redactions.join(', ')})`
                : ''}
            </p>
            <pre className="ecog-pre">{draftResult.markdown}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function GuideAndSourcesPanel({ sources }) {
  return (
    <div className="ecog-stack">
      <section className="ecog-card" aria-labelledby="ecog-conflict-guide-heading">
        <h2 id="ecog-conflict-guide-heading">When Outage Updates Conflict</h2>
        <ol style={{ paddingLeft: '1.25rem', lineHeight: 1.6 }}>
          {CONFLICT_RESOLUTION_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="ecog-card" aria-labelledby="ecog-lowbw-heading">
        <h2 id="ecog-lowbw-heading">Low-Bandwidth &amp; Offline Preparedness</h2>
        <ul style={{ paddingLeft: '1.25rem', lineHeight: 1.6 }}>
          {LOW_BANDWIDTH_TIPS.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </section>

      <section className="ecog-card" aria-labelledby="ecog-glossary-heading">
        <h2 id="ecog-glossary-heading">Plain-Language Glossary</h2>
        <dl className="ecog-stack">
          {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
            <div key={item.term}>
              <dt style={{ fontWeight: 700 }}>{item.term}</dt>
              <dd style={{ margin: '0.15rem 0 0', lineHeight: 1.5 }}>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="ecog-card" aria-labelledby="ecog-sources-heading">
        <h2 id="ecog-sources-heading">Official Sources &amp; Ownership</h2>
        <p className="ecog-muted">
          Maintained by {GUIDE_META.sourceOwnerRole}. Last catalog review:{' '}
          <strong>{GUIDE_META.lastCatalogReviewDate}</strong>.
        </p>
        <div className="ecog-table-wrap">
          <table className="ecog-table">
            <caption>Official source URL, publisher, jurisdiction, and verification date</caption>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Owner / Publisher</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Status</th>
                <th scope="col">URL</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((src) => (
                <tr key={src.id}>
                  <td>
                    {src.title}
                    {src.dataKind === DATA_KINDS.ILLUSTRATIVE_EDGE_CASE && ' (Demo)'}
                  </td>
                  <td>{src.publisher}</td>
                  <td>{src.jurisdictionLabel}</td>
                  <td>{src.lastVerifiedDate}</td>
                  <td>{src.availabilityStatus}</td>
                  <td>
                    <OfficialSourceLink url={src.officialUrl} label={src.officialUrl} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
