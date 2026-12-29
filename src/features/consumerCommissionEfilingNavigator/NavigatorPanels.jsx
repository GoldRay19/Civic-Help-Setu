/**
 * @file NavigatorPanels.jsx
 * @description Modular accessible panels for the Consumer Commission E-Filing
 * Readiness and Case Defect Rectification Navigator (#6077).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';
import {
  AUTHORITY_LEVELS,
  AVAILABILITY_STATUS_META,
  DEFECT_CATEGORIES,
  DEFECT_STATUS_FLOW,
  GLOSSARY,
  JURISDICTION_BOUNDARIES,
  RELATED_PORTAL_TOOLS,
  ROLE_GUARD_NOTICE,
  VERIFICATION_STATUS_META,
} from './catalog.js';
import {
  computeChecklistProgress,
  detectSourceConflicts,
  detectSourceFlags,
  evaluateJurisdictionReadiness,
  evaluateSourceFreshness,
  getRolePermissions,
} from './navigatorEngine.js';
import { sanitizeUrl } from './privacy.js';

const FLAG_META = {
  superseded: { label: 'Superseded', tone: 'muted' },
  conflicting: { label: 'Conflicting', tone: 'danger' },
  incomplete: { label: 'Incomplete', tone: 'warning' },
  unavailable: { label: 'Unavailable', tone: 'danger' },
  stale: { label: 'Stale (>180d)', tone: 'danger' },
  aging: { label: 'Aging (>90d)', tone: 'warning' },
  unverified: { label: 'Unverified / needs review', tone: 'warning' },
  synthetic_example: { label: 'Illustrative synthetic example', tone: 'muted' },
  duplicate: { label: 'Possible duplicate', tone: 'danger' },
};

function renderFlagBadges(flags) {
  return flags.map((flag) => {
    const meta = FLAG_META[flag] || { label: flag, tone: 'muted' };
    return (
      <span key={flag} className={`ccn-badge ccn-badge--${meta.tone}`}>
        {meta.label}
      </span>
    );
  });
}

function getSourceById(sources, sourceId) {
  return sources.find((s) => s.id === sourceId) || null;
}

export function ReadinessAndJurisdictionPanel({
  t,
  jurisdictionLevel,
  onChangeLevel,
  stateName,
  onChangeStateName,
  considerationInput,
  onChangeConsideration,
  filingDate,
  onChangeFilingDate,
  complainantDistrict,
  onChangeComplainantDistrict,
  causeDistrict,
  onChangeCauseDistrict,
  oppositePartyDistricts,
  onChangeOppositePartyDistricts,
  unfairContract,
  onChangeUnfairContract,
  checkedItems,
  onToggleCheck,
  chronologyEvents,
  sources,
  referenceDate,
}) {
  const [filterMode, setFilterMode] = useState('all');
  const boundary = JURISDICTION_BOUNDARIES[jurisdictionLevel] || JURISDICTION_BOUNDARIES.district;
  const progress = computeChecklistProgress(boundary.checklist, checkedItems);

  const readiness = useMemo(
    () =>
      evaluateJurisdictionReadiness({
        jurisdictionLevel,
        considerationInput,
        filingDate,
        causeDates: chronologyEvents,
        unfairContract,
        complainantDistrict,
        causeDistrict,
        oppositePartyDistricts,
        referenceDate,
      }),
    [
      jurisdictionLevel,
      considerationInput,
      filingDate,
      chronologyEvents,
      unfairContract,
      complainantDistrict,
      causeDistrict,
      oppositePartyDistricts,
      referenceDate,
    ]
  );

  const visibleItems = boundary.checklist.filter((item) => {
    if (filterMode === 'required') return item.required;
    if (filterMode === 'optional') return !item.required;
    return true;
  });

  return (
    <section aria-labelledby="ccn-readiness-heading">
      <div className="ccn-card">
        <h2 id="ccn-readiness-heading">Jurisdiction-separated e-filing readiness</h2>
        <p className="ccn-muted">
          Rules from National, State/UT, District, Municipal, and Agency bodies are kept strictly separate.
          Choose one authority track at a time so checklist items are never mixed across boundaries.
        </p>

        <fieldset style={{ border: '1px solid #cbd5e1', borderRadius: 8, padding: '0.65rem 0.85rem' }}>
          <legend style={{ fontWeight: 700, padding: '0 0.35rem' }}>Select authority boundary</legend>
          <div className="ccn-jurisdiction-pills">
            {AUTHORITY_LEVELS.map((lvl) => (
              <button
                key={lvl.id}
                type="button"
                className={`ccn-tab${jurisdictionLevel === lvl.id ? ' ccn-tab--active' : ''}`}
                aria-pressed={jurisdictionLevel === lvl.id}
                style={
                  jurisdictionLevel === lvl.id
                    ? { background: '#0f3d7a', color: '#ffffff', borderColor: '#0f3d7a' }
                    : undefined
                }
                onClick={() => onChangeLevel(lvl.id)}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="ccn-banner ccn-banner--disclaimer" role="note" style={{ marginTop: '0.85rem' }}>
          <strong>{boundary.label}:</strong> {boundary.boundaryWarning}
        </div>

        {boundary.canAdjudicate && (
          <>
            <h3>Optional readiness inputs (stay local in your browser)</h3>
            <p className="ccn-muted">
              Reuses the statutory CPA 2019 checks (G.S.R. 912(E) pecuniary limits, Rule 7(2) fee band, and Section 69
              two-year window) as preparation aids only — never an official decision or filing guarantee.
            </p>
            <div className="ccn-grid">
              <label className="ccn-field" htmlFor="ccn-state-select">
                State / UT (optional)
                <select
                  id="ccn-state-select"
                  value={stateName}
                  onChange={(e) => onChangeStateName(e.target.value)}
                >
                  <option value="">Not specified</option>
                  {INDIAN_STATES_AND_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="ccn-field" htmlFor="ccn-consideration">
                Value paid as consideration (₹)
                <input
                  id="ccn-consideration"
                  type="text"
                  inputMode="decimal"
                  placeholder="e.g. 48500"
                  value={considerationInput}
                  onChange={(e) => onChangeConsideration(e.target.value)}
                />
              </label>

              <label className="ccn-field" htmlFor="ccn-filing-date">
                Planned filing date (YYYY-MM-DD)
                <input
                  id="ccn-filing-date"
                  type="date"
                  value={filingDate}
                  onChange={(e) => onChangeFilingDate(e.target.value)}
                />
              </label>

              {jurisdictionLevel === 'district' && (
                <>
                  <label className="ccn-field" htmlFor="ccn-comp-dist">
                    District where you live / work (general)
                    <input
                      id="ccn-comp-dist"
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Example District"
                      value={complainantDistrict}
                      onChange={(e) => onChangeComplainantDistrict(e.target.value)}
                    />
                  </label>
                  <label className="ccn-field" htmlFor="ccn-cause-dist">
                    District where issue arose
                    <input
                      id="ccn-cause-dist"
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Example District"
                      value={causeDistrict}
                      onChange={(e) => onChangeCauseDistrict(e.target.value)}
                    />
                  </label>
                  <label className="ccn-field" htmlFor="ccn-op-dist">
                    Opposite party district(s), comma-separated
                    <input
                      id="ccn-op-dist"
                      type="text"
                      maxLength={140}
                      placeholder="e.g. Example District"
                      value={oppositePartyDistricts}
                      onChange={(e) => onChangeOppositePartyDistricts(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>

            <label className="ccn-inline-label">
              <input
                type="checkbox"
                checked={unfairContract}
                onChange={(e) => onChangeUnfairContract(e.target.checked)}
              />
              Complaint challenges an unfair contract term (separate statutory slab)
            </label>
          </>
        )}

        <h3>Preparation checks</h3>
        {readiness.checks.map((chk) => (
          <div key={chk.id} className={`ccn-finding ccn-finding--${chk.level}`}>
            <strong>{chk.title}</strong>
            <div>{chk.detail}</div>
            {chk.sourceId && getSourceById(sources, chk.sourceId)?.sourceUrl && (
              <div className="ccn-muted">
                Source:{' '}
                <a
                  href={sanitizeUrl(getSourceById(sources, chk.sourceId).sourceUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {getSourceById(sources, chk.sourceId).title}
                </a>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="ccn-card">
        <h2>
          {boundary.id.toUpperCase()} checklist ({progress.completed}/{progress.total} complete · {progress.percent}%)
        </h2>
        <p className="ccn-muted">
          Required steps: {progress.requiredCompleted}/{progress.requiredTotal} · Optional steps:{' '}
          {progress.optionalCompleted}/{progress.optionalTotal}
        </p>
        <div
          className="ccn-progress-bar"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${boundary.label} checklist completion`}
        >
          <div className="ccn-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>

        <div className="ccn-actions ccn-no-print" role="group" aria-label="Filter checklist items">
          <button
            type="button"
            className={`ccn-btn${filterMode === 'all' ? '' : ' ccn-btn--secondary'}`}
            onClick={() => setFilterMode('all')}
          >
            All ({boundary.checklist.length})
          </button>
          <button
            type="button"
            className={`ccn-btn${filterMode === 'required' ? '' : ' ccn-btn--secondary'}`}
            onClick={() => setFilterMode('required')}
          >
            Required ({progress.requiredTotal})
          </button>
          <button
            type="button"
            className={`ccn-btn${filterMode === 'optional' ? '' : ' ccn-btn--secondary'}`}
            onClick={() => setFilterMode('optional')}
          >
            Optional ({progress.optionalTotal})
          </button>
        </div>

        <ul className="ccn-checklist">
          {visibleItems.map((item) => {
            const checked = Boolean(checkedItems[item.id]);
            const source = getSourceById(sources, item.sourceId);
            const flags = source ? detectSourceFlags(source, sources, referenceDate) : [];
            return (
              <li
                key={item.id}
                className={`ccn-check-item${checked ? ' ccn-check-item--done' : ''}`}
              >
                <label className="ccn-check-label">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleCheck(item.id)}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <div className="ccn-badges">
                      <span className={`ccn-badge ${item.required ? 'ccn-badge--warning' : 'ccn-badge--muted'}`}>
                        {item.required ? 'Required' : 'Optional'}
                      </span>
                      <span className={`ccn-badge ${item.contentKind === 'verified_source' ? 'ccn-badge--verified' : 'ccn-badge--muted'}`}>
                        {item.contentKind === 'verified_source' ? t.officialGuidanceTag : t.generalGuidanceTag}
                      </span>
                      <span className="ccn-badge ccn-badge--muted">{item.stage}</span>
                      {flags.includes('conflicting') && (
                        <span className="ccn-badge ccn-badge--danger">Source flagged conflicting</span>
                      )}
                      {flags.includes('stale') && (
                        <span className="ccn-badge ccn-badge--danger">Source stale</span>
                      )}
                    </div>
                    <div>{item.plainLanguage}</div>
                    <div className="ccn-muted">
                      Official term: <em>{item.officialTerm}</em>
                      {source && (
                        <>
                          {' '}· Reference:{' '}
                          {source.sourceUrl ? (
                            <a href={sanitizeUrl(source.sourceUrl)} target="_blank" rel="noopener noreferrer">
                              {source.title}
                            </a>
                          ) : (
                            <span>{source.title} (URL unavailable)</span>
                          )}{' '}
                          (last verified: {source.lastVerified || 'unknown'})
                        </>
                      )}
                    </div>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function DefectRectificationPanel({
  t,
  defects,
  jurisdictionLevel,
  onAddDefect,
  onUpdateDefectStatus,
  onToggleCureDoc,
  onDeleteDefect,
  defectErrors,
}) {
  const [category, setCategory] = useState('document_index');
  const [level, setLevel] = useState(jurisdictionLevel || 'district');
  const [filingRef, setFilingRef] = useState('');
  const [raisedOn, setRaisedOn] = useState('');
  const [summary, setSummary] = useState('');
  const [portalDeadlineNote, setPortalDeadlineNote] = useState('');
  const [statusNotes, setStatusNotes] = useState({});

  const selectedCat = DEFECT_CATEGORIES.find((c) => c.id === category) || DEFECT_CATEGORIES[0];

  const handleSubmit = (event) => {
    event.preventDefault();
    const ok = onAddDefect({
      category,
      jurisdictionLevel: level,
      filingRef,
      raisedOn,
      summary,
      portalDeadlineNote,
    });
    if (ok) {
      setFilingRef('');
      setRaisedOn('');
      setSummary('');
      setPortalDeadlineNote('');
    }
  };

  return (
    <section aria-labelledby="ccn-defects-heading">
      <div className="ccn-card">
        <h2 id="ccn-defects-heading">Log a scrutiny defect notice (user-entered note)</h2>
        <div className="ccn-badges">
          <span className="ccn-badge ccn-badge--user">{t.userNoteTag}</span>
        </div>
        <p className="ccn-muted">
          Track objections raised during scrutiny and organize rectification papers. This tool does NOT pull live
          defect status from e-Jagriti and never invents cure deadlines — enter only what you read on your notice.
        </p>

        <form onSubmit={handleSubmit} className="ccn-no-print" noValidate>
          <div className="ccn-grid">
            <label className="ccn-field" htmlFor="ccn-def-category">
              Defect category *
              <select
                id="ccn-def-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {DEFECT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ccn-field" htmlFor="ccn-def-level">
              Commission level *
              <select id="ccn-def-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                {AUTHORITY_LEVELS.filter((l) => l.id !== 'municipal' && l.id !== 'agency').map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ccn-field" htmlFor="ccn-def-date">
              Date notice observed (YYYY-MM-DD) *
              <input
                id="ccn-def-date"
                type="date"
                value={raisedOn}
                onChange={(e) => setRaisedOn(e.target.value)}
              />
            </label>

            <label className="ccn-field" htmlFor="ccn-def-ref">
              Filing / diary ref (auto-masked to ••••XXXX)
              <input
                id="ccn-def-ref"
                type="text"
                maxLength={40}
                placeholder="Optional — last 4 chars kept"
                value={filingRef}
                onChange={(e) => setFilingRef(e.target.value)}
              />
            </label>

            <label className="ccn-field ccn-field-wide" htmlFor="ccn-def-summary">
              Plain-language defect note (no names, phone, Aadhaar, or full case number) *
              <textarea
                id="ccn-def-summary"
                maxLength={320}
                placeholder="Summarize the registry scrutiny remark in non-sensitive words..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </label>

            <label className="ccn-field ccn-field-wide" htmlFor="ccn-def-deadline">
              Cure window shown on your official notice (optional user note — never assumed)
              <input
                id="ccn-def-deadline"
                type="text"
                maxLength={160}
                placeholder="Leave blank if no official date was stated"
                value={portalDeadlineNote}
                onChange={(e) => setPortalDeadlineNote(e.target.value)}
              />
            </label>
          </div>

          <div className="ccn-item-card" style={{ marginTop: '0.5rem' }}>
            <strong>Rectification guide — {selectedCat.label}</strong>
            <div className="ccn-muted">
              Official term: <em>{selectedCat.officialTerm}</em> · {selectedCat.plainExplanation}
            </div>
            <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
              {selectedCat.plainSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>

          {defectErrors.length > 0 && (
            <ul className="ccn-errors" role="alert">
              {defectErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}

          <div className="ccn-actions">
            <button type="submit" className="ccn-btn">
              Add defect note
            </button>
          </div>
        </form>
      </div>

      <div className="ccn-card">
        <h2>Tracked defect notices ({defects.length})</h2>
        {defects.length === 0 ? (
          <EmptyState
            title="No defect notices logged yet"
            message="Add a scrutiny objection above or load the invented sample scenario to inspect the rectification workflow."
            compact
          />
        ) : (
          <ul className="ccn-list">
            {defects.map((defect) => {
              const cat = DEFECT_CATEGORIES.find((c) => c.id === defect.category) || DEFECT_CATEGORIES[DEFECT_CATEGORIES.length - 1];
              const statusMeta = DEFECT_STATUS_FLOW.find((s) => s.id === defect.status) || DEFECT_STATUS_FLOW[0];
              return (
                <li key={defect.id} className="ccn-item-card">
                  <div className="ccn-badges">
                    <span className="ccn-badge ccn-badge--user">{t.userNoteTag}</span>
                    <span className="ccn-badge ccn-badge--muted">{defect.jurisdictionLevel.toUpperCase()}</span>
                    {defect.filingRefMasked && (
                      <span className="ccn-badge ccn-badge--muted">Ref: {defect.filingRefMasked}</span>
                    )}
                    {defect.isSyntheticExample && (
                      <span className="ccn-badge ccn-badge--muted">{t.syntheticTag}</span>
                    )}
                  </div>
                  <h3>
                    {cat.label} — {defect.raisedOn}
                  </h3>
                  <p style={{ margin: '0.25rem 0' }}>{defect.summary}</p>
                  {defect.portalDeadlineNote && (
                    <p className="ccn-muted" style={{ margin: '0.2rem 0' }}>
                      User-noted notice date/window: {defect.portalDeadlineNote} (verify directly on official portal)
                    </p>
                  )}
                  <p className="ccn-muted" style={{ margin: '0.2rem 0' }}>
                    Current personal tracking state: <strong>{statusMeta.label}</strong>
                  </p>

                  <div style={{ marginTop: '0.5rem' }}>
                    <strong>Required cure papers (general guidance):</strong>
                    <ul className="ccn-checklist">
                      {cat.requiredCureDocs.map((doc) => (
                        <li key={doc}>
                          <label className="ccn-inline-label">
                            <input
                              type="checkbox"
                              checked={Boolean(defect.cureChecked?.[doc])}
                              onChange={() => onToggleCureDoc(defect.id, doc)}
                            />
                            <span>{doc}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <div className="ccn-muted" style={{ marginTop: '0.35rem' }}>
                      Optional supporting papers: {cat.optionalCureDocs.join('; ')}
                    </div>
                  </div>

                  <div className="ccn-grid ccn-no-print" style={{ marginTop: '0.65rem' }}>
                    <label className="ccn-field" htmlFor={`ccn-status-${defect.id}`}>
                      Update personal tracking state
                      <select
                        id={`ccn-status-${defect.id}`}
                        value={defect.status}
                        onChange={(e) =>
                          onUpdateDefectStatus(defect.id, e.target.value, statusNotes[defect.id] || '')
                        }
                      >
                        {DEFECT_STATUS_FLOW.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ccn-field" htmlFor={`ccn-stnote-${defect.id}`}>
                      Optional note for next status change
                      <input
                        id={`ccn-stnote-${defect.id}`}
                        type="text"
                        maxLength={200}
                        placeholder="Non-sensitive progress note..."
                        value={statusNotes[defect.id] || ''}
                        onChange={(e) =>
                          setStatusNotes((cur) => ({ ...cur, [defect.id]: e.target.value }))
                        }
                      />
                    </label>
                  </div>

                  <ul className="ccn-history">
                    {(defect.statusHistory || []).map((entry, idx) => (
                      <li key={`${defect.id}-h-${idx}`}>
                        <strong>{entry.status}</strong> ({entry.at.slice(0, 10)}): {entry.note}
                      </li>
                    ))}
                  </ul>

                  <div className="ccn-actions ccn-no-print">
                    <button
                      type="button"
                      className="ccn-btn ccn-btn--danger"
                      onClick={() => onDeleteDefect(defect.id)}
                    >
                      Remove note
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export function EvidenceChronologyPanel({
  t,
  evidenceItems,
  chronologyEvents,
  onAddEvidence,
  onRemoveEvidence,
  onAddEvent,
  onRemoveEvent,
  evidenceErrors,
  eventErrors,
}) {
  const [evTitle, setEvTitle] = useState('');
  const [evCategory, setEvCategory] = useState('invoice');
  const [evDated, setEvDated] = useState('');
  const [evHolding, setEvHolding] = useState('copy');
  const [evRequired, setEvRequired] = useState(true);
  const [evNote, setEvNote] = useState('');

  const [eventDate, setEventDate] = useState('');
  const [eventKind, setEventKind] = useState('purchase');
  const [eventSummary, setEventSummary] = useState('');

  const sortedEvents = useMemo(
    () => [...chronologyEvents].sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [chronologyEvents]
  );

  const handleEvidenceSubmit = (e) => {
    e.preventDefault();
    const ok = onAddEvidence({
      title: evTitle,
      category: evCategory,
      dated: evDated,
      holdingState: evHolding,
      required: evRequired,
      note: evNote,
    });
    if (ok) {
      setEvTitle('');
      setEvDated('');
      setEvNote('');
    }
  };

  const handleEventSubmit = (e) => {
    e.preventDefault();
    const ok = onAddEvent({
      date: eventDate,
      kind: eventKind,
      summary: eventSummary,
    });
    if (ok) {
      setEventDate('');
      setEventSummary('');
    }
  };

  return (
    <section aria-labelledby="ccn-evidence-heading">
      <div className="ccn-card">
        <h2 id="ccn-evidence-heading">Evidence index (metadata only — no files uploaded)</h2>
        <div className="ccn-badges">
          <span className="ccn-badge ccn-badge--user">{t.userNoteTag}</span>
        </div>
        <form onSubmit={handleEvidenceSubmit} className="ccn-no-print" noValidate>
          <div className="ccn-grid">
            <label className="ccn-field" htmlFor="ccn-ev-title">
              Document label *
              <input
                id="ccn-ev-title"
                type="text"
                maxLength={140}
                placeholder="e.g. Tax invoice (Seller A)"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-ev-cat">
              Category
              <select id="ccn-ev-cat" value={evCategory} onChange={(e) => setEvCategory(e.target.value)}>
                <option value="invoice">Invoice / bill</option>
                <option value="payment">Payment proof metadata</option>
                <option value="warranty">Warranty / contract</option>
                <option value="correspondence">Written complaint / reply</option>
                <option value="notice">Pre-litigation notice</option>
                <option value="expert">Photos / estimate / expert report</option>
                <option value="translation">Translation</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="ccn-field" htmlFor="ccn-ev-date">
              Document date (optional)
              <input
                id="ccn-ev-date"
                type="date"
                value={evDated}
                onChange={(e) => setEvDated(e.target.value)}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-ev-hold">
              Holding status
              <select id="ccn-ev-hold" value={evHolding} onChange={(e) => setEvHolding(e.target.value)}>
                <option value="original">Original held safely</option>
                <option value="copy">Copy held</option>
                <option value="not_held">Not held yet</option>
              </select>
            </label>
            <label className="ccn-field ccn-field-wide" htmlFor="ccn-ev-note">
              Short non-sensitive note (no Aadhaar, account, or phone numbers)
              <input
                id="ccn-ev-note"
                type="text"
                maxLength={220}
                value={evNote}
                onChange={(e) => setEvNote(e.target.value)}
              />
            </label>
          </div>
          <label className="ccn-inline-label">
            <input
              type="checkbox"
              checked={evRequired}
              onChange={(e) => setEvRequired(e.target.checked)}
            />
            Mark as required evidence for your packet
          </label>
          {evidenceErrors.length > 0 && (
            <ul className="ccn-errors" role="alert">
              {evidenceErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
          <div className="ccn-actions">
            <button type="submit" className="ccn-btn">
              Add evidence item
            </button>
          </div>
        </form>

        {evidenceItems.length === 0 ? (
          <div style={{ marginTop: '0.75rem' }}>
            <EmptyState
              title="No evidence items listed"
              message="Keep metadata labels only so your index stays printable and privacy-safe."
              compact
            />
          </div>
        ) : (
          <ul className="ccn-list">
            {evidenceItems.map((item, idx) => (
              <li key={item.id} className="ccn-item-card">
                <div className="ccn-badges">
                  <span className="ccn-badge ccn-badge--muted">{item.code || `E${idx + 1}`}</span>
                  <span className={`ccn-badge ${item.required ? 'ccn-badge--warning' : 'ccn-badge--muted'}`}>
                    {item.required ? 'Required' : 'Optional'}
                  </span>
                  <span className="ccn-badge ccn-badge--muted">{item.holdingState}</span>
                </div>
                <strong>{item.title}</strong>
                <div className="ccn-muted">
                  Category: {item.category} · Dated: {item.dated || 'unknown'}
                  {item.note ? ` · ${item.note}` : ''}
                </div>
                <div className="ccn-actions ccn-no-print">
                  <button
                    type="button"
                    className="ccn-btn ccn-btn--danger"
                    onClick={() => onRemoveEvidence(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="ccn-card">
        <h2>Dated event chronology (feeds 2-year limitation check)</h2>
        <form onSubmit={handleEventSubmit} className="ccn-no-print" noValidate>
          <div className="ccn-grid">
            <label className="ccn-field" htmlFor="ccn-ch-date">
              Event date *
              <input
                id="ccn-ch-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-ch-kind">
              Event type
              <select id="ccn-ch-kind" value={eventKind} onChange={(e) => setEventKind(e.target.value)}>
                <option value="purchase">Purchase / service date</option>
                <option value="defect">Defect or deficiency noticed</option>
                <option value="complaint">Written complaint sent</option>
                <option value="refusal">Refusal / reply received</option>
                <option value="filing">Online filing / scrutiny notice</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="ccn-field ccn-field-wide" htmlFor="ccn-ch-summary">
              Brief factual summary *
              <input
                id="ccn-ch-summary"
                type="text"
                maxLength={240}
                placeholder="Plain non-sensitive event note..."
                value={eventSummary}
                onChange={(e) => setEventSummary(e.target.value)}
              />
            </label>
          </div>
          {eventErrors.length > 0 && (
            <ul className="ccn-errors" role="alert">
              {eventErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
          <div className="ccn-actions">
            <button type="submit" className="ccn-btn">
              Add chronology event
            </button>
          </div>
        </form>

        {sortedEvents.length === 0 ? (
          <div style={{ marginTop: '0.75rem' }}>
            <EmptyState
              title="No chronology events recorded"
              message="Add key dates so the Readiness tab can flag potential limitation disagreements."
              compact
            />
          </div>
        ) : (
          <ul className="ccn-list">
            {sortedEvents.map((ev) => (
              <li key={ev.id} className="ccn-item-card">
                <strong>
                  {ev.date} · {ev.kind}
                </strong>
                <div>{ev.summary}</div>
                <div className="ccn-actions ccn-no-print">
                  <button
                    type="button"
                    className="ccn-btn ccn-btn--danger"
                    onClick={() => onRemoveEvent(ev.id)}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function SourcesAndProvenancePanel({ sources, referenceDate }) {
  const [levelFilter, setLevelFilter] = useState('all');
  const [flagFilter, setFlagFilter] = useState('all');

  const conflicts = useMemo(() => detectSourceConflicts(sources), [sources]);

  const filtered = useMemo(
    () =>
      sources.filter((src) => {
        if (levelFilter !== 'all' && src.jurisdictionLevel !== levelFilter) return false;
        const flags = detectSourceFlags(src, sources, referenceDate);
        if (flagFilter === 'flagged') return flags.length > 0;
        if (flagFilter === 'verified') return src.verificationStatus === 'verified' && !flags.includes('stale');
        if (flagFilter !== 'all') return flags.includes(flagFilter);
        return true;
      }),
    [sources, levelFilter, flagFilter, referenceDate]
  );

  return (
    <section aria-labelledby="ccn-sources-heading">
      <div className="ccn-card">
        <h2 id="ccn-sources-heading">Official sources, freshness & amendment history</h2>
        <p className="ccn-muted">
          Reference evaluation date: <strong>{referenceDate}</strong> · Aging threshold: 90 days · Stale threshold: 180
          days. Superseded, conflicting, incomplete, unavailable, and stale entries stay visible and labelled instead
          of being silently overwritten.
        </p>

        {conflicts.length > 0 && (
          <div className="ccn-banner ccn-banner--disclaimer" role="note">
            <strong>{conflicts.length} active conflict flag(s):</strong>{' '}
            {conflicts.map((c) => `${c.title} — ${c.note}`).join(' | ')}
          </div>
        )}

        <div className="ccn-grid ccn-no-print">
          <label className="ccn-field" htmlFor="ccn-src-level-filter">
            Filter by jurisdiction level
            <select
              id="ccn-src-level-filter"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
            >
              <option value="all">All levels</option>
              {AUTHORITY_LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="ccn-field" htmlFor="ccn-src-flag-filter">
            Filter by provenance / review flag
            <select
              id="ccn-src-flag-filter"
              value={flagFilter}
              onChange={(e) => setFlagFilter(e.target.value)}
            >
              <option value="all">All records ({sources.length})</option>
              <option value="flagged">Any review flag</option>
              <option value="verified">Verified & fresh</option>
              <option value="conflicting">Conflicting</option>
              <option value="superseded">Superseded</option>
              <option value="stale">Stale</option>
              <option value="incomplete">Incomplete</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No sources match this filter"
            message="Reset the jurisdiction or flag filters to view all published and illustrative records."
            actionLabel="Show all sources"
            onAction={() => {
              setLevelFilter('all');
              setFlagFilter('all');
            }}
            compact
          />
        ) : (
          <ul className="ccn-list">
            {filtered.map((src) => {
              const flags = detectSourceFlags(src, sources, referenceDate);
              const freshness = evaluateSourceFreshness(src, referenceDate);
              const vMeta = VERIFICATION_STATUS_META[src.verificationStatus] || VERIFICATION_STATUS_META.unverified;
              const aMeta = AVAILABILITY_STATUS_META[src.availabilityStatus] || AVAILABILITY_STATUS_META.unavailable;
              const safeUrl = sanitizeUrl(src.sourceUrl);
              return (
                <li key={src.id} className="ccn-item-card">
                  <div className="ccn-badges">
                    <span className={`ccn-badge ccn-badge--${vMeta.tone}`}>{vMeta.label}</span>
                    <span className="ccn-badge ccn-badge--muted">{src.jurisdictionLevel.toUpperCase()}</span>
                    <span className="ccn-badge ccn-badge--muted">v{src.version || 1}</span>
                    <span className="ccn-badge ccn-badge--muted">{aMeta.label}</span>
                    {renderFlagBadges(flags)}
                  </div>
                  <h3>{src.title}</h3>
                  <div className="ccn-muted">
                    <strong>Authority:</strong> {src.issuingAuthority} · <strong>Scope:</strong> {src.jurisdictionScope}
                  </div>
                  <div className="ccn-muted">
                    <strong>Published:</strong> {src.publishedDate || 'Not listed'} · <strong>Effective:</strong>{' '}
                    {src.effectiveDate || 'Not listed'} · <strong>Last verified:</strong>{' '}
                    {src.lastVerified || 'Not verified'} ({freshness.message})
                  </div>
                  <div style={{ margin: '0.35rem 0' }}>{src.scopeSummary}</div>
                  {src.conflictNote && (
                    <div className="ccn-warnings" style={{ margin: '0.4rem 0', paddingLeft: '0.8rem' }}>
                      <strong>Conflict notice:</strong> {src.conflictNote}
                    </div>
                  )}
                  {src.supersededBy && (
                    <div className="ccn-muted">
                      <strong>Superseded by:</strong> {src.supersededBy}
                    </div>
                  )}
                  <div>
                    {safeUrl ? (
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                        Open official source ({safeUrl})
                      </a>
                    ) : (
                      <span className="ccn-muted">Source URL unavailable — do not guess or invent a link.</span>
                    )}
                  </div>
                  {src.reviewerNotes && (
                    <div className="ccn-muted" style={{ marginTop: '0.3rem' }}>
                      <strong>Reviewer note:</strong> {src.reviewerNotes}
                    </div>
                  )}
                  {(src.versionHistory || []).length > 0 && (
                    <details style={{ marginTop: '0.45rem' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                        Amendment / version history ({src.versionHistory.length})
                      </summary>
                      <ul className="ccn-history">
                        {src.versionHistory.map((h, idx) => (
                          <li key={`${src.id}-vh-${idx}`}>
                            <strong>v{h.version}</strong> ({h.recordedOn}, {h.status}): {h.summary}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

export function ReviewAndAuditPanel({
  actorRole,
  sources,
  auditLog,
  referenceDate,
  onAddSource,
  onReviewSource,
  onAmendSource,
  reviewFeedback,
  sourceErrors,
  sourceWarnings,
}) {
  const perms = getRolePermissions(actorRole);

  const [newTitle, setNewTitle] = useState('');
  const [newAuthority, setNewAuthority] = useState('');
  const [newLevel, setNewLevel] = useState('state');
  const [newScope, setNewScope] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newPublished, setNewPublished] = useState('');
  const [newEffective, setNewEffective] = useState('');
  const [newVerified, setNewVerified] = useState(referenceDate);
  const [newAvailability, setNewAvailability] = useState('available');
  const [newSummary, setNewSummary] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const [selectedSourceId, setSelectedSourceId] = useState(sources[0]?.id || '');
  const [reviewNote, setReviewNote] = useState('');
  const [supersededBy, setSupersededBy] = useState('');

  const [amendSummary, setAmendSummary] = useState('');
  const [amendEffective, setAmendEffective] = useState('');
  const [amendUrl, setAmendUrl] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    const ok = onAddSource({
      title: newTitle,
      issuingAuthority: newAuthority,
      jurisdictionLevel: newLevel,
      jurisdictionScope: newScope,
      sourceUrl: newUrl,
      publishedDate: newPublished,
      effectiveDate: newEffective,
      lastVerified: newVerified,
      verificationStatus: 'needs_review',
      availabilityStatus: newAvailability,
      scopeSummary: newSummary,
      reviewerNotes: newNotes,
    });
    if (ok) {
      setNewTitle('');
      setNewAuthority('');
      setNewScope('');
      setNewUrl('');
      setNewPublished('');
      setNewEffective('');
      setNewSummary('');
      setNewNotes('');
    }
  };

  const handleAmend = (e) => {
    e.preventDefault();
    const ok = onAmendSource(selectedSourceId, {
      summary: amendSummary,
      effectiveDate: amendEffective,
      sourceUrl: amendUrl,
    });
    if (ok) {
      setAmendSummary('');
      setAmendEffective('');
      setAmendUrl('');
    }
  };

  return (
    <section aria-labelledby="ccn-review-heading">
      <div className="ccn-card">
        <h2 id="ccn-review-heading">Review controls, validation & amendment workflow</h2>
        <div className="ccn-banner ccn-banner--privacy" role="note">
          <strong>Client-side guard notice:</strong> {ROLE_GUARD_NOTICE} Active mode:{' '}
          <strong>{perms.role === 'reviewer' ? 'Reviewer (can draft/flag/amend locally)' : 'Resident (read-only)'}</strong>.
        </div>

        {reviewFeedback && (
          <p className="ccn-banner ccn-banner--status" role="status">
            {reviewFeedback}
          </p>
        )}

        <h3>Add a draft official source record</h3>
        <form onSubmit={handleAdd} noValidate>
          <div className="ccn-grid">
            <label className="ccn-field" htmlFor="ccn-src-title">
              Title *
              <input
                id="ccn-src-title"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-src-auth">
              Issuing authority *
              <input
                id="ccn-src-auth"
                type="text"
                value={newAuthority}
                onChange={(e) => setNewAuthority(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-src-level">
              Jurisdiction level *
              <select
                id="ccn-src-level"
                value={newLevel}
                onChange={(e) => setNewLevel(e.target.value)}
                disabled={!perms.canEditDraftSources}
              >
                {AUTHORITY_LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ccn-field" htmlFor="ccn-src-scope">
              Jurisdiction scope *
              <input
                id="ccn-src-scope"
                type="text"
                placeholder="e.g. Maharashtra SCDRC"
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field ccn-field-wide" htmlFor="ccn-src-url">
              Official https:// source URL *
              <input
                id="ccn-src-url"
                type="url"
                placeholder="https://e-jagriti.gov.in/"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-src-pub">
              Publication date (optional)
              <input
                id="ccn-src-pub"
                type="date"
                value={newPublished}
                onChange={(e) => setNewPublished(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-src-eff">
              Effective date (optional)
              <input
                id="ccn-src-eff"
                type="date"
                value={newEffective}
                onChange={(e) => setNewEffective(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-src-ver">
              Last-verified date *
              <input
                id="ccn-src-ver"
                type="date"
                value={newVerified}
                onChange={(e) => setNewVerified(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-src-avail">
              Availability status
              <select
                id="ccn-src-avail"
                value={newAvailability}
                onChange={(e) => setNewAvailability(e.target.value)}
                disabled={!perms.canEditDraftSources}
              >
                <option value="available">Published online</option>
                <option value="limited">Limited / transition</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </label>
            <label className="ccn-field ccn-field-wide" htmlFor="ccn-src-summary">
              Scope summary
              <textarea
                id="ccn-src-summary"
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
            <label className="ccn-field ccn-field-wide" htmlFor="ccn-src-notes">
              Reviewer notes
              <input
                id="ccn-src-notes"
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                disabled={!perms.canEditDraftSources}
              />
            </label>
          </div>
          {sourceErrors.length > 0 && (
            <ul className="ccn-errors" role="alert">
              {sourceErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          )}
          {sourceWarnings.length > 0 && (
            <ul className="ccn-warnings">
              {sourceWarnings.map((warn) => (
                <li key={warn}>{warn}</li>
              ))}
            </ul>
          )}
          <div className="ccn-actions">
            <button type="submit" className="ccn-btn" disabled={!perms.canEditDraftSources}>
              Validate & add source draft
            </button>
          </div>
        </form>
      </div>

      <div className="ccn-card">
        <h3>Review decision or non-destructive amendment</h3>
        <div className="ccn-grid">
          <label className="ccn-field ccn-field-wide" htmlFor="ccn-sel-source">
            Choose source record
            <select
              id="ccn-sel-source"
              value={selectedSourceId}
              onChange={(e) => setSelectedSourceId(e.target.value)}
            >
              {sources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} (v{s.version || 1} — {s.verificationStatus})
                </option>
              ))}
            </select>
          </label>
          <label className="ccn-field" htmlFor="ccn-review-note">
            Reviewer note
            <input
              id="ccn-review-note"
              type="text"
              maxLength={240}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              disabled={!perms.canApproveOrFlagSources}
            />
          </label>
          <label className="ccn-field" htmlFor="ccn-superseded-by">
            Superseded by (source ID, optional)
            <input
              id="ccn-superseded-by"
              type="text"
              value={supersededBy}
              onChange={(e) => setSupersededBy(e.target.value)}
              disabled={!perms.canApproveOrFlagSources}
            />
          </label>
        </div>
        <div className="ccn-actions">
          <button
            type="button"
            className="ccn-btn"
            disabled={!perms.canApproveOrFlagSources}
            onClick={() => onReviewSource(selectedSourceId, 'verify', reviewNote, supersededBy)}
          >
            Mark verified
          </button>
          <button
            type="button"
            className="ccn-btn ccn-btn--secondary"
            disabled={!perms.canApproveOrFlagSources}
            onClick={() => onReviewSource(selectedSourceId, 'flag_conflict', reviewNote, supersededBy)}
          >
            Flag conflict
          </button>
          <button
            type="button"
            className="ccn-btn ccn-btn--secondary"
            disabled={!perms.canApproveOrFlagSources}
            onClick={() => onReviewSource(selectedSourceId, 'mark_needs_review', reviewNote, supersededBy)}
          >
            Mark needs review
          </button>
          <button
            type="button"
            className="ccn-btn ccn-btn--secondary"
            disabled={!perms.canApproveOrFlagSources}
            onClick={() => onReviewSource(selectedSourceId, 'supersede', reviewNote, supersededBy)}
          >
            Mark superseded
          </button>
          <button
            type="button"
            className="ccn-btn ccn-btn--danger"
            disabled={!perms.canApproveOrFlagSources}
            onClick={() => onReviewSource(selectedSourceId, 'reject', reviewNote, supersededBy)}
          >
            Reject
          </button>
        </div>

        <form onSubmit={handleAmend} style={{ marginTop: '1rem' }} noValidate>
          <div className="ccn-grid">
            <label className="ccn-field ccn-field-wide" htmlFor="ccn-amend-summary">
              Publish amendment summary (archives previous version instead of overwriting)
              <input
                id="ccn-amend-summary"
                type="text"
                value={amendSummary}
                onChange={(e) => setAmendSummary(e.target.value)}
                disabled={!perms.canPublishAmendment}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-amend-eff">
              New effective date (optional)
              <input
                id="ccn-amend-eff"
                type="date"
                value={amendEffective}
                onChange={(e) => setAmendEffective(e.target.value)}
                disabled={!perms.canPublishAmendment}
              />
            </label>
            <label className="ccn-field" htmlFor="ccn-amend-url">
              Updated https:// URL (optional)
              <input
                id="ccn-amend-url"
                type="url"
                value={amendUrl}
                onChange={(e) => setAmendUrl(e.target.value)}
                disabled={!perms.canPublishAmendment}
              />
            </label>
          </div>
          <div className="ccn-actions">
            <button type="submit" className="ccn-btn" disabled={!perms.canPublishAmendment}>
              Publish amendment
            </button>
          </div>
        </form>
      </div>

      <div className="ccn-card">
        <h3>Auditable change history ({auditLog.length})</h3>
        {auditLog.length === 0 ? (
          <EmptyState
            title="No audit events yet"
            message="User actions, source reviews, and amendments will appear here with sensitive values redacted."
            compact
          />
        ) : (
          <ul className="ccn-list">
            {auditLog.map((entry) => (
              <li key={entry.id} className="ccn-item-card">
                <div className="ccn-badges">
                  <span className="ccn-badge ccn-badge--muted">{entry.actorRole}</span>
                  <span className="ccn-badge ccn-badge--muted">{entry.action}</span>
                  <span className="ccn-badge ccn-badge--muted">{entry.targetType}: {entry.targetId}</span>
                </div>
                <div>{entry.summary}</div>
                {entry.note && <div className="ccn-muted">Note: {entry.note}</div>}
                <div className="ccn-muted">{entry.timestamp}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function SummaryAndExportPanel({
  t,
  summaryText,
  onPrint,
  onDownloadTxt,
  onDownloadCsv,
  onDownloadJson,
}) {
  return (
    <section aria-labelledby="ccn-summary-heading">
      <div className="ccn-card">
        <h2 id="ccn-summary-heading">Printable & redacted readiness summary</h2>
        <p className="ccn-muted">
          Exports separate official source references from user-entered notes and scrub sensitive credentials, phone
          numbers, emails, Aadhaar/PAN, bank/UPI details, and full case numbers. CSV cells are formula-injection safe.
        </p>

        <div className="ccn-actions ccn-no-print">
          <button type="button" className="ccn-btn" onClick={onPrint}>
            {t.printSummary}
          </button>
          <button type="button" className="ccn-btn ccn-btn--secondary" onClick={onDownloadTxt}>
            {t.exportTxt}
          </button>
          <button type="button" className="ccn-btn ccn-btn--secondary" onClick={onDownloadCsv}>
            {t.exportCsv}
          </button>
          <button type="button" className="ccn-btn ccn-btn--secondary" onClick={onDownloadJson}>
            {t.exportJson}
          </button>
        </div>

        <pre className="ccn-summary-pre" tabIndex={0} aria-label="Printable readiness summary text">
          {summaryText}
        </pre>
      </div>

      <div className="ccn-card">
        <h2>Plain-language glossary (English / हिंदी)</h2>
        <dl className="ccn-glossary">
          {GLOSSARY.map((item) => (
            <div key={item.term} className="ccn-item-card">
              <dt>
                {item.term} <span className="ccn-muted">({item.hi})</span>
              </dt>
              <dd>{item.plain}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="ccn-card">
        <h2>Related Civic Help Setu consumer tools (no duplication)</h2>
        <ul className="ccn-list">
          {RELATED_PORTAL_TOOLS.map((tool) => (
            <li key={tool.path} className="ccn-item-card">
              <Link to={tool.path}>
                <strong>{tool.title}</strong>
              </Link>
              <div className="ccn-muted">{tool.reason}</div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
