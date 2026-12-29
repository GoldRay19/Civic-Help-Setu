import { useMemo, useState } from 'react';
import {
  COMMENT_TOPIC_LABELS,
  CORRECTION_ISSUE_LABELS,
  DOCUMENT_CHECKLIST,
  ESCALATION_LADDER,
  ILLUSTRATIVE_EDGE_CASES,
  LOCAL_BODY_INFO,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  PROJECT_CATEGORY_INFO,
  REFERENCE_DATE,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildChecklistCsv,
  buildFormattedCommentDraft,
  evaluateFreshness,
  evaluateNoticeReadiness,
  filterOfficialSources,
  getCatalogHealth,
  getChecklistForTrack,
} from './engine.js';
import {
  detectSensitiveFindings,
  maskReferenceCode,
  redactEcSensitiveText,
  safeExternalHref,
} from './privacy.js';
import {
  COMMENT_TOPICS,
  CORRECTION_ISSUE_TYPES,
  validateCommentPrepDraft,
  validateCorrectionReport,
} from './schema.js';
import { GLOSSARY } from './translations.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

function FreshnessPill({ lastVerifiedDate }) {
  const f = evaluateFreshness(lastVerifiedDate, REFERENCE_DATE);
  return (
    <span className={`ecph-pill ecph-pill--${f.tone}`} aria-label={`Source freshness: ${f.label}`}>
      {f.label}
    </span>
  );
}

function ProvenanceMeta({ source }) {
  if (!source) return null;
  const href = safeExternalHref(source.sourceUrl);
  return (
    <ul className="ecph-meta-list">
      <li>
        <strong>Authority:</strong> {source.authority}
      </li>
      <li>
        <strong>Geography:</strong> {source.geography}
      </li>
      <li>
        <strong>Rule version:</strong> {source.ruleVersion}
      </li>
      <li>
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Unverified (confirm live)'}
      </li>
      {href && (
        <li>
          <strong>Official source:</strong>{' '}
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="ecph-link"
          >
            {href}
          </a>
        </li>
      )}
    </ul>
  );
}

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AuthorityFlowPanel({ prefs, onUpdatePrefs, route }) {
  return (
    <section className="ecph-panel" aria-labelledby="ecph-authority-heading">
      <h2 id="ecph-authority-heading">Authority Routing &amp; Decision Points</h2>
      <p className="ecph-lead">
        Select your State/UT, local-body context, and project category to map Central, State/UT,
        District, and Local-Body roles under EIA Notification 2006 (Appendix IV). Unknown values
        stay explicitly marked as unverified.
      </p>

      <div className="ecph-grid ecph-grid--3">
        <div className="ecph-field">
          <label htmlFor="ecph-state">State / Union Territory</label>
          <select
            id="ecph-state"
            className="ecph-select"
            value={prefs.stateId}
            onChange={(e) => onUpdatePrefs({ stateId: e.target.value })}
          >
            {STATE_PROFILES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-local-body">Local-Body Context</label>
          <select
            id="ecph-local-body"
            className="ecph-select"
            value={prefs.localBodyType}
            onChange={(e) => onUpdatePrefs({ localBodyType: e.target.value })}
          >
            {LOCAL_BODY_INFO.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-category">Project Category (Decision Point)</label>
          <select
            id="ecph-category"
            className="ecph-select"
            value={prefs.projectCategory}
            onChange={(e) => onUpdatePrefs({ projectCategory: e.target.value })}
          >
            {PROJECT_CATEGORY_INFO.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="ecph-banner ecph-banner--privacy" role="status">
        <h3>Appraisal &amp; Consultation Guidance</h3>
        <p>
          <strong>Appraisal level:</strong> {route.category.appraisalLevel}.{' '}
          {route.category.consultationNote}
        </p>
        <p>
          <strong>Local language check:</strong> {route.state.localLanguages}.{' '}
          {route.state.pesaNote}
        </p>
      </div>

      {route.decisionNotes.length > 0 && (
        <div className="ecph-banner ecph-banner--disclaimer">
          <h3>Important Checks for Your Selection</h3>
          <ul className="ecph-meta-list">
            {route.decisionNotes.map((note, idx) => (
              <li key={idx}>• {note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="ecph-grid ecph-grid--2" style={{ marginTop: '1rem' }}>
        {route.tiers.map((tier) => (
          <article key={tier.tier} className="ecph-card">
            <div className="ecph-card-head">
              <h3>{tier.heading}</h3>
              {tier.source ? (
                <FreshnessPill lastVerifiedDate={tier.source.lastVerifiedDate} />
              ) : (
                <span className="ecph-pill ecph-pill--warning">Unlisted link</span>
              )}
            </div>
            <p>
              <strong>{tier.authority}</strong>
            </p>
            <p className="ecph-help">{tier.role}</p>
            {tier.missingLinkNote && (
              <p className="ecph-error">{tier.missingLinkNote}</p>
            )}
            <ProvenanceMeta source={tier.source} />
          </article>
        ))}
      </div>
    </section>
  );
}

export function NoticeChecklistPanel({
  prefs,
  onUpdatePrefs,
  checkedDocIds,
  onToggleDoc,
  onAnnounce,
}) {
  const [noticeDate, setNoticeDate] = useState('');
  const [hearingDate, setHearingDate] = useState('');
  const [hasCorrigendum, setHasCorrigendum] = useState('unknown');
  const [hasLocalSummary, setHasLocalSummary] = useState('unknown');
  const [hasVenueAndChannel, setHasVenueAndChannel] = useState('unknown');
  const [hasDraftEiaAccess, setHasDraftEiaAccess] = useState('unknown');

  const checklistItems = useMemo(() => getChecklistForTrack(prefs.trackId), [prefs.trackId]);
  const readiness = useMemo(
    () =>
      evaluateNoticeReadiness({
        noticeDate,
        hearingDate,
        hasCorrigendum,
        hasLocalSummary,
        hasVenueAndChannel,
        hasDraftEiaAccess,
      }),
    [noticeDate, hearingDate, hasCorrigendum, hasLocalSummary, hasVenueAndChannel, hasDraftEiaAccess]
  );

  function handleExportCsv() {
    const csv = buildChecklistCsv(DOCUMENT_CHECKLIST, checkedDocIds);
    downloadTextFile('ec-public-hearing-checklist.csv', csv, 'text/csv;charset=utf-8');
    onAnnounce('Checklist CSV exported with formula-injection protection.');
  }

  return (
    <section className="ecph-panel" aria-labelledby="ecph-docs-heading">
      <h2 id="ecph-docs-heading">Notice Completeness Self-Check &amp; Document Checklist</h2>
      <p className="ecph-lead">
        Cross-check your public hearing notice dates and required access points neutrally. This
        self-check does not determine legal validity.
      </p>

      <h3>1. Notice Self-Check</h3>
      <div className="ecph-grid ecph-grid--3">
        <div className="ecph-field">
          <label htmlFor="ecph-notice-date">Notice publication date (optional)</label>
          <input
            id="ecph-notice-date"
            type="date"
            className="ecph-input"
            value={noticeDate}
            onChange={(e) => setNoticeDate(e.target.value)}
          />
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-hearing-date">Scheduled hearing date (optional)</label>
          <input
            id="ecph-hearing-date"
            type="date"
            className="ecph-input"
            value={hearingDate}
            onChange={(e) => setHearingDate(e.target.value)}
          />
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-corrigendum">Any corrigendum / postponement?</label>
          <select
            id="ecph-corrigendum"
            className="ecph-select"
            value={hasCorrigendum}
            onChange={(e) => setHasCorrigendum(e.target.value)}
          >
            <option value="unknown">Unknown / Not checked yet</option>
            <option value="no">None found</option>
            <option value="yes">Yes — corrigendum issued</option>
          </select>
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-local-summary">Local-language Executive Summary available?</label>
          <select
            id="ecph-local-summary"
            className="ecph-select"
            value={hasLocalSummary}
            onChange={(e) => setHasLocalSummary(e.target.value)}
          >
            <option value="unknown">Unknown / Not checked yet</option>
            <option value="yes">Yes</option>
            <option value="no">No / Missing</option>
          </select>
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-venue-channel">Clear venue &amp; written-comment address/email?</label>
          <select
            id="ecph-venue-channel"
            className="ecph-select"
            value={hasVenueAndChannel}
            onChange={(e) => setHasVenueAndChannel(e.target.value)}
          >
            <option value="unknown">Unknown / Not checked yet</option>
            <option value="yes">Yes</option>
            <option value="no">No / Unclear</option>
          </select>
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-eia-access">Draft EIA / EMP downloadable or at deposit office?</label>
          <select
            id="ecph-eia-access"
            className="ecph-select"
            value={hasDraftEiaAccess}
            onChange={(e) => setHasDraftEiaAccess(e.target.value)}
          >
            <option value="unknown">Unknown / Not checked yet</option>
            <option value="yes">Yes</option>
            <option value="no">No / Broken link or unavailable</option>
          </select>
        </div>
      </div>

      <div className="ecph-card" role="status" aria-live="polite">
        <div className="ecph-card-head">
          <strong>Self-Check Observations</strong>
          {readiness.windowDays !== null && (
            <span className="ecph-pill ecph-pill--neutral">
              Span: {readiness.windowDays} day(s)
            </span>
          )}
        </div>
        <ul className="ecph-meta-list">
          {readiness.flags.map((flag, i) => (
            <li key={i}>
              <span className={`ecph-pill ecph-pill--${flag.tone}`} style={{ marginRight: '0.45rem' }}>
                {flag.tone === 'success' ? 'OK' : flag.tone === 'danger' ? 'Check' : flag.tone === 'warning' ? 'Verify' : 'Unknown'}
              </span>
              {flag.text}
            </li>
          ))}
        </ul>
        <p className="ecph-help" style={{ marginTop: '0.5rem' }}>{readiness.disclaimer}</p>
      </div>

      <h3>2. Document Preparation Checklist</h3>
      <div className="ecph-grid ecph-grid--2" style={{ alignItems: 'end' }}>
        <div className="ecph-field">
          <label htmlFor="ecph-track">Preparation Track</label>
          <select
            id="ecph-track"
            className="ecph-select"
            value={prefs.trackId}
            onChange={(e) => onUpdatePrefs({ trackId: e.target.value })}
          >
            <option value="notice_verification">Verify hearing notice</option>
            <option value="written_comment">Prepare written comment</option>
            <option value="oral_statement">Prepare oral hearing statement</option>
            <option value="corrigendum_postponement">Review corrigendum / postponement</option>
            <option value="minutes_followup">Check minutes &amp; follow-up</option>
            <option value="all">Show all documents</option>
          </select>
        </div>
        <div className="ecph-field">
          <span className="ecph-help">
            Completed locally: {checkedDocIds.length} / {DOCUMENT_CHECKLIST.length}
          </span>
          <button type="button" className="ecph-btn ecph-btn--secondary ecph-no-print" onClick={handleExportCsv}>
            Export Checklist CSV
          </button>
        </div>
      </div>

      <ul className="ecph-list">
        {checklistItems.map((item) => {
          const checked = checkedDocIds.includes(item.id);
          return (
            <li key={item.id}>
              <label className="ecph-checkbox-row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  <br />
                  <span className="ecph-help">{item.why}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function StagesEscalationPanel({ route }) {
  const sourceById = useMemo(() => new Map(OFFICIAL_SOURCES.map((s) => [s.id, s])), []);

  return (
    <section className="ecph-panel" aria-labelledby="ecph-stages-heading">
      <h2 id="ecph-stages-heading">Process Stages, Status Explanations &amp; Safe Escalation</h2>
      <p className="ecph-lead">
        Typical Environmental Clearance workflow stages under EIA Notification 2006 and safe,
        non-emergency escalation channels when documents, notices, or minutes are missing.
      </p>

      <h3>Process Stages</h3>
      <ol className="ecph-list">
        {PROCESS_STAGES.map((stage) => (
          <li key={stage.id} className="ecph-stage">
            <div className="ecph-stage-num">Stage {stage.order}</div>
            <strong>{stage.title}</strong>
            <p className="ecph-help" style={{ margin: '0.2rem 0' }}>
              <strong>Authority:</strong> {stage.authority}
            </p>
            <p style={{ margin: '0.25rem 0', fontSize: '0.9rem' }}>{stage.statusMeaning}</p>
            <p className="ecph-help" style={{ margin: 0 }}>
              <strong>Resident prep:</strong> {stage.residentAction}
            </p>
          </li>
        ))}
      </ol>

      <h3>Safe Escalation Options (Non-Emergency)</h3>
      <div className="ecph-banner ecph-banner--privacy">
        <h3>Safety &amp; Collective Submissions</h3>
        <p>
          This guide is not an emergency dispatch system. If you anticipate local pressure or
          retaliation risks, consider filing factual comments collectively through a registered
          resident association, Gram Sabha resolution, or civil-society group rather than sharing
          personal contact details publicly.
        </p>
      </div>

      <div className="ecph-grid ecph-grid--2">
        {ESCALATION_LADDER.map((item) => {
          const src =
            item.id === 'esc-rti'
              ? route.rtiSource
              : item.sourceId
                ? sourceById.get(item.sourceId) || null
                : null;
          return (
            <article key={item.id} className="ecph-card">
              <div className="ecph-card-head">
                <strong>{item.step}</strong>
                {src && <FreshnessPill lastVerifiedDate={src.lastVerifiedDate} />}
              </div>
              <p className="ecph-help">
                <strong>When:</strong> {item.when}
              </p>
              <p style={{ fontSize: '0.9rem', margin: '0.35rem 0' }}>{item.how}</p>
              <ProvenanceMeta source={src} />
            </article>
          );
        })}
      </div>

      <h3>Plain-Language Glossary</h3>
      <div className="ecph-glossary-grid">
        {GLOSSARY.map((g) => (
          <article key={g.id} className="ecph-card">
            <strong>{g.term}</strong>
            <div className="ecph-help">{g.termHi}</div>
            <p style={{ fontSize: '0.88rem', margin: '0.35rem 0 0' }}>{g.meaning}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function CommentPrepPanel({
  prefs,
  commentDrafts,
  onSaveDraft,
  onDeleteDraft,
  onAnnounce,
}) {
  const [topic, setTopic] = useState('water');
  const [submissionMode, setSubmissionMode] = useState('collective');
  const [documentRef, setDocumentRef] = useState('');
  const [pageOrSection, setPageOrSection] = useState('');
  const [proposalRef, setProposalRef] = useState('');
  const [concern, setConcern] = useState('');
  const [question, setQuestion] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [privacyAck, setPrivacyAck] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [previewText, setPreviewText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const liveFindings = useMemo(
    () =>
      detectSensitiveFindings(`${documentRef} ${concern} ${question} ${evidenceNote}`),
    [documentRef, concern, question, evidenceNote]
  );

  function handleSubmit(e) {
    e.preventDefault();
    const candidate = {
      stateId: prefs.stateId,
      localBodyType: prefs.localBodyType,
      projectCategory: prefs.projectCategory,
      topic,
      submissionMode,
      documentRef,
      pageOrSection,
      proposalRef,
      concern,
      question,
      evidenceNote,
      privacyAck,
    };
    const check = validateCommentPrepDraft(candidate);
    setFieldErrors(check.fieldErrors);
    if (!check.valid) {
      setStatusMessage('');
      onAnnounce('Please fix the highlighted comment preparation fields.');
      return;
    }

    const sanitizedDraft = {
      id: `cmt-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
      stateId: prefs.stateId,
      localBodyType: prefs.localBodyType,
      projectCategory: prefs.projectCategory,
      topic,
      submissionMode,
      documentRef: redactEcSensitiveText(documentRef, { max: 200, multiline: false }),
      pageOrSection: pageOrSection.trim(),
      maskedProposalRef: maskReferenceCode(proposalRef),
      concern: redactEcSensitiveText(concern, { max: 1200, multiline: true }),
      question: redactEcSensitiveText(question, { max: 800, multiline: true }),
      evidenceNote: redactEcSensitiveText(evidenceNote, { max: 600, multiline: true }),
      redactionApplied: liveFindings.length > 0 || Boolean(proposalRef.trim()),
    };

    onSaveDraft(sanitizedDraft);
    const formatted = buildFormattedCommentDraft({
      stateId: prefs.stateId,
      topic,
      submissionMode,
      documentRef: sanitizedDraft.documentRef,
      pageOrSection: sanitizedDraft.pageOrSection,
      proposalRef,
      concern: sanitizedDraft.concern,
      question: sanitizedDraft.question,
      evidenceNote: sanitizedDraft.evidenceNote,
    });
    setPreviewText(formatted);
    setDocumentRef('');
    setPageOrSection('');
    setProposalRef('');
    setConcern('');
    setQuestion('');
    setEvidenceNote('');
    setStatusMessage(
      sanitizedDraft.redactionApplied
        ? 'Draft saved locally with automatic PII/identifier redaction applied.'
        : 'Draft saved locally on this device. Nothing was sent to any government office.'
    );
    onAnnounce('Comment draft saved locally.');
  }

  return (
    <section className="ecph-panel" aria-labelledby="ecph-comment-heading">
      <h2 id="ecph-comment-heading">Privacy-Safe Public Comment Preparation Studio</h2>
      <p className="ecph-lead">
        Structure factual, page-cited comments for oral reading or written submission. Do{' '}
        <strong>not</strong> enter Aadhaar, PAN, phone numbers, emails, bank details, survey/khasra
        numbers, or exact household GPS coordinates.
      </p>

      {liveFindings.length > 0 && (
        <div className="ecph-banner ecph-banner--offline" role="alert">
          <h3>Sensitive Details Detected</h3>
          <p>
            Possible {liveFindings.join(', ')} found in your text. These will be automatically
            redacted before local saving or export. Remove personal details yourself before sending
            anywhere.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="ecph-grid ecph-grid--2">
          <div className="ecph-field">
            <label htmlFor="ecph-cmt-topic">Impact / Procedural Topic</label>
            <select
              id="ecph-cmt-topic"
              className="ecph-select"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            >
              {COMMENT_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {COMMENT_TOPIC_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="ecph-field">
            <label htmlFor="ecph-cmt-mode">Submission Framing</label>
            <select
              id="ecph-cmt-mode"
              className="ecph-select"
              value={submissionMode}
              onChange={(e) => setSubmissionMode(e.target.value)}
            >
              <option value="collective">Collective / community group representation (recommended for safety)</option>
              <option value="individual_minimized">Individual minimized-data draft</option>
            </select>
          </div>
          <div className="ecph-field">
            <label htmlFor="ecph-cmt-doc">Referenced Official Document *</label>
            <input
              id="ecph-cmt-doc"
              className="ecph-input"
              value={documentRef}
              onChange={(e) => setDocumentRef(e.target.value)}
              placeholder="e.g., Draft EIA Report / Executive Summary / Hearing Notice"
              aria-invalid={Boolean(fieldErrors.documentRef)}
              aria-describedby={fieldErrors.documentRef ? 'ecph-cmt-doc-err' : undefined}
            />
            {fieldErrors.documentRef && (
              <span id="ecph-cmt-doc-err" className="ecph-error" role="alert">
                {fieldErrors.documentRef}
              </span>
            )}
          </div>
          <div className="ecph-field">
            <label htmlFor="ecph-cmt-page">Page / Section / Annexure *</label>
            <input
              id="ecph-cmt-page"
              className="ecph-input"
              value={pageOrSection}
              onChange={(e) => setPageOrSection(e.target.value)}
              placeholder="e.g., Ch. 4, p. 112, Annexure III"
              aria-invalid={Boolean(fieldErrors.pageOrSection)}
              aria-describedby={fieldErrors.pageOrSection ? 'ecph-cmt-page-err' : undefined}
            />
            {fieldErrors.pageOrSection && (
              <span id="ecph-cmt-page-err" className="ecph-error" role="alert">
                {fieldErrors.pageOrSection}
              </span>
            )}
          </div>
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-cmt-ref">Proposal / Notice Ref Code (optional — stored masked)</label>
          <input
            id="ecph-cmt-ref"
            className="ecph-input"
            value={proposalRef}
            onChange={(e) => setProposalRef(e.target.value)}
            placeholder="Only the last 4 alphanumeric characters are kept locally"
            aria-invalid={Boolean(fieldErrors.proposalRef)}
          />
          {fieldErrors.proposalRef && (
            <span className="ecph-error" role="alert">{fieldErrors.proposalRef}</span>
          )}
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-cmt-concern">Factual Concern *</label>
          <textarea
            id="ecph-cmt-concern"
            className="ecph-textarea"
            value={concern}
            onChange={(e) => setConcern(e.target.value)}
            placeholder="Cite what the report says or omits, using verifiable local facts without personal identifiers."
            aria-invalid={Boolean(fieldErrors.concern)}
            aria-describedby={fieldErrors.concern ? 'ecph-cmt-concern-err' : undefined}
          />
          {fieldErrors.concern && (
            <span id="ecph-cmt-concern-err" className="ecph-error" role="alert">
              {fieldErrors.concern}
            </span>
          )}
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-cmt-question">Clarifying Question for Hearing Minutes (optional)</label>
          <textarea
            id="ecph-cmt-question"
            className="ecph-textarea"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Specific question you want answered and recorded in the minutes."
          />
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-cmt-evidence">Public-Interest Evidence Note (optional)</label>
          <input
            id="ecph-cmt-evidence"
            className="ecph-input"
            value={evidenceNote}
            onChange={(e) => setEvidenceNote(e.target.value)}
            placeholder="e.g., Public primary school distance map, river monitoring table"
          />
        </div>

        <label className="ecph-checkbox-row">
          <input
            type="checkbox"
            checked={privacyAck}
            onChange={(e) => setPrivacyAck(e.target.checked)}
            aria-invalid={Boolean(fieldErrors.privacyAck)}
          />
          <span>
            I understand this draft stays strictly on this device, is not submitted to any
            government portal, and sensitive identifiers will be auto-redacted.
          </span>
        </label>
        {fieldErrors.privacyAck && (
          <p className="ecph-error" role="alert">{fieldErrors.privacyAck}</p>
        )}

        <div className="ecph-actions ecph-no-print">
          <button type="submit" className="ecph-btn">
            Save Redacted Draft Locally
          </button>
          {previewText && (
            <button
              type="button"
              className="ecph-btn ecph-btn--secondary"
              onClick={() => downloadTextFile('ec-public-hearing-comment-draft.txt', previewText)}
            >
              Download Draft (.txt)
            </button>
          )}
        </div>
      </form>

      {statusMessage && (
        <div className="ecph-banner ecph-banner--privacy" role="status" style={{ marginTop: '0.9rem' }}>
          <p>{statusMessage}</p>
        </div>
      )}

      {previewText && (
        <div>
          <h3>Formatted Draft Preview (Redacted)</h3>
          <pre className="ecph-pre">{previewText}</pre>
        </div>
      )}

      <h3>Locally Saved Drafts ({commentDrafts.length})</h3>
      {commentDrafts.length === 0 ? (
        <EmptyState
          compact
          title="No locally saved comment drafts"
          message="Prepared drafts stay in your browser only and appear here after saving."
        />
      ) : (
        <ul className="ecph-list">
          {commentDrafts.map((d) => (
            <li key={d.id} className="ecph-card">
              <div className="ecph-card-head">
                <strong>{COMMENT_TOPIC_LABELS[d.topic] || d.topic}</strong>
                <span className="ecph-pill ecph-pill--neutral">{d.createdAt}</span>
              </div>
              <p className="ecph-help">
                <strong>Document:</strong> {d.documentRef} ({d.pageOrSection})
                {d.maskedProposalRef ? ` · Ref: ${d.maskedProposalRef}` : ''}
              </p>
              <p style={{ fontSize: '0.9rem', margin: '0.35rem 0' }}>{d.concern}</p>
              {d.question && (
                <p className="ecph-help">
                  <strong>Question:</strong> {d.question}
                </p>
              )}
              <div className="ecph-actions ecph-no-print">
                <button
                  type="button"
                  className="ecph-btn ecph-btn--secondary"
                  onClick={() => onDeleteDraft(d.id)}
                >
                  Delete Draft
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function SourcesQualityPanel() {
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(() => getCatalogHealth(OFFICIAL_SOURCES, REFERENCE_DATE), []);
  const filtered = useMemo(
    () => filterOfficialSources(OFFICIAL_SOURCES, { tier, freshness, query }, REFERENCE_DATE),
    [tier, freshness, query]
  );

  return (
    <section className="ecph-panel" aria-labelledby="ecph-sources-heading">
      <h2 id="ecph-sources-heading">Official Sources, Freshness &amp; Data-Quality Transparency</h2>
      <p className="ecph-lead">
        Official government references are strictly separated from illustrative workflow demos.
        Freshness uses UTC day counts relative to <code>{REFERENCE_DATE}</code> (Fresh ≤ 90d,
        Aging 91–180d, Stale &gt; 180d).
      </p>

      <div className="ecph-topbar-group" style={{ marginBottom: '0.9rem' }}>
        <span className="ecph-pill ecph-pill--neutral">Total official: {health.total}</span>
        <span className="ecph-pill ecph-pill--success">Fresh: {health.fresh}</span>
        <span className="ecph-pill ecph-pill--warning">Aging: {health.aging}</span>
        <span className="ecph-pill ecph-pill--danger">Stale: {health.stale}</span>
        <span className="ecph-pill ecph-pill--warning">Unverified date: {health.unknown}</span>
      </div>

      <div className="ecph-grid ecph-grid--3">
        <div className="ecph-field">
          <label htmlFor="ecph-src-tier">Authority Tier</label>
          <select id="ecph-src-tier" className="ecph-select" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="local_body">Local Body / PESA</option>
          </select>
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-src-fresh">Freshness</label>
          <select
            id="ecph-src-fresh"
            className="ecph-select"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All freshness levels</option>
            <option value="fresh">Fresh (≤ 90 days)</option>
            <option value="aging">Aging (91–180 days)</option>
            <option value="stale">Stale (&gt; 180 days)</option>
            <option value="unknown">Unverified date</option>
          </select>
        </div>
        <div className="ecph-field">
          <label htmlFor="ecph-src-query">Search Official Sources</label>
          <input
            id="ecph-src-query"
            className="ecph-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., PARIVESH, Maharashtra, RTI, NGT"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No matching official sources"
          message="Adjust your tier, freshness, or search filters to view verified sources."
          actionLabel="Reset filters"
          onAction={() => {
            setTier('all');
            setFreshness('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="ecph-grid ecph-grid--2">
          {filtered.map((src) => (
            <article key={src.id} className="ecph-card">
              <div className="ecph-card-head">
                <strong>{src.title}</strong>
                <FreshnessPill lastVerifiedDate={src.lastVerifiedDate} />
              </div>
              <p className="ecph-help">{src.summary}</p>
              <ProvenanceMeta source={src} />
            </article>
          ))}
        </div>
      )}

      <h3>Illustrative Edge-Case Examples (Not Real Notices)</h3>
      <p className="ecph-help">
        These fictional records demonstrate how incomplete, conflicting, unavailable, outdated, and
        superseded hearing notices are surfaced transparently without fabricating government data.
      </p>
      <div className="ecph-grid ecph-grid--2" style={{ marginTop: '0.6rem' }}>
        {ILLUSTRATIVE_EDGE_CASES.map((demo) => (
          <article key={demo.id} className="ecph-card ecph-card--demo">
            <div className="ecph-card-head">
              <strong>{demo.title}</strong>
              <span className="ecph-pill ecph-pill--demo">
                Illustrative Demo · {demo.dataQuality}
              </span>
            </div>
            <p style={{ fontSize: '0.9rem', margin: '0.3rem 0' }}>{demo.summary}</p>
            <p className="ecph-help">
              <strong>Handling rule:</strong> {demo.recommendedAction}
            </p>
            <ul className="ecph-meta-list">
              <li>
                <strong>Geography:</strong> {demo.geography}
              </li>
              <li>
                <strong>Authority:</strong> {demo.authority}
              </li>
              <li>
                <strong>Rule version:</strong> {demo.ruleVersion}
              </li>
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export function CorrectionReportsPanel({
  correctionReports,
  onSaveReport,
  onDeleteReport,
  onAnnounce,
}) {
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [issueType, setIssueType] = useState('broken_link');
  const [description, setDescription] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const check = validateCorrectionReport({ sourceId, issueType, description, evidenceUrl });
    setFieldErrors(check.fieldErrors);
    if (!check.valid) {
      setStatusMessage('');
      onAnnounce('Please fix the highlighted correction report fields.');
      return;
    }

    const report = {
      id: `corr-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
      sourceId,
      issueType,
      description: redactEcSensitiveText(description, { max: 600, multiline: true }),
      evidenceUrl: evidenceUrl.trim(),
    };
    onSaveReport(report);
    setDescription('');
    setEvidenceUrl('');
    setStatusMessage('Correction report drafted locally. Copy or submit it through repository issue tracking — nothing is sent automatically.');
    onAnnounce('Correction report saved locally.');
  }

  return (
    <section className="ecph-panel" aria-labelledby="ecph-corrections-heading">
      <h2 id="ecph-corrections-heading">Correction &amp; Freshness Reporting (Local Drafts)</h2>
      <p className="ecph-lead">
        Spot a broken government link, outdated rule version, conflicting hearing notice, or
        accessibility issue? Prepare a redacted correction draft here. Drafts remain on your device
        until you choose to report them to maintainers.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="ecph-grid ecph-grid--2">
          <div className="ecph-field">
            <label htmlFor="ecph-corr-source">Source Entry</label>
            <select
              id="ecph-corr-source"
              className="ecph-select"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            >
              {OFFICIAL_SOURCES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
          <div className="ecph-field">
            <label htmlFor="ecph-corr-type">Issue Type</label>
            <select
              id="ecph-corr-type"
              className="ecph-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {CORRECTION_ISSUE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-corr-desc">What Needs Review? *</label>
          <textarea
            id="ecph-corr-desc"
            className="ecph-textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the broken link, amended notification, or wrong authority detail (avoid personal data)."
            aria-invalid={Boolean(fieldErrors.description)}
          />
          {fieldErrors.description && (
            <span className="ecph-error" role="alert">{fieldErrors.description}</span>
          )}
        </div>

        <div className="ecph-field">
          <label htmlFor="ecph-corr-url">Official HTTPS Evidence Link (optional)</label>
          <input
            id="ecph-corr-url"
            className="ecph-input"
            type="url"
            value={evidenceUrl}
            onChange={(e) => setEvidenceUrl(e.target.value)}
            placeholder="https://parivesh.nic.in/..."
            aria-invalid={Boolean(fieldErrors.evidenceUrl)}
          />
          {fieldErrors.evidenceUrl && (
            <span className="ecph-error" role="alert">{fieldErrors.evidenceUrl}</span>
          )}
        </div>

        <div className="ecph-actions ecph-no-print">
          <button type="submit" className="ecph-btn">
            Save Correction Draft Locally
          </button>
        </div>
      </form>

      {statusMessage && (
        <div className="ecph-banner ecph-banner--privacy" role="status" style={{ marginTop: '0.9rem' }}>
          <p>{statusMessage}</p>
        </div>
      )}

      <h3>Saved Correction Drafts ({correctionReports.length})</h3>
      {correctionReports.length === 0 ? (
        <EmptyState
          compact
          title="No correction reports saved"
          message="Drafts you create stay local on this device so you can share them cleanly with maintainers."
        />
      ) : (
        <ul className="ecph-list">
          {correctionReports.map((r) => (
            <li key={r.id} className="ecph-card">
              <div className="ecph-card-head">
                <strong>{CORRECTION_ISSUE_LABELS[r.issueType] || r.issueType}</strong>
                <span className="ecph-pill ecph-pill--neutral">{r.createdAt}</span>
              </div>
              <p className="ecph-help">Source ID: {r.sourceId}</p>
              <p style={{ fontSize: '0.9rem', margin: '0.3rem 0' }}>{r.description}</p>
              {r.evidenceUrl && (
                <p className="ecph-help">Official link: {r.evidenceUrl}</p>
              )}
              <div className="ecph-actions ecph-no-print">
                <button
                  type="button"
                  className="ecph-btn ecph-btn--secondary"
                  onClick={() => onDeleteReport(r.id)}
                >
                  Delete Report
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
