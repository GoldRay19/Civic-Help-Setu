/**
 * @file NavigatorPanels.jsx
 * @description Modular accessible UI panels for Issue #8095:
 * Contacts & Coverage, Official Notices vs. Public Reports, Relief & Fodder Support,
 * Documentation & Claim Pathways, and Privacy / Offline Packet / Corrections.
 */

import { useState } from 'react';
import {
  CONTACT_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  HAZARD_TYPES,
  PUBLIC_REPORT_CATEGORIES,
  STATE_OPTIONS,
  VERIFICATION_STATUS_MAP,
} from './schema.js';
import { safeOfficialHref } from './privacy.js';
import {
  buildLowBandwidthPacketText,
  buildOfficialCatalogCsv,
  computeChecklistSummary,
  createCorrectionDraft,
  createPrivateLossPrepDraft,
  createPublicReportDraft,
} from './navigatorEngine.js';
import { CLAIM_PATHWAYS, OFFICIAL_CONTACTS, OFFICIAL_NOTICES } from './sources.js';

function statusBadgeClass(statusId) {
  if (statusId === 'verified') return 'eln-badge eln-badge--ok';
  if (statusId === 'link_unavailable') return 'eln-badge eln-badge--danger';
  if (statusId === 'outdated_archive' || statusId === 'conflicting' || statusId === 'partial') {
    return 'eln-badge eln-badge--warn';
  }
  if (statusId === 'out_of_scope') return 'eln-badge eln-badge--info';
  return 'eln-badge';
}

function OfficialLink({ url, label }) {
  const safeHref = safeOfficialHref(url);
  if (!safeHref) {
    return <span className="eln-muted">No verified external link listed</span>;
  }
  return (
    <a className="eln-link" href={safeHref} target="_blank" rel="noopener noreferrer">
      {label || safeHref}
    </a>
  );
}

function TimestampLine({ publicationDate, lastVerifiedDate, freshness }) {
  return (
    <p className="eln-timestamps">
      <span>
        Published:{' '}
        {publicationDate ? (
          <time dateTime={publicationDate}>{publicationDate}</time>
        ) : (
          'Date not pinned in source'
        )}
      </span>
      {' · '}
      <span>
        Last verified:{' '}
        {lastVerifiedDate ? <time dateTime={lastVerifiedDate}>{lastVerifiedDate}</time> : 'Unknown'}
      </span>
      {freshness && freshness.ageDays !== null ? (
        <>
          {' · '}
          <span>Age: {freshness.ageDays}d ({freshness.state})</span>
        </>
      ) : null}
    </p>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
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

export function ContactsPanel({
  view,
  sourceState,
  onSourceStateChange,
  onUpdateInput,
  onResetFilters,
  onOpenCorrection,
  onAnnounce,
}) {
  const handleDownloadCsv = () => {
    const csv = buildOfficialCatalogCsv([...OFFICIAL_CONTACTS, ...OFFICIAL_NOTICES]);
    triggerDownload('official-livestock-contacts.csv', csv, 'text/csv;charset=utf-8');
    onAnnounce('Downloaded formula-safe CSV of verified official contacts and notices only.');
  };

  return (
    <div className="eln-stack">
      <div className="eln-card">
        <div className="eln-row-between">
          <h2>Verified Department Contacts &amp; Service Coverage</h2>
          <button type="button" className="eln-btn" onClick={handleDownloadCsv}>
            Export official CSV
          </button>
        </div>

        <div className="eln-filter-grid" role="search" aria-label="Filter livestock service contacts">
          <div className="eln-field">
            <label htmlFor="eln-state-select">State / UT</label>
            <select
              id="eln-state-select"
              value={view.input.stateCode}
              onChange={(event) => onUpdateInput({ stateCode: event.target.value })}
            >
              {STATE_OPTIONS.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eln-field">
            <label htmlFor="eln-district-query">District / keyword</label>
            <input
              id="eln-district-query"
              type="search"
              value={view.input.districtQuery}
              onChange={(event) => onUpdateInput({ districtQuery: event.target.value })}
              placeholder="e.g. Tis Hazari, Kottayam, 1962…"
            />
          </div>

          <div className="eln-field">
            <label htmlFor="eln-hazard-select">Emergency type</label>
            <select
              id="eln-hazard-select"
              value={view.input.hazard}
              onChange={(event) => onUpdateInput({ hazard: event.target.value })}
            >
              {HAZARD_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eln-field">
            <label htmlFor="eln-category-select">Service category</label>
            <select
              id="eln-category-select"
              value={view.input.category}
              onChange={(event) => onUpdateInput({ category: event.target.value })}
            >
              {CONTACT_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eln-field">
            <label htmlFor="eln-source-state">Source status view</label>
            <select
              id="eln-source-state"
              value={sourceState}
              onChange={(event) => onSourceStateChange(event.target.value)}
            >
              <option value="ready">Snapshot ready</option>
              <option value="unavailable">Live feeds unavailable</option>
              <option value="loading">Simulate loading</option>
              <option value="error">Simulate error</option>
            </select>
          </div>
        </div>

        <div className="eln-toolbar">
          <label className="eln-check-inline">
            <input
              type="checkbox"
              checked={view.input.staleOnly}
              onChange={(event) => onUpdateInput({ staleOnly: event.target.checked })}
            />
            Show stale, archived, or unavailable links only
          </label>
          <button type="button" className="eln-btn" onClick={onResetFilters}>
            Reset filters
          </button>
        </div>
      </div>

      {sourceState === 'loading' && (
        <div className="eln-card" role="status" aria-busy="true">
          <p>Checking official source snapshot. Do not rely on unconfirmed local schedules.</p>
        </div>
      )}

      {sourceState === 'error' && (
        <div className="eln-card eln-alert eln-alert--danger" role="alert">
          <p>
            <strong>Source check error:</strong> Unable to verify live status right now. Retry the
            local snapshot or open your State Animal Husbandry portal directly.
          </p>
          <button
            type="button"
            className="eln-btn eln-btn--primary"
            onClick={() => onSourceStateChange('ready')}
          >
            Retry snapshot
          </button>
        </div>
      )}

      {sourceState === 'unavailable' && (
        <div className="eln-card eln-alert eln-alert--warn" role="status">
          <strong>Live feeds unavailable:</strong> Civic Help Setu stores a static verified
          snapshot and does not pull live hospital queues, mobile unit GPS, or district camp lists.
        </div>
      )}

      {view.hasLocalGap && (
        <div className="eln-card eln-alert eln-alert--warn" role="note">
          <strong>No state-specific records verified for {view.stateLabel}:</strong> Showing
          national fallback contacts only. This navigator never borrows another state&apos;s
          contacts, rates, or notices. Use the National Portal of India state directory link below
          to locate your State Animal Husbandry Department directly.
        </div>
      )}

      {(sourceState === 'ready' || sourceState === 'unavailable') && (
        <>
          <section aria-labelledby="eln-active-contacts-heading" className="eln-stack">
            <h3 id="eln-active-contacts-heading">
              Official Contacts &amp; Service Coverage ({view.officialContacts.length})
            </h3>
            {view.officialContacts.length === 0 ? (
              <div className="eln-card" role="status">
                <p>No active official contacts match these filters.</p>
              </div>
            ) : (
              <ul className="eln-list">
                {view.officialContacts.map((record) => {
                  const statusMeta = VERIFICATION_STATUS_MAP[record.verificationStatus];
                  return (
                    <li key={record.id} className="eln-card eln-item">
                      <div className="eln-badges">
                        <span className="eln-badge eln-badge--official">Official Contact</span>
                        <span className={statusBadgeClass(record.verificationStatus)}>
                          {statusMeta ? statusMeta.label : record.verificationStatus}
                        </span>
                        {record.freshness.isUnavailable && (
                          <span className="eln-badge eln-badge--danger">Unavailable link</span>
                        )}
                      </div>

                      <h4>{record.title}</h4>
                      <p className="eln-item-summary">{record.coverageNote}</p>

                      {record.freshness.warnings.length > 0 && (
                        <p className="eln-inline-warn">{record.freshness.warnings.join(' ')}</p>
                      )}

                      <dl className="eln-dl">
                        <div>
                          <dt>Authority</dt>
                          <dd>{record.authority}</dd>
                        </div>
                        <div>
                          <dt>Coverage</dt>
                          <dd>
                            {record.stateCode} · {record.district}
                          </dd>
                        </div>
                        <div>
                          <dt>Published helpline</dt>
                          <dd>{record.publishedPhone || 'Open official portal for desk phone'}</dd>
                        </div>
                        <div>
                          <dt>Hours / window</dt>
                          <dd>{record.hoursNote}</dd>
                        </div>
                        <div>
                          <dt>Service scope</dt>
                          <dd>{record.serviceScope}</dd>
                        </div>
                      </dl>

                      <TimestampLine
                        publicationDate={record.publicationDate}
                        lastVerifiedDate={record.lastVerifiedDate}
                        freshness={record.freshness}
                      />

                      <div className="eln-item-actions">
                        <OfficialLink url={record.officialUrl} label="Open official source ↗" />
                        <button
                          type="button"
                          className="eln-btn eln-btn--sm"
                          onClick={() => onOpenCorrection(record)}
                        >
                          Report incorrect info
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {view.archivedContacts.length > 0 && (
            <section
              aria-labelledby="eln-archived-contacts-heading"
              className="eln-section-box eln-section-box--archive"
            >
              <h3 id="eln-archived-contacts-heading">
                Archived Official Rosters &amp; Past-Year Sheets ({view.archivedContacts.length})
              </h3>
              <p className="eln-muted">
                Retained strictly for historical transparency. Do NOT rely on archived rosters or
                ended-period rate sheets as current service availability.
              </p>
              <ul className="eln-list">
                {view.archivedContacts.map((record) => (
                  <li key={record.id} className="eln-card eln-item">
                    <div className="eln-badges">
                      <span className="eln-badge eln-badge--warn">Archived Official (Historical)</span>
                    </div>
                    <h4>{record.title}</h4>
                    <p className="eln-item-summary">{record.coverageNote}</p>
                    <TimestampLine
                      publicationDate={record.publicationDate}
                      lastVerifiedDate={record.lastVerifiedDate}
                      freshness={record.freshness}
                    />
                    <div className="eln-item-actions">
                      <OfficialLink url={record.officialUrl} label="Inspect archived source ↗" />
                      <button
                        type="button"
                        className="eln-btn eln-btn--sm"
                        onClick={() => onOpenCorrection(record)}
                      >
                        Submit newer official link
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function NoticesAndReportsPanel({
  view,
  onAddPublicReport,
  onRemovePublicReport,
  onOpenCorrection,
}) {
  const [district, setDistrict] = useState(view.input.districtQuery || '');
  const [category, setCategory] = useState(PUBLIC_REPORT_CATEGORIES[0].id);
  const [dateObserved, setDateObserved] = useState(view.referenceDate);
  const [summary, setSummary] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!summary.trim()) {
      setFeedback('Enter a short factual service observation before saving a local draft.');
      return;
    }
    const draft = createPublicReportDraft({
      stateCode: view.input.stateCode,
      district,
      category,
      dateObserved,
      summary,
      referenceDate: view.referenceDate,
    });
    onAddPublicReport(draft);
    setSummary('');
    const parts = ['Saved locally as an UNVERIFIED public report draft (never sent externally).'];
    if (draft.redactionCount > 0) {
      parts.push(`Redacted ${draft.redactionCount} sensitive item(s): ${draft.redactionCategories.join(', ')}.`);
    }
    if (draft.safetyCheck.flagged) {
      parts.push(draft.safetyCheck.guidance);
    }
    setFeedback(parts.join(' '));
  };

  return (
    <div className="eln-stack">
      <div className="eln-card eln-alert eln-alert--info" role="note">
        <strong>Strict separation guarantee:</strong> Official relief notices published by
        government authorities are kept in Section A. Public broadcaster items and unverified
        resident reports are isolated in Section B and are <em>never</em> counted, styled, or
        exported as official orders.
      </div>

      {/* SECTION A: OFFICIAL RELIEF NOTICES */}
      <section
        aria-labelledby="eln-official-notices-heading"
        className="eln-section-box eln-section-box--official"
      >
        <h2 id="eln-official-notices-heading">
          Section A · Official Relief Notices &amp; Advisories ({view.officialNotices.length})
        </h2>
        <p className="eln-muted">
          Issued by government authorities. Always confirm later corrigenda or lifting orders on the
          issuing department website.
        </p>

        {view.officialNotices.length === 0 ? (
          <div className="eln-card" role="status">
            <p>No active official notices match the current state/hazard filter.</p>
          </div>
        ) : (
          <ul className="eln-list">
            {view.officialNotices.map((notice) => (
              <li key={notice.id} className="eln-card eln-item">
                <div className="eln-badges">
                  <span className="eln-badge eln-badge--official">Official Notice</span>
                  <span className="eln-badge">{notice.noticeCode}</span>
                  <span className={statusBadgeClass(notice.verificationStatus)}>
                    {VERIFICATION_STATUS_MAP[notice.verificationStatus]?.label || notice.verificationStatus}
                  </span>
                </div>
                <h3>{notice.title}</h3>
                <p className="eln-item-summary">{notice.summary}</p>
                <p className="eln-action-note">
                  <strong>What to check:</strong> {notice.actionNote}
                </p>
                <TimestampLine
                  publicationDate={notice.publicationDate}
                  lastVerifiedDate={notice.lastVerifiedDate}
                  freshness={notice.freshness}
                />
                <div className="eln-item-actions">
                  <OfficialLink url={notice.officialUrl} label="Open official notice ↗" />
                  <button
                    type="button"
                    className="eln-btn eln-btn--sm"
                    onClick={() => onOpenCorrection(notice)}
                  >
                    Flag newer corrigendum
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {view.archivedNotices.length > 0 && (
          <div className="eln-subbox">
            <h3>Archived Official Notices — Historical Only ({view.archivedNotices.length})</h3>
            <ul className="eln-list">
              {view.archivedNotices.map((notice) => (
                <li key={notice.id} className="eln-card eln-item">
                  <div className="eln-badges">
                    <span className="eln-badge eln-badge--warn">Archived Official (Historical)</span>
                    <span className="eln-badge">{notice.noticeCode}</span>
                  </div>
                  <h4>{notice.title}</h4>
                  <p className="eln-item-summary">{notice.summary}</p>
                  <TimestampLine
                    publicationDate={notice.publicationDate}
                    lastVerifiedDate={notice.lastVerifiedDate}
                    freshness={notice.freshness}
                  />
                  <OfficialLink url={notice.officialUrl} label="View archived release ↗" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* SECTION B: BROADCASTER & UNVERIFIED PUBLIC REPORTS */}
      <section
        aria-labelledby="eln-public-reports-heading"
        className="eln-section-box eln-section-box--public"
      >
        <h2 id="eln-public-reports-heading">
          Section B · Public &amp; Broadcaster Reports — NOT Official Orders (
          {view.broadcasterReports.length + view.publicReportDrafts.length})
        </h2>
        <p className="eln-muted">
          Awareness items and local unverified observations only. Never treat reports in this
          section as signed government orders, disease confirmations, or movement restrictions.
        </p>

        {view.broadcasterReports.length > 0 && (
          <ul className="eln-list">
            {view.broadcasterReports.map((report) => (
              <li key={report.id} className="eln-card eln-item">
                <div className="eln-badges">
                  <span className="eln-badge eln-badge--report">
                    Broadcaster Report · Not an Official Order
                  </span>
                  <span className="eln-badge">{report.reportCode}</span>
                </div>
                <h3>{report.title}</h3>
                <p className="eln-item-summary">{report.summary}</p>
                <p className="eln-inline-warn">{report.cautionNote}</p>
                <TimestampLine
                  publicationDate={report.publicationDate}
                  lastVerifiedDate={report.lastVerifiedDate}
                  freshness={report.freshness}
                />
                <OfficialLink url={report.officialUrl} label="Open broadcaster report ↗" />
              </li>
            ))}
          </ul>
        )}

        <form className="eln-card eln-form" onSubmit={handleSubmit}>
          <h3>Log a Privacy-Safe Local Public Report Draft (Unverified, Memory-Only)</h3>
          <p className="eln-muted">
            Do NOT enter phone numbers, names, Aadhaar/PAN, bank/UPI details, GPS coordinates,
            diagnoses, medicines, or unsafe animal-handling steps. Automatic redaction runs before
            saving in memory.
          </p>

          <div className="eln-filter-grid">
            <div className="eln-field">
              <label htmlFor="eln-pub-district">District / block (no house address or GPS)</label>
              <input
                id="eln-pub-district"
                type="text"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                placeholder="e.g. Barpeta block"
              />
            </div>

            <div className="eln-field">
              <label htmlFor="eln-pub-category">Observation type</label>
              <select
                id="eln-pub-category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                {PUBLIC_REPORT_CATEGORIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="eln-field">
              <label htmlFor="eln-pub-date">Date observed</label>
              <input
                id="eln-pub-date"
                type="date"
                value={dateObserved}
                onChange={(event) => setDateObserved(event.target.value)}
              />
            </div>
          </div>

          <div className="eln-field">
            <label htmlFor="eln-pub-summary">Factual observation (service/access gap only)</label>
            <textarea
              id="eln-pub-summary"
              rows={3}
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              placeholder="Example: Temporary fodder camp notice was not posted at the block office board on this date."
            />
          </div>

          <button type="submit" className="eln-btn eln-btn--primary">
            Save redacted unverified draft
          </button>

          {feedback && (
            <p className="eln-inline-info" role="status" aria-live="polite">
              {feedback}
            </p>
          )}
        </form>

        {view.publicReportDrafts.length > 0 && (
          <ul className="eln-list" aria-label="Local unverified public report drafts">
            {view.publicReportDrafts.map((draft) => (
              <li key={draft.id} className="eln-card eln-item">
                <div className="eln-badges">
                  <span className="eln-badge eln-badge--report">
                    Unverified Local Draft · Not Official
                  </span>
                  <span className="eln-badge">{draft.categoryLabel}</span>
                </div>
                <p className="eln-item-summary">
                  <strong>{draft.district}</strong> ({draft.dateObserved}): {draft.summary}
                </p>
                {draft.redactionCount > 0 && (
                  <p className="eln-muted">
                    Redacted before storage: {draft.redactionCategories.join(', ')}.
                  </p>
                )}
                {draft.safetyCheck.flagged && (
                  <p className="eln-inline-warn">{draft.safetyCheck.guidance}</p>
                )}
                <button
                  type="button"
                  className="eln-btn eln-btn--sm"
                  onClick={() => onRemovePublicReport(draft.id)}
                >
                  Delete draft
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ReliefAndFodderPanel({ view, onUpdateInput }) {
  return (
    <div className="eln-stack">
      <div className="eln-card">
        <div className="eln-row-between">
          <h2>Hazard Relief Instructions &amp; Public Fodder Support</h2>
          <div className="eln-field eln-field--compact">
            <label htmlFor="eln-inst-hazard">Filter hazard</label>
            <select
              id="eln-inst-hazard"
              value={view.input.hazard}
              onChange={(event) => onUpdateInput({ hazard: event.target.value })}
            >
              {HAZARD_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="eln-muted">
          Administrative coordination steps only — intentionally excludes medical diagnoses,
          drug dosages, and physical animal-handling directions.
        </p>
      </div>

      {view.activeInstructions.map((block) => (
        <section key={block.id} className="eln-card" aria-labelledby={`eln-haz-${block.id}`}>
          <h3 id={`eln-haz-${block.id}`}>{block.title}</h3>
          <div className="eln-alert eln-alert--danger" role="note">
            <strong>Safety boundary:</strong> {block.safetyBoundary}
          </div>
          <ol className="eln-ordered-list">
            {block.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}

      <section className="eln-card" aria-labelledby="eln-fodder-support-heading">
        <h2 id="eln-fodder-support-heading">
          Public Fodder Support: Emergency Relief vs. Development Schemes
        </h2>
        <div className="eln-alert eln-alert--info" role="note">
          <strong>Do not mix these two channels:</strong> Emergency cattle camps and fodder
          transport depend on active State/District calamity orders (SDRF/DDMA). NLM Feed &amp;
          Fodder machinery support is a bank-linked entrepreneurship scheme (no stand-alone
          household chaff-cutter subsidy), while individual chaff cutters fall under SMAM.
        </div>

        <ul className="eln-list">
          {view.fodderContacts.map((item) => (
            <li key={item.id} className="eln-subcard">
              <div className="eln-badges">
                <span className={item.layer === 'archived_official' ? 'eln-badge eln-badge--warn' : 'eln-badge eln-badge--official'}>
                  {item.layer === 'archived_official' ? 'Historical Example Only' : 'Official Scheme / Portal'}
                </span>
                <span className={statusBadgeClass(item.verificationStatus)}>
                  {VERIFICATION_STATUS_MAP[item.verificationStatus]?.label || item.verificationStatus}
                </span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.coverageNote}</p>
              <TimestampLine
                publicationDate={item.publicationDate}
                lastVerifiedDate={item.lastVerifiedDate}
                freshness={item.freshness}
              />
              <OfficialLink url={item.officialUrl} label="Open official fodder source ↗" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ClaimsAndDocsPanel({
  view,
  checkedDocIds,
  onToggleDoc,
  privateDrafts,
  onAddPrivateDraft,
  onRemovePrivateDraft,
}) {
  const checklist = computeChecklistSummary(checkedDocIds);
  const [pathwayId, setPathwayId] = useState(CLAIM_PATHWAYS[0].id);
  const [district, setDistrict] = useState(view.input.districtQuery || '');
  const [animalCategory, setAnimalCategory] = useState('Large milch animal (cow / buffalo)');
  const [dateObserved, setDateObserved] = useState(view.referenceDate);
  const [referenceCode, setReferenceCode] = useState('');
  const [note, setNote] = useState('');
  const [draftMsg, setDraftMsg] = useState('');

  const handleSavePrep = (event) => {
    event.preventDefault();
    const entry = createPrivateLossPrepDraft({
      stateCode: view.input.stateCode,
      district,
      pathwayId,
      animalCategory,
      dateObserved,
      referenceCode,
      note,
      referenceDate: view.referenceDate,
    });
    onAddPrivateDraft(entry);
    setReferenceCode('');
    setNote('');
    const parts = [
      `Saved memory-only loss-prep note (masked reference: ${entry.maskedReference}).`,
    ];
    if (entry.redactionCount > 0) {
      parts.push(`Redacted ${entry.redactionCount} sensitive item(s): ${entry.redactionCategories.join(', ')}.`);
    }
    if (entry.safetyCheck.flagged) {
      parts.push(entry.safetyCheck.guidance);
    }
    setDraftMsg(parts.join(' '));
  };

  return (
    <div className="eln-stack">
      <div className="eln-card">
        <div className="eln-row-between">
          <h2>Documentation &amp; Official Claim Pathways</h2>
          <span className="eln-badge eln-badge--ok">
            Checklist: {checklist.completed}/{checklist.total} ({checklist.percent}%)
          </span>
        </div>
        <p className="eln-muted">
          Government disaster relief (SDRF/NDRF), contractual livestock insurance (NLM Appendix
          VI), emergency fodder relief, and disease-zone referrals are separate administrative
          pathways with different documents and authorities.
        </p>
      </div>

      {view.claimPathways.map((pathway) => (
        <section key={pathway.id} className="eln-card" aria-labelledby={`eln-path-${pathway.id}`}>
          <div className="eln-badges">
            <span className={statusBadgeClass(pathway.verificationStatus)}>
              {VERIFICATION_STATUS_MAP[pathway.verificationStatus]?.label || pathway.verificationStatus}
            </span>
            <span className="eln-badge">Last verified: {pathway.lastVerifiedDate}</span>
          </div>
          <h3 id={`eln-path-${pathway.id}`}>{pathway.title}</h3>
          <p className="eln-muted">
            <strong>Authority:</strong> {pathway.authority}
          </p>
          <p className="eln-alert eln-alert--warn" role="note">
            <strong>Pathway boundary:</strong> {pathway.separationWarning}
          </p>
          <p>{pathway.summary}</p>
          {pathway.conflictNote && (
            <p className="eln-inline-warn">
              <strong>Conflict / gap disclosure:</strong> {pathway.conflictNote}
            </p>
          )}

          <h4>Process stages</h4>
          <ol className="eln-ordered-list">
            {pathway.stages.map((stage) => (
              <li key={stage}>{stage}</li>
            ))}
          </ol>

          <h4>Document readiness checklist</h4>
          <ul className="eln-check-list">
            {pathway.documents.map((doc) => {
              const checked = checkedDocIds.includes(doc.id);
              return (
                <li key={doc.id}>
                  <label className="eln-check-item">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(doc.id)}
                    />
                    <span>
                      <strong>{doc.label}</strong>
                      <span className="eln-check-hint">{doc.fallbackNote}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <h4>Official sources</h4>
          <ul className="eln-source-list">
            {pathway.sources.map((src) => (
              <li key={src.url}>
                <OfficialLink url={src.url} label={`${src.label} ↗`} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="eln-card" aria-labelledby="eln-private-log-heading">
        <h3 id="eln-private-log-heading">
          Private Farmer Loss-Prep &amp; Reference Log (Memory-Only — Never Saved to Storage)
        </h3>
        <form className="eln-form" onSubmit={handleSavePrep}>
          <div className="eln-filter-grid">
            <div className="eln-field">
              <label htmlFor="eln-prep-pathway">Claim / referral pathway</label>
              <select
                id="eln-prep-pathway"
                value={pathwayId}
                onChange={(event) => setPathwayId(event.target.value)}
              >
                {CLAIM_PATHWAYS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="eln-field">
              <label htmlFor="eln-prep-district">District / village label</label>
              <input
                id="eln-prep-district"
                type="text"
                value={district}
                onChange={(event) => setDistrict(event.target.value)}
                placeholder="No exact GPS or street address"
              />
            </div>

            <div className="eln-field">
              <label htmlFor="eln-prep-animal">Animal category</label>
              <input
                id="eln-prep-animal"
                type="text"
                value={animalCategory}
                onChange={(event) => setAnimalCategory(event.target.value)}
              />
            </div>

            <div className="eln-field">
              <label htmlFor="eln-prep-date">Incident / filing date</label>
              <input
                id="eln-prep-date"
                type="date"
                value={dateObserved}
                onChange={(event) => setDateObserved(event.target.value)}
              />
            </div>

            <div className="eln-field">
              <label htmlFor="eln-prep-ref">Optional reference (auto-masked to last 4)</label>
              <input
                id="eln-prep-ref"
                type="text"
                value={referenceCode}
                onChange={(event) => setReferenceCode(event.target.value)}
                placeholder="e.g. ACK20269876"
              />
            </div>
          </div>

          <div className="eln-field">
            <label htmlFor="eln-prep-note">Private prep note (PII auto-redacted)</label>
            <textarea
              id="eln-prep-note"
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Do not enter Aadhaar, bank/UPI details, OTPs, or phone numbers."
            />
          </div>

          <button type="submit" className="eln-btn eln-btn--primary">
            Add memory-only prep note
          </button>

          {draftMsg && (
            <p className="eln-inline-info" role="status" aria-live="polite">
              {draftMsg}
            </p>
          )}
        </form>

        {privateDrafts.length > 0 && (
          <ul className="eln-list" aria-label="Memory-only private loss preparation entries">
            {privateDrafts.map((entry) => (
              <li key={entry.id} className="eln-subcard">
                <div className="eln-badges">
                  <span className="eln-badge eln-badge--info">Private Memory-Only Draft</span>
                  <span className="eln-badge">Ref: {entry.maskedReference}</span>
                </div>
                <p>
                  <strong>{entry.pathwayTitle}</strong> · {entry.district} ({entry.dateObserved}) ·{' '}
                  {entry.animalCategory}
                </p>
                {entry.note && <p>{entry.note}</p>}
                <button
                  type="button"
                  className="eln-btn eln-btn--sm"
                  onClick={() => onRemovePrivateDraft(entry.id)}
                >
                  Remove entry
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function PrivacyAndCorrectionsPanel({
  view,
  lowBandwidthMode,
  onToggleLowBandwidth,
  consentToStoreLocally,
  onToggleConsent,
  storageNotice,
  onClearAllData,
  checkedDocIds,
  privateDrafts,
  correctionTarget,
  onAnnounce,
}) {
  const [recordId, setRecordId] = useState(correctionTarget?.id || 'contact-dahd-national');
  const [recordTitle, setRecordTitle] = useState(
    correctionTarget?.title || 'Department of Animal Husbandry and Dairying (DAHD)',
  );
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [observedDate, setObservedDate] = useState(view.referenceDate);
  const [officialUrl, setOfficialUrl] = useState('');
  const [details, setDetails] = useState('');
  const [correctionDraft, setCorrectionDraft] = useState(null);

  const packetText = buildLowBandwidthPacketText({ view, checkedDocIds, privateDrafts });

  const handleCopyPacket = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(packetText);
        onAnnounce('Offline plain-text packet copied to clipboard.');
      } else {
        onAnnounce('Clipboard unavailable. Use Download .txt instead.');
      }
    } catch {
      onAnnounce('Could not copy automatically. Use Download .txt instead.');
    }
  };

  const handleDownloadPacket = () => {
    triggerDownload('livestock-emergency-navigator.txt', packetText, 'text/plain;charset=utf-8');
    onAnnounce('Downloaded compact plain-text offline packet.');
  };

  const handleGenerateCorrection = (event) => {
    event.preventDefault();
    const draft = createCorrectionDraft({
      recordId,
      recordTitle,
      issueType,
      observedDate,
      officialUrl,
      details,
      referenceDate: view.referenceDate,
    });
    setCorrectionDraft(draft);
    onAnnounce('Generated redacted source-correction draft locally.');
  };

  return (
    <div className="eln-stack">
      <section className="eln-card" aria-labelledby="eln-lowbw-heading">
        <h2 id="eln-lowbw-heading">Low-Bandwidth &amp; Offline Plain-Text Access</h2>
        <p className="eln-muted">
          No images, charts, or third-party trackers are loaded. Enable compact plain-text mode for
          slow mobile networks, or download a small `.txt` packet (~3–6 KB) for offline reading.
        </p>
        <div className="eln-toolbar">
          <label className="eln-check-inline">
            <input
              type="checkbox"
              checked={lowBandwidthMode}
              onChange={(event) => onToggleLowBandwidth(event.target.checked)}
            />
            Compact low-bandwidth plain-text layout
          </label>
          <button type="button" className="eln-btn eln-btn--primary" onClick={handleCopyPacket}>
            Copy offline text
          </button>
          <button type="button" className="eln-btn" onClick={handleDownloadPacket}>
            Download .txt packet
          </button>
          <button
            type="button"
            className="eln-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print summary
          </button>
        </div>
        <details className="eln-details">
          <summary>Preview compact offline text packet ({packetText.length} characters)</summary>
          <pre className="eln-pre">{packetText}</pre>
        </details>
      </section>

      <section className="eln-card" aria-labelledby="eln-privacy-controls-heading">
        <h2 id="eln-privacy-controls-heading">Privacy &amp; Local Storage Controls</h2>
        <p>
          <strong>Default mode is memory-only.</strong> Nothing is transmitted to any backend server.
          If you opt in below, only allowlisted non-sensitive settings are stored in your browser:
          state/hazard/category filters, low-bandwidth preference, and document checklist ticks.
          Free-text reports, private loss-prep notes, masked references, and correction drafts are{' '}
          <strong>never</strong> persisted to `localStorage`.
        </p>

        <div className="eln-toolbar">
          <label className="eln-check-inline">
            <input
              type="checkbox"
              checked={consentToStoreLocally}
              onChange={(event) => onToggleConsent(event.target.checked)}
            />
            Opt in to save non-sensitive filters &amp; checklist locally on this device
          </label>
          <button type="button" className="eln-btn eln-btn--danger" onClick={onClearAllData}>
            Clear all local data
          </button>
        </div>

        {storageNotice && (
          <p className="eln-inline-info" role="status" aria-live="polite">
            {storageNotice}
          </p>
        )}
      </section>

      <section className="eln-card" aria-labelledby="eln-correction-heading">
        <h2 id="eln-correction-heading">Prepare a Redacted Source-Correction Draft</h2>
        <p className="eln-muted">
          Spot a broken official link, outdated helpline, or missing district order? Generate a
          redacted local draft (`isPublicView: false`) with no personal identifiers before filing it
          with maintainers.
        </p>

        <form className="eln-form" onSubmit={handleGenerateCorrection}>
          <div className="eln-filter-grid">
            <div className="eln-field">
              <label htmlFor="eln-cor-id">Record ID</label>
              <input
                id="eln-cor-id"
                type="text"
                value={recordId}
                onChange={(event) => setRecordId(event.target.value)}
              />
            </div>

            <div className="eln-field">
              <label htmlFor="eln-cor-title">Record title</label>
              <input
                id="eln-cor-title"
                type="text"
                value={recordTitle}
                onChange={(event) => setRecordTitle(event.target.value)}
              />
            </div>

            <div className="eln-field">
              <label htmlFor="eln-cor-issue">Issue type</label>
              <select
                id="eln-cor-issue"
                value={issueType}
                onChange={(event) => setIssueType(event.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="eln-field">
              <label htmlFor="eln-cor-date">Observed date</label>
              <input
                id="eln-cor-date"
                type="date"
                value={observedDate}
                onChange={(event) => setObservedDate(event.target.value)}
              />
            </div>
          </div>

          <div className="eln-field">
            <label htmlFor="eln-cor-url">Allowlisted official HTTPS URL (optional)</label>
            <input
              id="eln-cor-url"
              type="url"
              value={officialUrl}
              onChange={(event) => setOfficialUrl(event.target.value)}
              placeholder="https://dahd.gov.in/..."
            />
          </div>

          <div className="eln-field">
            <label htmlFor="eln-cor-details">What changed (no personal details)</label>
            <textarea
              id="eln-cor-details"
              rows={3}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
            />
          </div>

          <button type="submit" className="eln-btn eln-btn--primary">
            Generate redacted draft
          </button>
        </form>

        {correctionDraft && (
          <div className="eln-subcard" role="status" aria-live="polite">
            <div className="eln-badges">
              <span className="eln-badge eln-badge--info">Local Draft · isPublicView: false</span>
              {correctionDraft.urlStatus === 'rejected' && (
                <span className="eln-badge eln-badge--danger">Unofficial/Invalid URL rejected</span>
              )}
            </div>
            {correctionDraft.urlMessage && (
              <p className="eln-muted">{correctionDraft.urlMessage}</p>
            )}
            <pre className="eln-pre">{JSON.stringify(correctionDraft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
