import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  CONCERN_DOMAINS,
  EVIDENCE_VERIFICATION_STATUSES,
  NOTICE_EVENT_TYPES,
  RECORD_CATEGORIES,
  SAMPLE_CRZ_NOTICES,
} from './catalog';
import { scanSensitiveInput } from './privacy';
import {
  clearNoticeWorkspaceState,
  loadNoticeWorkspaceState,
  saveNoticeWorkspaceState,
} from './storage';
import {
  addEvidenceIndexItem,
  buildRedactedCommentPacket,
  createDraftVersion,
  detectDuplicateProjectNames,
  isDraftStaleAgainstNotice,
  organizeConcernsByDomain,
  resolveNoticeState,
  validateConcernEntry,
} from './trackerEngine';
import { CRZ_LANGUAGES, getCrzCopy } from './translations';
import './crzNoticeTracker.css';

const TAB_KEYS = ['overview', 'updates', 'concerns', 'draft'];

function createEmptyWorkspace() {
  return {
    concerns: [],
    evidenceIndex: [],
    versions: [],
    editor: {
      label: 'Initial community comment',
      summary: '',
      requestedAction: '',
      privateNotes: '',
      collectiveLabel: '',
      includeCollectiveLabel: false,
      privacyMode: 'private',
    },
  };
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function CrzNoticeTracker() {
  const [language, setLanguage] = useState('en');
  const [selectedNoticeId, setSelectedNoticeId] = useState(SAMPLE_CRZ_NOTICES[0].id);
  const [activeTab, setActiveTab] = useState('overview');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [workspaceByNotice, setWorkspaceByNotice] = useState(() => {
    const initial = {};
    for (const notice of SAMPLE_CRZ_NOTICES) {
      const loaded = loadNoticeWorkspaceState(notice.id);
      initial[notice.id] = loaded.state || createEmptyWorkspace();
    }
    return initial;
  });

  // Concern builder form
  const [concernDomain, setConcernDomain] = useState('access');
  const [concernDocId, setConcernDocId] = useState('');
  const [concernObs, setConcernObs] = useState('');
  const [concernReq, setConcernReq] = useState('');
  const [concernFeedback, setConcernFeedback] = useState('');

  // Evidence index form
  const [evTitle, setEvTitle] = useState('');
  const [evDomain, setEvDomain] = useState('access');
  const [evDocId, setEvDocId] = useState('');
  const [evRef, setEvRef] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evStatus, setEvStatus] = useState('unverified');
  const [evPrivacy, setEvPrivacy] = useState('private');
  const [evFeedback, setEvFeedback] = useState('');

  // Draft feedback & status announcement
  const [draftFeedback, setDraftFeedback] = useState('');
  const [storageNotice, setStorageNotice] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const copy = useMemo(() => getCrzCopy(language), [language]);

  const resolvedNotices = useMemo(
    () => SAMPLE_CRZ_NOTICES.map((n) => resolveNoticeState(n, CATALOG_REFERENCE_DATE)),
    [],
  );

  const duplicatesMap = useMemo(() => detectDuplicateProjectNames(SAMPLE_CRZ_NOTICES), []);

  const currentNotice = useMemo(
    () => resolvedNotices.find((n) => n.id === selectedNoticeId) || resolvedNotices[0],
    [resolvedNotices, selectedNoticeId],
  );

  const duplicateSiblings = duplicatesMap.get(currentNotice.id) || [];
  const workspace = workspaceByNotice[currentNotice.id] || createEmptyWorkspace();

  useEffect(() => {
    const res = saveNoticeWorkspaceState(currentNotice.id, workspace);
    setStorageNotice(
      res.storageMode === 'localStorage'
        ? 'Private workspace saved locally in browser storage for this docket.'
        : 'Private workspace kept in session memory.',
    );
  }, [currentNotice.id, workspace]);

  function updateCurrentWorkspace(updater) {
    setWorkspaceByNotice((prev) => {
      const existing = prev[currentNotice.id] || createEmptyWorkspace();
      const next = typeof updater === 'function' ? updater(existing) : { ...existing, ...updater };
      return { ...prev, [currentNotice.id]: next };
    });
  }

  function handleSelectNotice(nextId) {
    setSelectedNoticeId(nextId);
    setCategoryFilter('all');
    setConcernDocId('');
    setEvDocId('');
    setConcernFeedback('');
    setEvFeedback('');
    setDraftFeedback('');
    setAnnouncement(`Switched to docket ${nextId}`);
  }

  function handleTabKeyDown(event, index) {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  }

  const filteredDocuments = useMemo(() => {
    if (categoryFilter === 'all') return currentNotice.documents;
    return currentNotice.documents.filter((doc) => doc.category === categoryFilter);
  }, [currentNotice.documents, categoryFilter]);

  const groupedConcerns = useMemo(
    () => organizeConcernsByDomain(workspace.concerns),
    [workspace.concerns],
  );

  const latestVersion = workspace.versions.at(-1) || null;
  const piiScan = useMemo(() => {
    const combined = [
      workspace.editor.summary,
      workspace.editor.requestedAction,
      workspace.editor.collectiveLabel,
    ].join('\n');
    return scanSensitiveInput(combined);
  }, [workspace.editor]);

  function handleAddConcern(event) {
    event.preventDefault();
    const res = validateConcernEntry(
      {
        domain: concernDomain,
        observation: concernObs,
        requestedAction: concernReq,
        linkedDocumentId: concernDocId,
      },
      currentNotice.documents,
    );
    if (!res.ok) {
      setConcernFeedback(res.error);
      return;
    }
    updateCurrentWorkspace((prev) => ({
      ...prev,
      concerns: [...prev.concerns, res.normalized],
    }));
    setConcernObs('');
    setConcernReq('');
    setConcernFeedback(res.warning || 'Concern added and grounded to selected domain.');
    setAnnouncement('Added coastal concern entry.');
  }

  function handleRemoveConcern(concernId) {
    updateCurrentWorkspace((prev) => ({
      ...prev,
      concerns: prev.concerns.filter((item) => item.id !== concernId),
    }));
  }

  function handleAddEvidence(event) {
    event.preventDefault();
    const res = addEvidenceIndexItem(workspace.evidenceIndex, {
      title: evTitle,
      domain: evDomain,
      linkedDocumentId: evDocId,
      pageOrSheetRef: evRef,
      observedDate: evDate,
      verificationStatus: evStatus,
      privacyLevel: evPrivacy,
    });
    if (!res.ok) {
      setEvFeedback(res.error);
      return;
    }
    updateCurrentWorkspace((prev) => ({
      ...prev,
      evidenceIndex: res.index,
    }));
    setEvTitle('');
    setEvRef('');
    setEvDate('');
    setEvFeedback('Evidence item indexed for review.');
    setAnnouncement('Added evidence index item.');
  }

  function handleRemoveEvidence(evidenceId) {
    updateCurrentWorkspace((prev) => ({
      ...prev,
      evidenceIndex: prev.evidenceIndex.filter((item) => item.id !== evidenceId),
    }));
  }

  function handleSaveDraftVersion(event) {
    event.preventDefault();
    const res = createDraftVersion(
      workspace.versions,
      {
        ...workspace.editor,
        concerns: workspace.concerns,
        linkedEvidenceIds: workspace.evidenceIndex.map((e) => e.id),
      },
      currentNotice,
    );
    if (!res.ok) {
      setDraftFeedback(res.error);
      return;
    }
    updateCurrentWorkspace((prev) => ({
      ...prev,
      versions: res.versions,
    }));
    setDraftFeedback(`Saved ${res.latestVersion.versionId} (${res.latestVersion.privacyMode}).`);
    setAnnouncement(`Saved draft ${res.latestVersion.versionId}.`);
  }

  function handleRestoreDraftVersion(version) {
    updateCurrentWorkspace((prev) => ({
      ...prev,
      concerns: version.concerns || prev.concerns,
      editor: {
        ...prev.editor,
        label: version.label,
        summary: version.summary,
        requestedAction: version.requestedAction,
        privateNotes: version.privateNotes || '',
        collectiveLabel: version.collectiveLabel || '',
        privacyMode: version.privacyMode || 'private',
      },
    }));
    setDraftFeedback(`Loaded ${version.versionId} into editor.`);
  }

  function handleExportPublicPacket(format) {
    const activeDraft = latestVersion || {
      versionId: 'working-draft',
      ...workspace.editor,
      concerns: workspace.concerns,
    };
    const packet = buildRedactedCommentPacket(currentNotice, activeDraft, workspace.evidenceIndex, {
      includeCollectiveLabel: Boolean(workspace.editor.includeCollectiveLabel),
    });
    if (format === 'json') {
      triggerDownload(
        `${currentNotice.id}-comment-packet.json`,
        JSON.stringify(packet.jsonPayload, null, 2),
        'application/json',
      );
      setDraftFeedback('Downloaded redacted public comment packet (JSON). Private notes and PII excluded.');
    } else {
      triggerDownload(
        `${currentNotice.id}-comment-packet.txt`,
        packet.textOutput,
        'text/plain;charset=utf-8',
      );
      setDraftFeedback('Downloaded redacted public comment packet (TXT). Private notes and PII excluded.');
    }
  }

  function handleSavePrivateBackup() {
    const payload = {
      schema: 'crz-private-backup-v1',
      noticeId: currentNotice.id,
      docketNumber: currentNotice.docketNumber,
      noticeVersionStamp: currentNotice.noticeVersionStamp,
      savedAt: new Date().toISOString(),
      workspace,
    };
    triggerDownload(
      `${currentNotice.id}-private-backup.json`,
      JSON.stringify(payload, null, 2),
      'application/json',
    );
    setDraftFeedback('Saved private local JSON backup (for your device only).');
  }

  async function handleRestorePrivateBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 65536 || !/\.json$/i.test(file.name)) {
        throw new Error('Invalid file');
      }
      const parsed = JSON.parse(await file.text());
      if (parsed.schema !== 'crz-private-backup-v1' || parsed.noticeId !== currentNotice.id) {
        setDraftFeedback('Backup belongs to a different docket or schema. Current draft unchanged.');
        return;
      }
      updateCurrentWorkspace(parsed.workspace || createEmptyWorkspace());
      const changed =
        parsed.noticeVersionStamp && parsed.noticeVersionStamp !== currentNotice.noticeVersionStamp;
      setDraftFeedback(
        changed
          ? 'Private backup restored, but official notice changed since backup. Re-check documents and deadlines.'
          : 'Private backup restored for this docket.',
      );
    } catch {
      setDraftFeedback('Could not restore backup file. Current draft unchanged.');
    }
  }

  function handleResetWorkspace() {
    clearNoticeWorkspaceState(currentNotice.id);
    updateCurrentWorkspace(createEmptyWorkspace());
    setDraftFeedback('Cleared local draft and evidence index for this docket.');
  }

  return (
    <div className="section crz-tracker">
      <div className="container">
        <nav aria-label="Breadcrumb">
          <Link to="/learn" className="crz-back-link">
            ← {copy.backToLearn}
          </Link>
        </nav>

        <header className="crz-header">
          <p className="crz-kicker">{copy.kicker}</p>
          <h1>{copy.title}</h1>
          <p className="crz-lead">{copy.subtitle}</p>
        </header>

        <div className="crz-toolbar">
          <label className="crz-field">
            <span>{copy.noticeSelectorLabel}</span>
            <select
              id="crz-notice-select"
              value={currentNotice.id}
              onChange={(e) => handleSelectNotice(e.target.value)}
            >
              {resolvedNotices.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.projectName} · [{n.docketNumber}] · {n.affectedLocality}
                </option>
              ))}
            </select>
          </label>

          <label className="crz-field crz-field--compact">
            <span>{copy.languageLabel}</span>
            <select
              id="crz-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {CRZ_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} ({lang.label})
                </option>
              ))}
            </select>
          </label>
        </div>

        <section className="crz-callout crz-callout--non-inference" aria-label={copy.nonInferenceTitle}>
          <h2>{copy.nonInferenceTitle}</h2>
          <p>{copy.nonInferenceBody}</p>
          <p className="crz-meta-inline">
            Approval status: <strong>{currentNotice.nonInference.approvalStatus}</strong> · Legal status:{' '}
            <strong>{currentNotice.nonInference.legalStatus}</strong>
          </p>
        </section>

        {duplicateSiblings.length > 0 && (
          <section className="crz-callout crz-callout--duplicate" aria-label={copy.duplicateWarningTitle}>
            <h2>{copy.duplicateWarningTitle}</h2>
            <p>{copy.duplicateWarningBody}</p>
            <ul>
              {duplicateSiblings.map((sib) => (
                <li key={sib.id}>
                  Separate docket: <strong>{sib.docketNumber}</strong> ({sib.affectedLocality})
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="crz-callout crz-callout--privacy" aria-label="Contributor privacy">
          <p>{copy.privacyBanner}</p>
          <p className="crz-storage-status" role="status">
            {storageNotice}
          </p>
        </section>

        <section className="crz-meta-card" aria-label="Notice provenance and deadline metadata">
          <div className="crz-meta-head">
            <div>
              <h2>{currentNotice.projectName}</h2>
              <p className="crz-subtitle">{currentNotice.projectSubtitle}</p>
            </div>
            <span className={`crz-freshness crz-freshness--${currentNotice.verificationFreshness}`}>
              Verification: {currentNotice.verificationFreshness}
            </span>
          </div>

          <dl className="crz-dl">
            <div>
              <dt>{copy.metaLabels.authority}</dt>
              <dd>{currentNotice.authority}</dd>
            </div>
            <div>
              <dt>{copy.metaLabels.jurisdiction}</dt>
              <dd>{currentNotice.jurisdiction}</dd>
            </div>
            <div>
              <dt>{copy.metaLabels.locality}</dt>
              <dd>{currentNotice.affectedLocality}</dd>
            </div>
            <div>
              <dt>{copy.metaLabels.publicationDate}</dt>
              <dd>{currentNotice.publicationDate}</dd>
            </div>
            <div>
              <dt>{copy.metaLabels.effectiveDeadline}</dt>
              <dd>
                <strong>{currentNotice.commentWindowResolved.effectiveDeadline || 'Unknown'}</strong>
                {currentNotice.commentWindowResolved.wasExtended && (
                  <span className="crz-badge crz-badge--extended">
                    Extended from {currentNotice.commentWindowResolved.originalDeadline}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{copy.metaLabels.deadlineSource}</dt>
              <dd>{currentNotice.commentWindowResolved.deadlineSource}</dd>
            </div>
            <div>
              <dt>{copy.metaLabels.lastVerification}</dt>
              <dd>{currentNotice.lastVerifiedAt}</dd>
            </div>
            <div>
              <dt>{copy.metaLabels.officialLinks}</dt>
              <dd>
                {currentNotice.portalUrlCheck.valid ? (
                  <a
                    href={currentNotice.portalUrlCheck.normalizedUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {currentNotice.docketNumber} Official Portal ↗
                  </a>
                ) : (
                  <span>Unverified portal link ({currentNotice.portalUrlCheck.status})</span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        <div role="tablist" aria-label="CRZ tracker sections" className="crz-tabs">
          {TAB_KEYS.map((key, idx) => (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`crz-tab-${key}`}
              role="tab"
              type="button"
              aria-selected={activeTab === key}
              aria-controls={`crz-panel-${key}`}
              tabIndex={activeTab === key ? 0 : -1}
              className={`crz-tab ${activeTab === key ? 'crz-tab--active' : ''}`}
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {copy.tabs[key]}
            </button>
          ))}
        </div>

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>

        {activeTab === 'overview' && (
          <section id="crz-panel-overview" role="tabpanel" aria-labelledby="crz-tab-overview" className="crz-panel">
            <article className="crz-summary-box">
              <h3>{copy.plainSummaryHeading}</h3>
              <p>{currentNotice.plainSummary?.[language] || currentNotice.plainSummary?.en}</p>
              <p className="crz-note">
                Claimed zone: {currentNotice.crzClassificationClaimed}. Channel:{' '}
                {currentNotice.commentWindowResolved.submissionChannel}.
              </p>
            </article>

            <div className="crz-category-counts" aria-label="Record distinction summary">
              {Object.values(RECORD_CATEGORIES).map((cat) => (
                <div key={cat.id} className={`crz-count-pill crz-cat--${cat.id}`}>
                  <span aria-hidden="true">{cat.symbol}</span>{' '}
                  <strong>{cat.label}</strong>: {currentNotice.categoryCounts[cat.id] || 0}
                </div>
              ))}
            </div>

            <div className="crz-section-head">
              <h3>{copy.recordsHeading}</h3>
              <label className="crz-field crz-field--compact">
                <span>{copy.recordsFilterLabel}</span>
                <select
                  id="crz-category-filter"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">{copy.allCategories}</option>
                  {Object.values(RECORD_CATEGORIES).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <nav aria-label="Accessible document jump navigation" className="crz-doc-nav">
              {filteredDocuments.map((doc) => (
                <a key={doc.id} href={`#doc-card-${doc.id}`}>
                  {doc.categoryInfo.symbol} {doc.title}
                </a>
              ))}
            </nav>

            <div className="crz-doc-list">
              {filteredDocuments.map((doc) => (
                <article
                  key={doc.id}
                  id={`doc-card-${doc.id}`}
                  className={`crz-doc-card crz-doc--${doc.status}`}
                >
                  <div className="crz-doc-top">
                    <span className={`crz-badge crz-cat--${doc.category}`}>
                      <span aria-hidden="true">{doc.categoryInfo.symbol}</span> {doc.categoryInfo.label}
                    </span>
                    <span className={`crz-badge crz-status--${doc.status}`}>{doc.statusLabel}</span>
                    <span className="crz-date">Published {doc.publishedDate}</span>
                    {doc.amendedDate && <span className="crz-date">Amended {doc.amendedDate}</span>}
                  </div>
                  <h4>{doc.title}</h4>
                  <p>{doc.summary}</p>
                  <p className="crz-note">
                    {doc.pageCount} pages · Languages: {(doc.languageSupport || []).join(', ')} ·{' '}
                    {doc.categoryInfo.description}
                  </p>
                  {doc.replacedByTitle && (
                    <p className="crz-replacement-alert">
                      {copy.replacedByLabel}: <strong>{doc.replacedByTitle}</strong>
                    </p>
                  )}
                  {doc.replacesTitle && (
                    <p className="crz-replacement-info">
                      {copy.replacesLabel}: <strong>{doc.replacesTitle}</strong>
                    </p>
                  )}
                  {doc.urlCheck.valid ? (
                    <a href={doc.urlCheck.normalizedUrl} target="_blank" rel="noreferrer noopener">
                      Open official document ↗
                    </a>
                  ) : (
                    <span className="crz-badge crz-badge--warn">
                      Link blocked ({doc.urlCheck.status})
                    </span>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'updates' && (
          <section id="crz-panel-updates" role="tabpanel" aria-labelledby="crz-tab-updates" className="crz-panel">
            <h3>{copy.hearingsHeading}</h3>
            {currentNotice.hasMultipleHearingLocations && (
              <p className="crz-badge crz-badge--extended">
                Multiple active hearing locations scheduled ({currentNotice.activeHearings.length})
              </p>
            )}
            <div className="crz-hearing-grid">
              {currentNotice.hearings.map((hearing) => (
                <article
                  key={hearing.id}
                  className={`crz-hearing-card ${hearing.status === 'rescheduled' ? 'crz-hearing--rescheduled' : ''}`}
                >
                  <div className="crz-doc-top">
                    <span className={`crz-badge crz-status--${hearing.status}`}>
                      {hearing.status === 'rescheduled' ? 'Rescheduled / Superseded' : 'Active Venue'}
                    </span>
                    <span className="crz-date">
                      {hearing.scheduledDate} · {hearing.timeWindow}
                    </span>
                  </div>
                  <h4>{hearing.locationName}</h4>
                  <p>{hearing.address}</p>
                  <p className="crz-note">Accessibility: {hearing.accessibilityNotes}</p>
                </article>
              ))}
            </div>

            <h3>{copy.eventsHeading}</h3>
            <ol className="crz-timeline">
              {currentNotice.events.map((evt) => (
                <li key={evt.id} className={`crz-event crz-event--${evt.type}`}>
                  <div className="crz-doc-top">
                    <span className="crz-badge">{NOTICE_EVENT_TYPES[evt.type] || evt.type}</span>
                    <span className="crz-date">{evt.date}</span>
                    <span className="crz-date">Ref: {evt.sourceRef}</span>
                  </div>
                  <h4>{evt.title}</h4>
                  <p>{evt.details}</p>
                  {evt.extendedDeadline && (
                    <p className="crz-replacement-info">
                      Updated comment deadline: <strong>{evt.extendedDeadline}</strong>
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {activeTab === 'concerns' && (
          <section id="crz-panel-concerns" role="tabpanel" aria-labelledby="crz-tab-concerns" className="crz-panel">
            <h3>{copy.concernsHeading}</h3>
            <form className="crz-form" onSubmit={handleAddConcern}>
              <div className="crz-form-row">
                <label className="crz-field">
                  <span>Concern domain</span>
                  <select
                    id="crz-concern-domain"
                    value={concernDomain}
                    onChange={(e) => setConcernDomain(e.target.value)}
                  >
                    {CONCERN_DOMAINS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="crz-field">
                  <span>Link official document (optional)</span>
                  <select
                    id="crz-concern-doc"
                    value={concernDocId}
                    onChange={(e) => setConcernDocId(e.target.value)}
                  >
                    <option value="">No document linked (citizen observation)</option>
                    {currentNotice.documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title} [{doc.status}]
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="crz-field">
                <span>Observed coastal impact (factual, non-identifying)</span>
                <textarea
                  id="crz-concern-observation"
                  rows={2}
                  value={concernObs}
                  onChange={(e) => setConcernObs(e.target.value)}
                  placeholder="Describe observable shoreline, landing, ecology, safety, or public utility impacts..."
                />
              </label>

              <label className="crz-field">
                <span>Requested authority verification or mitigation</span>
                <textarea
                  id="crz-concern-request"
                  rows={2}
                  value={concernReq}
                  onChange={(e) => setConcernReq(e.target.value)}
                  placeholder="Ask the authority to verify CZMP sheet, preserve access, or assess mitigation..."
                />
              </label>

              <button type="submit" className="crz-btn crz-btn--primary">
                {copy.addConcernBtn}
              </button>
              {concernFeedback && (
                <p className="crz-feedback" role="status">
                  {concernFeedback}
                </p>
              )}
            </form>

            <div className="crz-domain-grid">
              {CONCERN_DOMAINS.map((domain) => (
                <article key={domain.id} className="crz-domain-card">
                  <h4>{domain.label}</h4>
                  <p className="crz-note">{domain.prompt}</p>
                  {(groupedConcerns[domain.id] || []).length === 0 ? (
                    <p className="crz-empty">No concerns recorded in this category yet.</p>
                  ) : (
                    <ul>
                      {groupedConcerns[domain.id].map((item) => (
                        <li key={item.id}>
                          <p>
                            <strong>Observation:</strong> {item.observation}
                          </p>
                          <p>
                            <strong>Request:</strong> {item.requestedAction}
                          </p>
                          <p className="crz-note">
                            Status: {item.verificationStatus}
                            {item.linkedDocumentId ? ` · Doc: ${item.linkedDocumentId}` : ''}
                          </p>
                          <button
                            type="button"
                            className="crz-btn crz-btn--ghost"
                            onClick={() => handleRemoveConcern(item.id)}
                          >
                            Remove concern
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>

            <hr className="crz-divider" />

            <h3>{copy.evidenceHeading}</h3>
            <form className="crz-form" onSubmit={handleAddEvidence}>
              <div className="crz-form-row">
                <label className="crz-field">
                  <span>Evidence title</span>
                  <input
                    id="crz-evidence-title"
                    type="text"
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder="e.g. CZMP Sheet MH-41 high-tide overlap note"
                  />
                </label>
                <label className="crz-field">
                  <span>Sheet / page / dated reference</span>
                  <input
                    id="crz-evidence-ref"
                    type="text"
                    value={evRef}
                    onChange={(e) => setEvRef(e.target.value)}
                    placeholder="e.g. Sheet MH-41, p. 12"
                  />
                </label>
              </div>
              <div className="crz-form-row">
                <label className="crz-field">
                  <span>Concern domain</span>
                  <select value={evDomain} onChange={(e) => setEvDomain(e.target.value)}>
                    {CONCERN_DOMAINS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="crz-field">
                  <span>Linked docket document</span>
                  <select value={evDocId} onChange={(e) => setEvDocId(e.target.value)}>
                    <option value="">External community record</option>
                    {currentNotice.documents.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="crz-field">
                  <span>Observed date (YYYY-MM-DD)</span>
                  <input
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                  />
                </label>
              </div>
              <div className="crz-form-row">
                <label className="crz-field">
                  <span>Verification status</span>
                  <select value={evStatus} onChange={(e) => setEvStatus(e.target.value)}>
                    {Object.entries(EVIDENCE_VERIFICATION_STATUSES).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="crz-field">
                  <span>Visibility in public exports</span>
                  <select
                    id="crz-evidence-privacy"
                    value={evPrivacy}
                    onChange={(e) => setEvPrivacy(e.target.value)}
                  >
                    <option value="private">Private review only (excluded from public export)</option>
                    <option value="redacted_for_hearing">Include redacted reference in hearing packet</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="crz-btn crz-btn--primary">
                {copy.addEvidenceBtn}
              </button>
              {evFeedback && (
                <p className="crz-feedback" role="status">
                  {evFeedback}
                </p>
              )}
            </form>

            {workspace.evidenceIndex.length > 0 && (
              <ul className="crz-evidence-list">
                {workspace.evidenceIndex.map((item) => (
                  <li key={item.id}>
                    <strong>{item.title}</strong> · [{item.domain}] · Ref: {item.pageOrSheetRef} ·{' '}
                    <span>{item.privacyLevel}</span> ·{' '}
                    <span>{EVIDENCE_VERIFICATION_STATUSES[item.verificationStatus]}</span>
                    <button
                      type="button"
                      className="crz-btn crz-btn--ghost"
                      onClick={() => handleRemoveEvidence(item.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'draft' && (
          <section id="crz-panel-draft" role="tabpanel" aria-labelledby="crz-tab-draft" className="crz-panel">
            <h3>{copy.draftHeading}</h3>
            {latestVersion && isDraftStaleAgainstNotice(latestVersion, currentNotice) && (
              <div className="crz-callout crz-callout--duplicate" role="alert">
                {copy.staleDraftAlert}
              </div>
            )}

            <form className="crz-form" onSubmit={handleSaveDraftVersion}>
              <div className="crz-form-row">
                <label className="crz-field">
                  <span>Version label</span>
                  <input
                    id="crz-draft-label"
                    type="text"
                    value={workspace.editor.label}
                    onChange={(e) =>
                      updateCurrentWorkspace((prev) => ({
                        ...prev,
                        editor: { ...prev.editor, label: e.target.value },
                      }))
                    }
                  />
                </label>

                <label className="crz-field">
                  <span>Draft privacy mode</span>
                  <select
                    id="crz-draft-privacy"
                    value={workspace.editor.privacyMode}
                    onChange={(e) =>
                      updateCurrentWorkspace((prev) => ({
                        ...prev,
                        editor: { ...prev.editor, privacyMode: e.target.value },
                      }))
                    }
                  >
                    <option value="private">Private draft (local review only)</option>
                    <option value="shareable_redacted">Ready for redacted community review</option>
                  </select>
                </label>
              </div>

              <label className="crz-field">
                <span>Public comment summary</span>
                <textarea
                  id="crz-draft-summary"
                  rows={3}
                  value={workspace.editor.summary}
                  onChange={(e) =>
                    updateCurrentWorkspace((prev) => ({
                      ...prev,
                      editor: { ...prev.editor, summary: e.target.value },
                    }))
                  }
                  placeholder="Summarize grounded observations for the hearing record without personal names, phone numbers, or IDs..."
                />
              </label>

              <label className="crz-field">
                <span>Requested authority action</span>
                <textarea
                  id="crz-draft-action"
                  rows={2}
                  value={workspace.editor.requestedAction}
                  onChange={(e) =>
                    updateCurrentWorkspace((prev) => ({
                      ...prev,
                      editor: { ...prev.editor, requestedAction: e.target.value },
                    }))
                  }
                />
              </label>

              <label className="crz-field">
                <span>Private notes (never included in public exports)</span>
                <textarea
                  id="crz-draft-private-notes"
                  rows={2}
                  value={workspace.editor.privateNotes}
                  onChange={(e) =>
                    updateCurrentWorkspace((prev) => ({
                      ...prev,
                      editor: { ...prev.editor, privateNotes: e.target.value },
                    }))
                  }
                />
              </label>

              <div className="crz-form-row">
                <label className="crz-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(workspace.editor.includeCollectiveLabel)}
                    onChange={(e) =>
                      updateCurrentWorkspace((prev) => ({
                        ...prev,
                        editor: { ...prev.editor, includeCollectiveLabel: e.target.checked },
                      }))
                    }
                  />
                  <span>Include non-identifying collective label in public export (off = Anonymous)</span>
                </label>

                {workspace.editor.includeCollectiveLabel && (
                  <label className="crz-field">
                    <span>Collective / association label (no personal names or phones)</span>
                    <input
                      id="crz-collective-label"
                      type="text"
                      value={workspace.editor.collectiveLabel}
                      onChange={(e) =>
                        updateCurrentWorkspace((prev) => ({
                          ...prev,
                          editor: { ...prev.editor, collectiveLabel: e.target.value },
                        }))
                      }
                    />
                  </label>
                )}
              </div>

              {piiScan.blocked && (
                <p className="crz-callout crz-callout--duplicate" role="alert">
                  Sensitive identifier detected ({piiScan.categories.join(', ')}). Exports automatically redact personal identifiers to protect contributor identities.
                </p>
              )}

              <div className="crz-actions">
                <button type="submit" className="crz-btn crz-btn--primary">
                  {copy.saveVersionBtn}
                </button>
                <button
                  type="button"
                  className="crz-btn"
                  onClick={() => handleExportPublicPacket('txt')}
                >
                  {copy.exportTxtBtn}
                </button>
                <button
                  type="button"
                  className="crz-btn"
                  onClick={() => handleExportPublicPacket('json')}
                >
                  {copy.exportJsonBtn}
                </button>
                <button type="button" className="crz-btn" onClick={handleSavePrivateBackup}>
                  {copy.exportPrivateBackupBtn}
                </button>
                <label className="crz-btn crz-file-btn">
                  {copy.importPrivateBackupLabel}
                  <input type="file" accept=".json" onChange={handleRestorePrivateBackup} />
                </label>
                <button type="button" className="crz-btn crz-btn--ghost" onClick={handleResetWorkspace}>
                  Clear docket draft
                </button>
              </div>
              {draftFeedback && (
                <p className="crz-feedback" role="status">
                  {draftFeedback}
                </p>
              )}
            </form>

            <h4>Version History ({workspace.versions.length})</h4>
            {workspace.versions.length === 0 ? (
              <p className="crz-empty">No saved draft versions for this docket yet.</p>
            ) : (
              <ol className="crz-version-list">
                {workspace.versions.map((ver) => (
                  <li key={ver.versionId}>
                    <strong>
                      {ver.versionId} · {ver.label}
                    </strong>{' '}
                    · {ver.privacyMode} · {ver.concerns.length} concerns · {ver.createdAt}
                    <button
                      type="button"
                      className="crz-btn crz-btn--ghost"
                      onClick={() => handleRestoreDraftVersion(ver)}
                    >
                      Load into editor
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
