import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Info,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { can } from '../../services/accessControl';
import {
  buildFindingContext,
  getRedactionConfidenceDescription,
  getRedactionDataHandlingNotice,
  getRedactionLimitations,
  REDACTION_CATEGORIES,
  REDACTION_POLICY_VERSION,
  redactText,
  scanForSensitiveInformation,
} from './redactionPolicy';
import {
  createPasteIntake,
  getDocumentIntakeLimitations,
  readLocalTextFile,
  validateSourceText,
} from './redactionDocumentIntake';
import {
  createSourceProvenance,
  findSourceVersionConflicts,
  getSourceGovernanceNotice,
  getSourceFreshness,
  SOURCE_RECORD_TYPES,
  createSourceConflictDecision,
} from './redactionSourceRegistry';
import {
  buildAuditEventExport,
  buildRedactionAuditExport,
  canPublishRedactionDraft,
  createCorrectionAppeal,
  createLocalAuditEvent,
  createRedactionDraft,
  getRetentionState,
  REDACTION_RETENTION_HOURS,
  resolveCorrectionAppeal,
  reviewRedactionDraft,
} from './redactionReviewWorkflow';
import {
  createPublicationPackage,
  getPublicationBoundaryNotice,
  PUBLICATION_CHECKLIST,
  validatePublicationReadiness,
} from './redactionPublicationChecklist';
import './CivicGrievanceRedactionAssistant.css';

function Field({ label, children, hint }) {
  return <label className="cgra-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function downloadFile(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function SourceForm({ onSave }) {
  const [portalName, setPortalName] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const [sourceType, setSourceType] = useState('official-portal');
  const [sourceUrl, setSourceUrl] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [effectiveTo, setEffectiveTo] = useState('');
  const [lastVerifiedAt, setLastVerifiedAt] = useState('');
  const [caseReference, setCaseReference] = useState('');
  const [sourceVersion, setSourceVersion] = useState('');
  const [error, setError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const result = createSourceProvenance({
      portalName,
      jurisdiction,
      sourceType,
      sourceUrl,
      effectiveFrom,
      effectiveTo,
      lastVerifiedAt,
      caseReference,
      sourceVersion,
    });
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    onSave(result.source);
    setError('');
  };

  return (
    <form className="cgra-form" onSubmit={submit}>
      <div className="cgra-heading">
        <div>
          <small>Source provenance</small>
          <h3>Add public portal / notice source</h3>
        </div>
      </div>
      <div className="cgra-form-grid">
        <Field label="Portal / issuing authority">
          <input value={portalName} onChange={(event) => setPortalName(event.target.value)} maxLength={140} required/>
        </Field>
        <Field label="Jurisdiction">
          <input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} maxLength={120} required/>
        </Field>
        <Field label="Source type">
          <select value={sourceType} onChange={(event) => setSourceType(event.target.value)}>
            {SOURCE_RECORD_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </Field>
        <Field label="Official source URL">
          <input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://" required/>
        </Field>
        <Field label="Effective from">
          <input type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} required/>
        </Field>
        <Field label="Effective to (optional)">
          <input type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)}/>
        </Field>
        <Field label="Last verified date">
          <input type="date" value={lastVerifiedAt} onChange={(event) => setLastVerifiedAt(event.target.value)} required/>
        </Field>
        <Field label="Public case / notice reference (optional)">
          <input value={caseReference} onChange={(event) => setCaseReference(event.target.value)} maxLength={100}/>
        </Field>
        <Field label="Source version / circular number (optional)">
          <input value={sourceVersion} onChange={(event) => setSourceVersion(event.target.value)} maxLength={60}/>
        </Field>
      </div>
      {error && <p className="cgra-error" role="alert">{error}</p>}
      <button type="submit">Save source provenance</button>
    </form>
  );
}

function FindingCard({ finding, text, allFindings, onToggleSelected, onToggleReviewed }) {
  const context = buildFindingContext(text, finding, 32, allFindings);
  const category = REDACTION_CATEGORIES.find((item) => item.id === finding.category);
  return (
    <article className="cgra-finding">
      <div className="cgra-finding-head">
        <div>
          <strong>{category?.label || finding.category}</strong>
          <span className={'cgra-confidence cgra-confidence--' + finding.confidence}>{finding.confidence} confidence</span>
        </div>
        <small>Characters {finding.start}–{finding.end}</small>
      </div>
      <p className="cgra-masked-value">{finding.maskedValue}</p>
      {context && <p className="cgra-context"><span>{context.before}</span><mark>{context.maskedMatch}</mark><span>{context.after}</span></p>}
      <p className="cgra-explanation">{getRedactionConfidenceDescription(finding.confidence)}</p>
      <div className="cgra-finding-actions">
        <label><input type="checkbox" checked={Boolean(finding.selected)} onChange={() => onToggleSelected(finding.id)}/> Redact this span</label>
        <label><input type="checkbox" checked={Boolean(finding.reviewed)} onChange={() => onToggleReviewed(finding.id)}/> Human-reviewed</label>
      </div>
    </article>
  );
}

export default function CivicGrievanceRedactionAssistant() {
  const { user } = useAuth();
  const canReview = can('grievanceRedaction.review', user);
  const [sourceText, setSourceText] = useState('');
  const [intake, setIntake] = useState(null);
  const [findings, setFindings] = useState([]);
  const [customTerm, setCustomTerm] = useState('');
  const [customTerms, setCustomTerms] = useState([]);
  const [redactedText, setRedactedText] = useState('');
  const [sources, setSources] = useState([]);
  const [activeSourceId, setActiveSourceId] = useState('');
  const [sourceConflictDecisions, setSourceConflictDecisions] = useState([]);
  const [draft, setDraft] = useState(null);
  const [reviewReason, setReviewReason] = useState('');
  const [sourceConflictReason, setSourceConflictReason] = useState('');
  const [correctionCategory, setCorrectionCategory] = useState('missed-private-data');
  const [correctionReason, setCorrectionReason] = useState('');
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [correctionDecisionReason, setCorrectionDecisionReason] = useState('');
  const [manualReviewCompleted, setManualReviewCompleted] = useState(false);
  const [reviewerChecklistCompleted, setReviewerChecklistCompleted] = useState(false);
  const [readiness, setReadiness] = useState(null);
  const [auditEvents, setAuditEvents] = useState([]);
  const [sessionCreatedAt, setSessionCreatedAt] = useState(new Date().toISOString());
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const activeSource = sources.find((item) => item.id === activeSourceId) || null;
  const sourceConflicts = useMemo(() => findSourceVersionConflicts(sources), [sources]);
  const unresolvedConflicts = sourceConflicts.filter((conflict) =>
    !sourceConflictDecisions.some((item) => item.conflictId === conflict.id)
  );
  const selectedCount = findings.filter((item) => item.selected).length;
  const reviewedCount = findings.filter((item) => item.reviewed).length;
  const retention = getRetentionState(sessionCreatedAt);
  const sourceFreshness = activeSource ? getSourceFreshness(activeSource) : null;
  const activeSourceSuperseded = Boolean(activeSource && sourceConflictDecisions.some((decision) => {
    const conflict = sourceConflicts.find((item) => item.id === decision.conflictId);
    if (!conflict) return false;
    if (decision.decision === 'first-source-current') return conflict.secondSourceId === activeSource.id;
    if (decision.decision === 'second-source-current') return conflict.firstSourceId === activeSource.id;
    if (decision.decision === 'both-superseded') return [conflict.firstSourceId, conflict.secondSourceId].includes(activeSource.id);
    return false;
  }));

  const logEvent = (action, details = {}) => {
    setAuditEvents((current) => [
      ...current,
      createLocalAuditEvent(action, {
        actor: user ? 'Authenticated user' : 'Guest session',
        findingCount: details.findingCount ?? selectedCount,
        categories: details.categories || [],
        sourceId: details.sourceId || activeSourceId || null,
      }),
    ]);
  };

  const importTextFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const result = await readLocalTextFile(file);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSourceText(result.text);
    setIntake(result.intake);
    setFindings([]);
    setRedactedText('');
    setDraft(null);
    setReadiness(null);
    setError('');
    setNotice('Text imported locally. It was not uploaded or stored.');
    logEvent('text-file-imported', { findingCount: 0 });
  };

  const normalizePastedText = (value) => {
    const result = createPasteIntake(value);
    if (!result.ok) {
      setSourceText(value);
      setIntake(null);
      setError(result.error);
      return;
    }
    setSourceText(result.text);
    setIntake(result.intake);
    setFindings([]);
    setRedactedText('');
    setDraft(null);
    setReadiness(null);
    setError('');
  };

  const runScan = () => {
    const validatedText = validateSourceText(sourceText);
    if (!validatedText.ok) {
      setError(validatedText.error);
      return;
    }
    const next = scanForSensitiveInformation(validatedText.text, customTerms);
    setFindings(next);
    setRedactedText('');
    setDraft(null);
    setReadiness(null);
    setManualReviewCompleted(false);
    setReviewerChecklistCompleted(false);
    setError('');
    setNotice(next.length + ' possible sensitive span(s) detected. Review every match and inspect the complete text.');
    logEvent('deterministic-scan-completed', {
      findingCount: next.length,
      categories: [...new Set(next.map((item) => item.category))],
    });
  };

  const addCustomTerm = (event) => {
    event.preventDefault();
    const value = customTerm.trim();
    if (!value) {
      setError('Enter a name, address fragment or other term to redact manually.');
      return;
    }
    if (value.length > 120) {
      setError('Manual terms must be 120 characters or fewer.');
      return;
    }
    const nextTerms = [...new Set([...customTerms, value])];
    setCustomTerms(nextTerms);
    setCustomTerm('');
    if (sourceText) setFindings(scanForSensitiveInformation(sourceText, nextTerms));
    setRedactedText('');
    setDraft(null);
    setError('');
    setNotice('Manual term added. Run the scan again and review all resulting matches.');
  };

  const toggleFinding = (id, field) => {
    setFindings((current) => current.map((item) =>
      item.id === id ? { ...item, [field]: !item[field] } : item
    ));
    setRedactedText('');
    setDraft(null);
    setReadiness(null);
  };

  const applyRedactions = () => {
    const result = redactText(sourceText, findings);
    if (!result.ok) {
      setError(result.errors.join(' '));
      return;
    }
    setRedactedText(result.text);
    setDraft(null);
    setReadiness(null);
    setError('');
    setNotice(result.appliedCount + ' selected span(s) redacted. Inspect the full output and run a second scan.');
    logEvent('redactions-applied', { findingCount: result.appliedCount, categories: result.categories });
  };

  const saveSource = (source) => {
    setSources((current) => [source, ...current]);
    setActiveSourceId(source.id);
    setDraft(null);
    setReadiness(null);
    setNotice('Source provenance added. Verify the URL, authority and effective period before relying on it.');
    logEvent('source-provenance-added', { sourceId: source.id });
  };

  const resolveSourceConflict = (conflict, decision) => {
    if (!canReview) {
      setError('Only an administrator can resolve source-version conflicts.');
      return;
    }
    const result = createSourceConflictDecision(conflict, decision, sourceConflictReason);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setSourceConflictDecisions((current) => [...current, result.decision]);
    setSourceConflictReason('');
    setError('');
    setNotice('Source conflict decision recorded with reviewer identity and reason.');
    logEvent('source-conflict-resolved', { sourceId: conflict.firstSourceId });
  };

  const submitForReview = () => {
    if (!activeSource) {
      setError('Add and select an official source provenance record first.');
      return;
    }
    if (!redactedText.trim()) {
      setError('Apply redactions before requesting human review.');
      return;
    }
    const result = createRedactionDraft({
      sourceId: activeSource.id,
      redactedText,
      findings: findings.filter((item) => item.selected),
      policyVersion: REDACTION_POLICY_VERSION,
      submitter: user ? 'Authenticated user' : 'Guest session',
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDraft(result.draft);
    setCorrectionRequests([]);
    setReadiness(null);
    setError('');
    setNotice('Draft queued for human review. It has not been published or submitted to the portal.');
    logEvent('redaction-draft-submitted-for-review', { findingCount: selectedCount });
  };

  const makeReviewDecision = (decision) => {
    if (!draft) return;
    const result = reviewRedactionDraft(draft, decision, reviewReason);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDraft(result.draft);
    setReviewReason('');
    setReadiness(null);
    setError('');
    setNotice(decision === 'approved-for-publication'
      ? 'Draft approved for publication preparation only. It has not been published.'
      : 'Review decision recorded. The draft remains unpublished.');
    logEvent('human-review-' + decision, { findingCount: draft.redactionSummary.total });
  };

  const submitCorrectionRequest = (event) => {
    event.preventDefault();
    const result = createCorrectionAppeal(draft, { category: correctionCategory, reason: correctionReason });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = [...correctionRequests, result.appeal];
    setCorrectionRequests(next);
    setDraft((current) => current ? { ...current, correctionRequests: next, status: decision === 'accepted' ? 'needs-correction' : current.status, publicationStatus: decision === 'accepted' ? 'not-published' : current.publicationStatus } : current);
    setCorrectionReason('');
    setNotice('Correction request submitted for human review.');
    logEvent('correction-request-submitted', { findingCount: 0 });
  };

  const resolveCorrection = (appeal, decision) => {
    const result = resolveCorrectionAppeal(appeal, decision, correctionDecisionReason);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const next = correctionRequests.map((item) => item.id === appeal.id ? result.appeal : item);
    setCorrectionRequests(next);
    setDraft((current) => current ? { ...current, correctionRequests: next } : current);
    setCorrectionDecisionReason('');
    setNotice('Correction appeal decision recorded with an audit entry.');
    logEvent('correction-appeal-' + decision, { findingCount: 0 });
  };

  const checkPublicationReadiness = () => {
    const result = validatePublicationReadiness({
      draft,
      source: activeSource,
      redactedText,
      manualReviewCompleted,
      reviewerChecklistCompleted,
      unresolvedSourceConflicts: unresolvedConflicts.length,
      sourceSuperseded: activeSourceSuperseded,
      unreviewedFindings: findings.filter((item) => item.selected && !item.reviewed).length,
    });
    setReadiness(result);
    setNotice(result.ready ? 'All checks passed. Prepare the redacted package for the portal operator.' : 'Publication preparation is blocked until the listed checks are completed.');
  };

  const exportRedactedText = () => {
    if (!redactedText || !readiness?.ready) {
      setError('Complete human review, the second scan and publication readiness checks before exporting final redacted text.');
      return;
    }
    downloadFile('redacted-grievance-draft.txt', redactedText);
    logEvent('redacted-text-exported');
  };

  const exportAudit = () => {
    const draftExport = draft && activeSource ? buildRedactionAuditExport(draft, activeSource) : null;
    const eventExport = buildAuditEventExport(auditEvents);
    const sourceRegistry = sources.map((source) => ({
      id: source.id,
      portalName: source.portalName,
      jurisdiction: source.jurisdiction,
      sourceType: source.sourceType,
      sourceUrl: source.sourceUrl,
      effectiveFrom: source.effectiveFrom,
      effectiveTo: source.effectiveTo,
      lastVerifiedAt: source.lastVerifiedAt,
      sourceVersion: source.sourceVersion,
    }));
    const payload = JSON.stringify({
      draftAudit: draftExport?.export || null,
      sessionAudit: eventExport,
      sourceRegistry,
      sourceConflictDecisions: sourceConflictDecisions.map((item) => ({
        conflictId: item.conflictId,
        decision: item.decision,
        reason: item.reason,
        actor: item.actor,
        decidedAt: item.decidedAt,
        status: item.status,
      })),
    }, null, 2);
    downloadFile('redaction-audit-export.json', payload, 'application/json;charset=utf-8');
  };

  const exportPublicationPackage = () => {
    const result = createPublicationPackage({
      draft,
      source: activeSource,
      selectedDate: new Date().toISOString().slice(0, 10),
      redactedText,
      manualReviewCompleted,
      reviewerChecklistCompleted,
      unresolvedSourceConflicts: unresolvedConflicts.length,
      sourceSuperseded: activeSourceSuperseded,
      unreviewedFindings: findings.filter((item) => item.selected && !item.reviewed).length,
    });
    if (!result.ok) {
      setReadiness(result.readiness);
      setError(result.readiness.issues.join(' '));
      return;
    }
    downloadFile('approved-redacted-publication-package.json', JSON.stringify(result.package, null, 2), 'application/json;charset=utf-8');
    setNotice('Prepared package exported. The portal operator must complete the actual publication.');
    logEvent('publication-package-exported');
  };

  const resetWorkspace = () => {
    setSourceText('');
    setIntake(null);
    setFindings([]);
    setCustomTerms([]);
    setCustomTerm('');
    setRedactedText('');
    setSources([]);
    setActiveSourceId('');
    setSourceConflictDecisions([]);
    setSourceConflictReason('');
    setReviewReason('');
    setCorrectionReason('');
    setCorrectionDecisionReason('');
    setDraft(null);
    setCorrectionRequests([]);
    setAuditEvents([]);
    setManualReviewCompleted(false);
    setReviewerChecklistCompleted(false);
    setReadiness(null);
    setSessionCreatedAt(new Date().toISOString());
    setNotice('Session cleared. Source text and detected values were removed from page memory.');
    setError('');
  };


  useEffect(() => {
    const expireSession = () => {
      const age = Date.now() - Date.parse(sessionCreatedAt);
      if (!Number.isFinite(age) || age < REDACTION_RETENTION_HOURS * 3600000) return;
      setSourceText('');
      setIntake(null);
      setFindings([]);
      setCustomTerms([]);
      setCustomTerm('');
      setRedactedText('');
      setSources([]);
      setActiveSourceId('');
      setSourceConflictDecisions([]);
      setDraft(null);
      setCorrectionRequests([]);
      setAuditEvents([]);
      setManualReviewCompleted(false);
      setReviewerChecklistCompleted(false);
      setReadiness(null);
      setSessionCreatedAt(new Date().toISOString());
      setNotice('The 24-hour session retention period elapsed. In-memory source and detection data were cleared.');
      setError('');
    };
    const interval = window.setInterval(expireSession, 60 * 1000);
    return () => window.clearInterval(interval);
  }, [sessionCreatedAt]);

  return (
    <main className="cgra-page">
      <header className="cgra-hero">
        <small>NSOC26 · Public transparency and privacy</small>
        <h1>Civic Grievance Redaction Assistant</h1>
        <p>Inspect complaint text for personal identifiers, prepare a redacted draft and require human approval before publication.</p>
        <div className="cgra-critical-notice">
          <LockKeyhole size={19} aria-hidden="true"/>
          <span>This is a local, deterministic text scanner — not an AI NER or OCR service. Source text is not uploaded. A human must inspect every redaction and the complete output.</span>
        </div>
      </header>

      <section className="cgra-panel" aria-labelledby="cgra-intake-title">
        <div className="cgra-heading">
          <div><small>Step 1 · Private intake</small><h2 id="cgra-intake-title">Paste or import grievance text</h2></div>
          <FileText size={23} aria-hidden="true"/>
        </div>
        <p className="cgra-privacy-note">{getRedactionDataHandlingNotice()}</p>
        <Field label="Source text (max 200,000 characters)">
          <textarea
            className="cgra-source-text"
            value={sourceText}
            onChange={(event) => normalizePastedText(event.target.value)}
            maxLength={200000}
            rows={10}
            placeholder="Paste public grievance text here. Do not paste restricted documents or details you are not authorized to process."
          />
        </Field>
        <div className="cgra-intake-actions">
          <label className="cgra-file-label">Import .txt file<input type="file" accept=".txt,text/plain" onChange={importTextFile}/></label>
          <button type="button" onClick={runScan}><RefreshCw size={15} aria-hidden="true"/> Scan text locally</button>
          <button type="button" className="cgra-secondary" onClick={resetWorkspace}>Clear session</button>
        </div>
        {intake && <p className="cgra-muted">Intake: {intake.sourceType} · {intake.characterCount.toLocaleString()} characters · no upload performed</p>}
        <details className="cgra-details"><summary>Supported input and limitations</summary><ul>{getDocumentIntakeLimitations().map((item) => <li key={item}>{item}</li>)}</ul></details>
      </section>

      <section className="cgra-panel" aria-labelledby="cgra-detection-title">
        <div className="cgra-heading">
          <div><small>Step 2 · Explainable detection</small><h2 id="cgra-detection-title">Review detected identifiers</h2></div>
          <span className="cgra-count">{findings.length} finding(s)</span>
        </div>
        <form className="cgra-custom-term" onSubmit={addCustomTerm}>
          <Field label="Add a name, address fragment or custom term to redact manually">
            <input value={customTerm} onChange={(event) => setCustomTerm(event.target.value)} maxLength={120} placeholder="Example: a named person or a street fragment"/>
          </Field>
          <button type="submit">Add manual term</button>
        </form>
        {customTerms.length > 0 && <p className="cgra-muted">Manual terms: {customTerms.length} · {customTerms.map((item) => '••••').join(', ')}</p>}
        {findings.length > 0 ? (
          <>
            <div className="cgra-selection-summary">
              <span>{selectedCount} selected for redaction</span>
              <span>{reviewedCount} marked human-reviewed</span>
              <button type="button" className="cgra-secondary" onClick={() => setFindings((current) => current.map((item) => ({ ...item, selected: true })))}>Select all</button>
              <button type="button" className="cgra-secondary" onClick={() => setFindings((current) => current.map((item) => ({ ...item, selected: false })))}>Clear selection</button>
            </div>
            <div className="cgra-finding-list">
              {findings.map((finding) => (
                <FindingCard
                  key={finding.id}
                  finding={finding}
                  text={sourceText}
                  allFindings={findings}
                  onToggleSelected={(id) => toggleFinding(id, 'selected')}
                  onToggleReviewed={(id) => toggleFinding(id, 'reviewed')}
                />
              ))}
            </div>
            <button type="button" onClick={applyRedactions}>Apply selected redactions</button>
          </>
        ) : (
          <p className="cgra-empty">No findings yet. Paste or import text, then run the local scan. No-match does not mean the text is safe to publish.</p>
        )}
      </section>

      <section className="cgra-panel" aria-labelledby="cgra-output-title">
        <div className="cgra-heading">
          <div><small>Step 3 · Redacted output</small><h2 id="cgra-output-title">Inspect the complete redacted text</h2></div>
          <ShieldCheck size={23} aria-hidden="true"/>
        </div>
        <Field label="Redacted output">
          <textarea className="cgra-output-text" value={redactedText} onChange={(event) => { setRedactedText(event.target.value); setDraft(null); setReadiness(null); }} rows={10} placeholder="Apply selected redactions to generate the output."/>
        </Field>
        <div className="cgra-actions">
          <button type="button" className="cgra-secondary" onClick={exportRedactedText} disabled={!readiness?.ready}>Download approved redacted text</button>
          <button type="button" className="cgra-secondary" onClick={() => setRedactedText('')}>Clear output</button>
        </div>
        {redactedText && <p className="cgra-muted">Original text is not modified. Output is a separate draft and remains unpublished.</p>}
      </section>

      <section className="cgra-panel" aria-labelledby="cgra-source-title">
        <div className="cgra-heading">
          <div><small>Step 4 · Provenance and effective dates</small><h2 id="cgra-source-title">Portal and source registry</h2></div>
          <Info size={23} aria-hidden="true"/>
        </div>
        <p className="cgra-muted">Every draft must be linked to a public source, jurisdiction and effective period. {getSourceGovernanceNotice()}</p>
        <SourceForm onSave={saveSource}/>
        {sources.length > 0 && <div className="cgra-source-list">
          <Field label="Active source record">
            <select value={activeSourceId} onChange={(event) => { setActiveSourceId(event.target.value); setDraft(null); setReadiness(null); }}>
              {sources.map((source) => <option key={source.id} value={source.id}>{source.portalName} · {source.jurisdiction} · {source.sourceVersion || 'version not stated'}</option>)}
            </select>
          </Field>
          {activeSource && <div className="cgra-source-summary">
            <strong>{activeSource.portalName}</strong>
            <span>{activeSource.jurisdiction}</span>
            <span>{sourceFreshness?.label}</span>
            <a href={activeSource.sourceUrl} target="_blank" rel="noreferrer">Open source</a>
          </div>}
        </div>}
        {sourceConflicts.length > 0 && <div className="cgra-conflicts">
          <h3>Overlapping source-version conflicts</h3>
          {sourceConflicts.map((conflict) => {
            const resolved = sourceConflictDecisions.find((item) => item.conflictId === conflict.id);
            return <article key={conflict.id}>
              <strong>{conflict.portalName} · {conflict.jurisdiction}</strong>
              <p>{resolved ? 'Decision: ' + resolved.decision + ' — ' + resolved.reason : 'Conflicting versions overlap in effective dates. A reviewer must identify the controlling source.'}</p>
              {!resolved && canReview && <Field label="Source conflict decision reason"><input value={sourceConflictReason} onChange={(event) => setSourceConflictReason(event.target.value)} maxLength={500}/></Field>}
              {!resolved && canReview && <div className="cgra-actions">
                <button type="button" onClick={() => resolveSourceConflict(conflict, 'first-source-current')}>First source current</button>
                <button type="button" className="cgra-secondary" onClick={() => resolveSourceConflict(conflict, 'second-source-current')}>Second source current</button>
                <button type="button" className="cgra-secondary" onClick={() => resolveSourceConflict(conflict, 'both-superseded')}>Both superseded</button>
              </div>}
            </article>;
          })}
        </div>}
      </section>

      <section className="cgra-panel" aria-labelledby="cgra-review-title">
        <div className="cgra-heading">
          <div><small>Step 5 · Human approval workflow</small><h2 id="cgra-review-title">Submit for review and approval</h2></div>
          <UserCheck size={23} aria-hidden="true"/>
        </div>
        <div className="cgra-review-checks">
          <label><input type="checkbox" checked={manualReviewCompleted} onChange={(event) => setManualReviewCompleted(event.target.checked)}/> I inspected the complete redacted text for missed identifiers and contextual clues.</label>
          <label><input type="checkbox" checked={reviewerChecklistCompleted} onChange={(event) => setReviewerChecklistCompleted(event.target.checked)}/> I completed the pre-publication checklist and confirmed the source provenance.</label>
        </div>
        <p className="cgra-muted">{reviewedCount} of {findings.length} detected findings marked human-reviewed. Selected but unreviewed findings block publication preparation.</p>
        <button type="button" onClick={submitForReview} disabled={!redactedText || !activeSource}>Create review draft</button>
        {draft && <div className="cgra-draft-status">
          <strong>Draft status: {draft.status}</strong>
          <p>Revision {draft.revision} · {draft.redactionSummary.total} redaction(s) · {draft.publicationStatus}</p>
          <p>Submitter: {draft.submitter} · {new Date(draft.submittedAt).toLocaleString()}</p>
          {draft.reviewHistory.map((item, index) => <article key={item.reviewedAt + index}><strong>{item.decision}</strong><p>{item.reviewer} · {item.reason}</p></article>)}
        </div>}
        {draft && canReview && <div className="cgra-admin-review">
          <h3>Administrator review</h3>
          <Field label="Review reason (required)">
            <textarea value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} maxLength={800} rows={2}/>
          </Field>
          <div className="cgra-actions">
            <button type="button" onClick={() => makeReviewDecision('approved-for-publication')}>Approve for publication preparation</button>
            <button type="button" className="cgra-secondary" onClick={() => makeReviewDecision('needs-correction')}>Request correction</button>
            <button type="button" className="cgra-danger" onClick={() => makeReviewDecision('rejected')}>Reject draft</button>
          </div>
        </div>}
        {draft && <form className="cgra-form" onSubmit={submitCorrectionRequest}>
          <h3>Correction / appeal path</h3>
          <Field label="Correction category">
            <select value={correctionCategory} onChange={(event) => setCorrectionCategory(event.target.value)}>
              <option value="missed-private-data">Missed private information</option>
              <option value="over-redaction">Over-redaction / public-interest text removed</option>
              <option value="source-correction">Source / effective-date correction</option>
              <option value="other">Other correction</option>
            </select>
          </Field>
          <Field label="Correction reason (max 500 characters)">
            <textarea value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} maxLength={500} rows={2} required/>
          </Field>
          <button type="submit">Submit correction request</button>
        </form>}
        {correctionRequests.length > 0 && <div className="cgra-corrections">
          <h3>Correction requests</h3>
          {correctionRequests.map((appeal) => <article key={appeal.id}>
            <strong>{appeal.category} · {appeal.status}</strong>
            <p>{appeal.reason}</p>
            {canReview && appeal.status === 'pending-review' && <div className="cgra-actions">
              <button type="button" onClick={() => resolveCorrection(appeal, 'accepted')}>Accept</button>
              <button type="button" className="cgra-secondary" onClick={() => resolveCorrection(appeal, 'declined')}>Decline</button>
              <button type="button" className="cgra-secondary" onClick={() => resolveCorrection(appeal, 'more-information-needed')}>More information needed</button>
            </div>}
          </article>)}
          {canReview && <Field label="Correction decision reason"><input value={correctionDecisionReason} onChange={(event) => setCorrectionDecisionReason(event.target.value)} maxLength={500}/></Field>}
        </div>}
      </section>

      <section className="cgra-panel" aria-labelledby="cgra-publish-title">
        <div className="cgra-heading">
          <div><small>Step 6 · Publication readiness</small><h2 id="cgra-publish-title">Second scan and export</h2></div>
          <ClipboardCheck size={23} aria-hidden="true"/>
        </div>
        <p className="cgra-muted">The redacted output is scanned again for residual supported patterns. Passing this check is not a guarantee that all personal data has been removed.</p>
        <ol className="cgra-checklist">{PUBLICATION_CHECKLIST.map((item) => <li key={item}>{item}</li>)}</ol>
        <p className="cgra-muted">{getPublicationBoundaryNotice()}</p>
        <button type="button" onClick={checkPublicationReadiness} disabled={!draft || !redactedText}>Check publication readiness</button>
        {readiness && <div className={readiness.ready ? 'cgra-readiness cgra-readiness--ready' : 'cgra-readiness'}>
          <strong>{readiness.status}</strong>
          {readiness.issues.length > 0 ? <ul>{readiness.issues.map((item) => <li key={item}>{item}</li>)}</ul> : <p>Source dates, human review, reviewer checklist, source conflicts and second scan passed.</p>}
          <p>Residual patterns: {readiness.residualScan.count}</p>
        </div>}
        <div className="cgra-actions">
          <button type="button" className="cgra-secondary" onClick={exportAudit}><Download size={15} aria-hidden="true"/> Export audit metadata</button>
          <button type="button" onClick={exportPublicationPackage} disabled={!readiness?.ready}>Export approved publication package</button>
        </div>
      </section>

      <section className="cgra-panel">
        <div className="cgra-heading"><div><small>Retention and governance</small><h2>Session lifecycle and limitations</h2></div><LockKeyhole size={23} aria-hidden="true"/></div>
        <p className="cgra-retention">{retention.label}. Session created {new Date(sessionCreatedAt).toLocaleString()}; configured retention window: {REDACTION_RETENTION_HOURS} hours.</p>
        <ul className="cgra-limitations">{getRedactionLimitations().map((item) => <li key={item}>{item}</li>)}</ul>
        <p className="cgra-muted">This feature does not determine whether a grievance allegation is true, does not make legal conclusions and does not publish anything to an external portal.</p>
        <button type="button" className="cgra-secondary" onClick={resetWorkspace}>Clear all session data</button>
      </section>

      {error && <p className="cgra-error" role="alert">{error}</p>}
      {notice && <p className="cgra-success" role="status" aria-live="polite">{notice}</p>}
      <footer className="cgra-footer">
        <ShieldCheck size={18} aria-hidden="true"/>
        <p>Admin review is role-gated in the client. Browser-only storage and permissions are not server-side security; a production transparency portal must enforce access control and retention on its backend.</p>
      </footer>
    </main>
  );
}
