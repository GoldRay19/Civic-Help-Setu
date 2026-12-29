import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBLE_FORMAT_OPTIONS,
  GUIDE_META,
} from './catalog.js';
import {
  buildPrivacySafeDraft,
  evaluateSourceFreshness,
  exportFollowUpsCsv,
  formatCorrectionIssueDraft,
} from './engine.js';
import { getSafeHttpsUrl, inspectPrivacyRisks, redactStudentAndPersonalData } from './privacy.js';
import {
  ALLOWED_CORRECTION_TYPES,
  ALLOWED_FOLLOW_UP_STAGES,
  validateCorrectionReport,
  validateFollowUpEntry,
} from './schema.js';
import { GLOSSARY } from './translations.js';

const LAYER_LABELS = {
  statutory_policy: 'Statutory Policy',
  board_guideline: 'Board Guideline',
  local_implementation: 'Local Implementation',
};

const STAGE_LABELS = {
  preparing: 'Preparing request',
  submitted_to_school: 'Submitted to school',
  meeting_requested: 'Meeting requested',
  written_response_awaited: 'Written response awaited',
  partial_or_denied: 'Partial / denied',
  escalated_block_district: 'Escalated to BRC / DEO',
  escalated_commission_board: 'Escalated to Board / SCPD / CCPD / NCPCR',
  resolved_locally: 'Resolved locally',
};

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function StatusBadge({ freshness }) {
  const status = freshness?.effectiveStatus || 'missing';
  const symbol =
    status === 'verified'
      ? '✓'
      : status === 'stale'
        ? '◷'
        : status === 'conflicting'
          ? '⚠'
          : '✕';
  return (
    <span className={`sira-badge sira-badge--${status}`}>
      <span aria-hidden="true">{symbol}</span>
      {freshness?.badgeLabel || status}
    </span>
  );
}

export function LayerBadge({ layer }) {
  return (
    <span className="sira-badge sira-badge--layer">
      {LAYER_LABELS[layer] || 'Policy / Local'}
    </span>
  );
}

export function SourceCard({ source, freshness }) {
  const computed = freshness || evaluateSourceFreshness(source);
  const safeUrl = getSafeHttpsUrl(source.url || '');
  return (
    <article className="sira-card" data-source-id={source.id}>
      <div className="sira-card-header">
        <div>
          <h3 style={{ margin: 0 }}>{source.title}</h3>
          <p className="sira-muted" style={{ margin: '0.2rem 0 0' }}>
            {source.authority} · <strong>Jurisdiction:</strong> {source.jurisdiction}
          </p>
        </div>
        <div className="sira-badge-row">
          <StatusBadge freshness={computed} />
          <LayerBadge layer={source.guidanceLayer} />
          {source.dataKind === 'illustrative_edge_case' && (
            <span className="sira-badge sira-badge--edge">Illustrative Edge Case</span>
          )}
          {source.hasLocalAdminOverride && (
            <span className="sira-badge sira-badge--edge">Local Admin Edit</span>
          )}
        </div>
      </div>

      <p style={{ margin: '0.4rem 0' }}>{source.scopeNote}</p>
      <p className="sira-muted" style={{ margin: '0.25rem 0' }}>
        <strong>Last verified:</strong> {source.lastVerifiedDate || 'Not recorded'}
        {source.expiresOn ? ` · Expires: ${source.expiresOn}` : ''}
      </p>
      <p className="sira-muted" style={{ margin: '0.25rem 0' }}>
        <strong>Fees:</strong> {source.feeDetail}
      </p>
      <p className="sira-muted" style={{ margin: '0.25rem 0' }}>
        <strong>Deadlines:</strong> {source.deadlineDetail}
      </p>
      {source.verificationNote && (
        <p className="sira-muted" style={{ margin: '0.25rem 0' }}>
          <strong>Verification note:</strong> {source.verificationNote}
        </p>
      )}
      {computed.warning && (
        <p role="note" style={{ margin: '0.45rem 0', fontWeight: 600, color: '#92400e' }}>
          Disclosure: {computed.warning}
        </p>
      )}
      {safeUrl ? (
        <p style={{ margin: '0.45rem 0 0' }}>
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="sira-btn"
          >
            Open official source ({new URL(safeUrl).hostname})
          </a>
        </p>
      ) : (
        <p className="sira-muted" style={{ margin: '0.45rem 0 0' }}>
          <em>No verified HTTPS link currently listed — do not guess unofficial URLs.</em>
        </p>
      )}
    </article>
  );
}

export function ChecklistMaterialsPanel({ plan, checklistState, onToggleItem }) {
  const doneCount = plan.checklist.filter((item) => Boolean(checklistState[item.id])).length;
  const pct = plan.checklist.length > 0 ? Math.round((doneCount / plan.checklist.length) * 100) : 0;

  return (
    <section className="sira-panel" aria-labelledby="sira-materials-heading">
      <h2 id="sira-materials-heading">Document & Evidence Checklist ({plan.domain.label})</h2>
      <p className="sira-muted">
        Progress: <strong>{doneCount}/{plan.checklist.length} ({pct}%)</strong> · Checklist ticks stay only in your browser. Never upload student medical records here.
      </p>

      <ul className="sira-checklist">
        {plan.checklist.map((item) => (
          <li key={item.id}>
            <label className="sira-check-label">
              <input
                type="checkbox"
                checked={Boolean(checklistState[item.id])}
                onChange={() => onToggleItem(item.id)}
              />
              <span>
                <strong>{item.required ? '[Core] ' : '[Optional] '}</strong>
                {item.item}{' '}
                <LayerBadge layer={item.layer} />
              </span>
            </label>
          </li>
        ))}
      </ul>

      <h3>Accessible Learning Material Options</h3>
      <p className="sira-muted">
        Availability varies by State textbook board, school stock, and digital catalogue. Always confirm live title availability directly on official portals.
      </p>
      <div className="sira-grid">
        {ACCESSIBLE_FORMAT_OPTIONS.map((opt) => (
          <article key={opt.id} className="sira-card">
            <h4 style={{ margin: '0 0 0.25rem' }}>{opt.format}</h4>
            <p className="sira-muted" style={{ margin: '0 0 0.25rem' }}>
              <strong>Typical channel:</strong> {opt.typicalSource}
            </p>
            <p style={{ margin: 0, fontSize: '0.92rem' }}>{opt.note}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function DraftAndFollowUpPanel({
  routingInput,
  followUps,
  onAddFollowUp,
  onDeleteFollowUp,
  onAnnounce,
}) {
  const [requestedAdjustments, setRequestedAdjustments] = useState('');
  const [preferredFormat, setPreferredFormat] = useState('');
  const [officeRole, setOfficeRole] = useState('Principal / Inclusion Coordinator');

  const [entryDate, setEntryDate] = useState(GUIDE_META.referenceDate);
  const [entryStage, setEntryStage] = useState('preparing');
  const [entryOffice, setEntryOffice] = useState('School Principal office');
  const [entrySummary, setEntrySummary] = useState('');
  const [entryNextDate, setEntryNextDate] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [saveMessage, setSaveMessage] = useState('');

  const draftRisk = useMemo(
    () => inspectPrivacyRisks(`${requestedAdjustments}\n${officeRole}`),
    [requestedAdjustments, officeRole],
  );
  const entryRisk = useMemo(
    () => inspectPrivacyRisks(`${entryOffice}\n${entrySummary}`),
    [entryOffice, entrySummary],
  );

  const draftText = useMemo(
    () =>
      buildPrivacySafeDraft({
        ...routingInput,
        requestedAdjustments,
        preferredFormat,
        officeRole,
      }),
    [routingInput, requestedAdjustments, preferredFormat, officeRole],
  );

  function handleAdd(event) {
    event.preventDefault();
    const candidate = {
      date: entryDate,
      stage: entryStage,
      officeContacted: entryOffice,
      summary: entrySummary,
      nextFollowUpDate: entryNextDate,
    };
    const validation = validateFollowUpEntry(candidate);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setSaveMessage('');
      onAnnounce?.('Follow-up entry has validation errors.');
      return;
    }
    setFormErrors([]);
    const newEntry = {
      id: `fu-${Date.now()}`,
      date: entryDate,
      stage: entryStage,
      officeContacted: redactStudentAndPersonalData(entryOffice),
      summary: redactStudentAndPersonalData(entrySummary),
      nextFollowUpDate: entryNextDate,
      stateCode: routingInput.stateCode,
      schoolSystem: routingInput.schoolSystem,
      supportDomain: routingInput.supportDomain,
    };
    onAddFollowUp(newEntry);
    setEntrySummary('');
    setEntryNextDate('');
    const msg = entryRisk.hasRisk
      ? 'Follow-up saved locally with automatic privacy redaction.'
      : 'Follow-up saved locally in your browser.';
    setSaveMessage(msg);
    onAnnounce?.(msg);
  }

  return (
    <section className="sira-panel" aria-labelledby="sira-draft-heading">
      <h2 id="sira-draft-heading">Privacy-Safe Request Draft Builder</h2>
      <p className="sira-muted">
        Describe functional access needs (e.g., “ground-floor classroom, large-print handouts, extra time discussion”) — never enter names, UDID, Aadhaar, or diagnoses.
      </p>

      <div className="sira-grid">
        <div className="sira-field">
          <label htmlFor="sira-office-role">Recipient office role</label>
          <input
            id="sira-office-role"
            type="text"
            value={officeRole}
            onChange={(e) => setOfficeRole(e.target.value)}
            placeholder="Principal / Inclusion Coordinator"
          />
        </div>
        <div className="sira-field">
          <label htmlFor="sira-preferred-format">Preferred accessible format (optional)</label>
          <input
            id="sira-preferred-format"
            type="text"
            value={preferredFormat}
            onChange={(e) => setPreferredFormat(e.target.value)}
            placeholder="e.g. Large print, Braille, DAISY audio"
          />
        </div>
      </div>
      <div className="sira-field" style={{ marginTop: '0.75rem' }}>
        <label htmlFor="sira-adjustments">Functional support requested (auto-redacted in preview)</label>
        <textarea
          id="sira-adjustments"
          value={requestedAdjustments}
          onChange={(e) => setRequestedAdjustments(e.target.value)}
          placeholder="Example: Prefer front-row seating with clear visibility and digital text handouts."
        />
      </div>

      {draftRisk.hasRisk && (
        <div className="sira-banner sira-banner--privacy" role="alert" style={{ marginTop: '0.75rem' }}>
          <strong>Privacy Warning — Automatic Redaction Active</strong>
          <p>{draftRisk.flags.join(' ')}</p>
        </div>
      )}

      <h3>Generated Draft (Offline Only)</h3>
      <pre className="sira-draft-pre" tabIndex={0} aria-label="Generated privacy-safe request draft">
        {draftText}
      </pre>
      <div className="sira-actions-row">
        <button
          type="button"
          className="sira-btn sira-btn--primary"
          onClick={() => {
            const ok = triggerDownload('school-accommodation-draft.txt', draftText, 'text/plain;charset=utf-8');
            onAnnounce?.(ok ? 'Draft downloaded as text file.' : 'Download blocked in this environment.');
          }}
        >
          Download draft (.txt)
        </button>
      </div>

      <hr style={{ margin: '1.5rem 0', borderColor: 'var(--sira-border)' }} />

      <h2>Local Follow-Up Log</h2>
      <p className="sira-muted">
        Track dates and office roles contacted without leaving this browser. Saved locally only; never transmitted to any portal.
      </p>

      <form onSubmit={handleAdd} noValidate>
        <div className="sira-grid">
          <div className="sira-field">
            <label htmlFor="sira-fu-date">Action date</label>
            <input id="sira-fu-date" type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
          </div>
          <div className="sira-field">
            <label htmlFor="sira-fu-stage">Stage</label>
            <select id="sira-fu-stage" value={entryStage} onChange={(e) => setEntryStage(e.target.value)}>
              {ALLOWED_FOLLOW_UP_STAGES.map((st) => (
                <option key={st} value={st}>{STAGE_LABELS[st] || st}</option>
              ))}
            </select>
          </div>
          <div className="sira-field">
            <label htmlFor="sira-fu-office">Office role contacted</label>
            <input id="sira-fu-office" type="text" value={entryOffice} onChange={(e) => setEntryOffice(e.target.value)} required />
          </div>
          <div className="sira-field">
            <label htmlFor="sira-fu-next">Next follow-up date (optional)</label>
            <input id="sira-fu-next" type="date" value={entryNextDate} onChange={(e) => setEntryNextDate(e.target.value)} />
          </div>
        </div>
        <div className="sira-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="sira-fu-summary">Non-sensitive summary</label>
          <textarea
            id="sira-fu-summary"
            value={entrySummary}
            onChange={(e) => setEntrySummary(e.target.value)}
            placeholder="Example: Submitted written request for accessible handouts; asked for written reply date."
            required
          />
        </div>

        {entryRisk.hasRisk && (
          <div className="sira-banner sira-banner--privacy" role="alert" style={{ marginTop: '0.6rem' }}>
            <strong>Sensitive Pattern Detected:</strong> Will be redacted before saving.
          </div>
        )}
        {formErrors.length > 0 && (
          <ul className="sira-error-list" role="alert">
            {formErrors.map((err) => <li key={err}>{err}</li>)}
          </ul>
        )}
        {saveMessage && (
          <div className="sira-banner sira-banner--success" role="status" style={{ marginTop: '0.6rem' }}>
            <p>{saveMessage}</p>
          </div>
        )}

        <div className="sira-actions-row">
          <button type="submit" className="sira-btn sira-btn--primary">Save follow-up locally</button>
          <button
            type="button"
            className="sira-btn"
            disabled={followUps.length === 0}
            onClick={() => triggerDownload('school-accommodation-followups.csv', exportFollowUpsCsv(followUps), 'text/csv;charset=utf-8')}
          >
            Export CSV (safe)
          </button>
          <button
            type="button"
            className="sira-btn"
            disabled={followUps.length === 0}
            onClick={() => triggerDownload('school-accommodation-followups.json', JSON.stringify(followUps, null, 2), 'application/json')}
          >
            Export JSON
          </button>
        </div>
      </form>

      <div style={{ marginTop: '1rem' }}>
        {followUps.length === 0 ? (
          <EmptyState
            compact
            title="No follow-ups logged yet"
            message="Use the form above to track your school request milestones locally without entering student identifiers."
          />
        ) : (
          followUps.map((item) => (
            <article key={item.id} className="sira-card">
              <div className="sira-card-header">
                <div>
                  <strong>{STAGE_LABELS[item.stage] || item.stage}</strong>
                  <p className="sira-muted" style={{ margin: '0.15rem 0 0' }}>
                    {item.date} · {item.officeContacted}
                    {item.nextFollowUpDate ? ` · Next check: ${item.nextFollowUpDate}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  className="sira-btn sira-btn--danger"
                  onClick={() => onDeleteFollowUp(item.id)}
                  aria-label={`Delete follow-up from ${item.date}`}
                >
                  Remove
                </button>
              </div>
              <p style={{ margin: 0 }}>{item.summary}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

export function EscalationPanel({ plan }) {
  return (
    <section className="sira-panel" aria-labelledby="sira-esc-heading">
      <h2 id="sira-esc-heading">School-System Escalation Ladder</h2>
      <p className="sira-muted">
        Always distinguish local school implementation steps from statutory bodies. Civic Help Setu never submits grievances on your behalf and implies no outcome guarantee.
      </p>
      {plan.escalationSteps.map((step) => (
        <article key={step.level} className="sira-card">
          <div className="sira-card-header">
            <h3 style={{ margin: 0 }}>Level {step.level}: {step.role}</h3>
            <LayerBadge layer={step.guidanceLayer} />
          </div>
          <p style={{ margin: '0.35rem 0' }}><strong>When to use:</strong> {step.purpose}</p>
          <p style={{ margin: '0.35rem 0' }}><strong>What to ask for:</strong> {step.whatToAsk}</p>
          <p className="sira-muted" style={{ margin: '0.25rem 0' }}>
            <strong>Official channel:</strong> {step.portalHint} · <strong>Timeline:</strong> {step.slaNote}
          </p>
          {step.source && (
            <p className="sira-muted" style={{ margin: '0.25rem 0 0' }}>
              Source: {step.source.title} (Last verified: {step.source.lastVerifiedDate || 'Unrecorded'})
            </p>
          )}
        </article>
      ))}
    </section>
  );
}

export function SourcesDirectoryPanel({ sources }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [layerFilter, setLayerFilter] = useState('all');

  const enriched = useMemo(
    () => sources.map((src) => ({ source: src, freshness: evaluateSourceFreshness(src) })),
    [sources],
  );

  const filtered = useMemo(
    () =>
      enriched.filter(({ source, freshness }) => {
        const statusOk = statusFilter === 'all' || freshness.effectiveStatus === statusFilter;
        const layerOk = layerFilter === 'all' || source.guidanceLayer === layerFilter;
        return statusOk && layerOk;
      }),
    [enriched, statusFilter, layerFilter],
  );

  return (
    <section className="sira-panel" aria-labelledby="sira-sources-heading">
      <h2 id="sira-sources-heading">Official Sources, Verification Dates & Data Gaps</h2>
      <p className="sira-muted">
        Stale (&gt;{GUIDE_META.staleThresholdDays} days), missing, conflicting, expired, and unavailable items are explicitly surfaced rather than hidden or fabricated.
      </p>

      <div className="sira-grid" style={{ marginBottom: '1rem' }}>
        <div className="sira-field">
          <label htmlFor="sira-src-status-filter">Filter by verification status</label>
          <select id="sira-src-status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses ({enriched.length})</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="conflicting">Conflicting</option>
            <option value="expired">Expired</option>
            <option value="unavailable">Unavailable</option>
            <option value="missing">Missing</option>
          </select>
        </div>
        <div className="sira-field">
          <label htmlFor="sira-src-layer-filter">Filter by guidance layer</label>
          <select id="sira-src-layer-filter" value={layerFilter} onChange={(e) => setLayerFilter(e.target.value)}>
            <option value="all">All layers</option>
            <option value="statutory_policy">Statutory Policy</option>
            <option value="board_guideline">Board Guideline</option>
            <option value="local_implementation">Local Implementation</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          title="No sources match your filters"
          message="Try resetting the status or guidance-layer filter to see all recorded official references and edge cases."
          actionLabel="Reset filters"
          onAction={() => {
            setStatusFilter('all');
            setLayerFilter('all');
          }}
        />
      ) : (
        filtered.map(({ source, freshness }) => (
          <SourceCard key={source.id} source={source} freshness={freshness} />
        ))
      )}
    </section>
  );
}

export function ReportGapPanel({ sources, corrections, onAddCorrection, onAnnounce }) {
  const [issueType, setIssueType] = useState('outdated_circular_or_date');
  const [sourceId, setSourceId] = useState(sources[0]?.id || '');
  const [jurisdiction, setJurisdiction] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState([]);
  const [draftOutput, setDraftOutput] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  function handleSubmit(event) {
    event.preventDefault();
    const candidate = {
      issueType,
      sourceId,
      jurisdiction,
      officialUrl,
      description,
      reportedDate: GUIDE_META.referenceDate,
    };
    const validation = validateCorrectionReport(candidate);
    if (!validation.valid) {
      setErrors(validation.errors);
      setSuccessMsg('');
      return;
    }
    setErrors([]);
    const record = {
      id: `cor-${Date.now()}`,
      issueType,
      sourceId,
      jurisdiction: redactStudentAndPersonalData(jurisdiction || 'Unspecified'),
      officialUrl: getSafeHttpsUrl(officialUrl),
      description: redactStudentAndPersonalData(description),
      reportedDate: GUIDE_META.referenceDate,
      status: 'open',
      adminNote: '',
    };
    onAddCorrection(record);
    setDraftOutput(formatCorrectionIssueDraft(record));
    setDescription('');
    setOfficialUrl('');
    setSuccessMsg('Sanitized gap report queued in Local Admin Maintenance (browser only).');
    onAnnounce?.('Data gap report saved locally.');
  }

  return (
    <section className="sira-panel" aria-labelledby="sira-report-heading">
      <h2 id="sira-report-heading">Report Missing, Broken, or Conflicting Guidance</h2>
      <p className="sira-muted">
        Help maintainers keep official links current. Do NOT include any student’s name, school roll number, or medical details — submissions stay in your browser and appear in the Local Admin Maintenance queue for demonstration.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="sira-grid">
          <div className="sira-field">
            <label htmlFor="sira-rep-type">Issue type</label>
            <select id="sira-rep-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {ALLOWED_CORRECTION_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div className="sira-field">
            <label htmlFor="sira-rep-source">Affected source record</label>
            <select id="sira-rep-source" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              <option value="other">Other / new source</option>
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>
          <div className="sira-field">
            <label htmlFor="sira-rep-jurisdiction">State / Board / Jurisdiction</label>
            <input
              id="sira-rep-jurisdiction"
              type="text"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              placeholder="e.g. CISCE / Uttar Pradesh"
            />
          </div>
          <div className="sira-field">
            <label htmlFor="sira-rep-url">Official HTTPS link (optional)</label>
            <input
              id="sira-rep-url"
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>
        <div className="sira-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="sira-rep-desc">What changed or is missing? (auto-redacted)</label>
          <textarea
            id="sira-rep-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the circular number, moved portal URL, or conflict without student info."
            required
          />
        </div>
        {errors.length > 0 && (
          <ul className="sira-error-list" role="alert">
            {errors.map((err) => <li key={err}>{err}</li>)}
          </ul>
        )}
        {successMsg && (
          <div className="sira-banner sira-banner--success" role="status" style={{ marginTop: '0.6rem' }}>
            <p>{successMsg}</p>
          </div>
        )}
        <div className="sira-actions-row">
          <button type="submit" className="sira-btn sira-btn--primary">Save sanitized report</button>
        </div>
      </form>

      {draftOutput && (
        <div style={{ marginTop: '1rem' }}>
          <h3>GitHub Issue Draft</h3>
          <pre className="sira-draft-pre" tabIndex={0}>{draftOutput}</pre>
        </div>
      )}

      <h3>Submitted Local Reports ({corrections.length})</h3>
      {corrections.length === 0 ? (
        <EmptyState compact title="No gap reports submitted yet" message="Reports you submit appear here and inside the Local Admin Maintenance console." />
      ) : (
        corrections.map((c) => (
          <article key={c.id} className="sira-card">
            <div className="sira-card-header">
              <strong>{c.issueType.replace(/_/g, ' ')}</strong>
              <span className="sira-badge sira-badge--layer">{c.status}</span>
            </div>
            <p className="sira-muted" style={{ margin: '0.2rem 0' }}>
              {c.reportedDate} · Source: {c.sourceId} · {c.jurisdiction}
            </p>
            <p style={{ margin: 0 }}>{c.description}</p>
            {c.adminNote && <p className="sira-muted" style={{ margin: '0.35rem 0 0' }}><strong>Maintainer note:</strong> {c.adminNote}</p>}
          </article>
        ))
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="sira-panel" aria-labelledby="sira-glossary-heading">
      <h2 id="sira-glossary-heading">Plain-Language Inclusive Education Glossary</h2>
      <div className="sira-grid">
        {GLOSSARY.map((item) => (
          <article key={item.term} className="sira-card">
            <h3 style={{ margin: '0 0 0.3rem' }}>{item.term}</h3>
            <p style={{ margin: 0 }}>{item.plain}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
