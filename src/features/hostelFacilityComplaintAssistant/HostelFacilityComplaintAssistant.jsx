/**
 * @file HostelFacilityComplaintAssistant.jsx
 * @description Accessible, mobile-friendly, privacy-first complaint and
 * inspection request assistant for government-run student hostels (#8354).
 *
 * Independent informational aid only — does not submit complaints, collect or
 * store private student records, or guarantee authority timelines.
 */

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Info,
  ShieldCheck,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ASSISTANT_META,
  CONCERN_CATEGORIES,
  EMERGENCY_HELPLINES,
  FOLLOW_UP_STEPS,
  HOSTEL_ADMIN_TYPES,
  PRIVACY_RULES,
  STATE_ESCALATION_CHANNELS,
} from './catalog.js';
import { buildSafeDraft, getGuidance, isSafeHttpsUrl } from './assistant.js';
import './assistant.css';

export default function HostelFacilityComplaintAssistant() {
  const [categoryId, setCategoryId] = useState(CONCERN_CATEGORIES[0].id);
  const [hostelTypeId, setHostelTypeId] = useState(HOSTEL_ADMIN_TYPES[0].id);
  const [stateId, setStateId] = useState(STATE_ESCALATION_CHANNELS[0].id);
  const [requestType, setRequestType] = useState('Repair request');
  const [checkedByCategory, setCheckedByCategory] = useState({});
  const [sharedArea, setSharedArea] = useState('');
  const [observedDate, setObservedDate] = useState('');
  const [summary, setSummary] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const { category, hostelType, stateChannel, sources } = useMemo(
    () => getGuidance({ categoryId, hostelTypeId, stateId }),
    [categoryId, hostelTypeId, stateId]
  );

  const checkedIds = useMemo(
    () => checkedByCategory[category.id] || [],
    [checkedByCategory, category.id]
  );
  const totalItems = category.checklist.length;
  const completedCount = checkedIds.length;
  const completionPct = Math.round((completedCount / Math.max(totalItems, 1)) * 100);

  function selectCategory(nextId) {
    setCategoryId(nextId);
    setDraftResult(null);
    const chosen = CONCERN_CATEGORIES.find((item) => item.id === nextId);
    if (chosen) {
      setStatusMessage(`Checklist updated for ${chosen.label}.`);
    }
  }

  function toggleChecklistItem(itemId) {
    setCheckedByCategory((prev) => {
      const current = prev[category.id] || [];
      const next = current.includes(itemId)
        ? current.filter((id) => id !== itemId)
        : [...current, itemId];
      return { ...prev, [category.id]: next };
    });
  }

  function clearChecklist() {
    setCheckedByCategory((prev) => ({ ...prev, [category.id]: [] }));
    setStatusMessage(`Cleared checklist ticks for ${category.label}.`);
  }

  function handlePrepareDraft(event) {
    event.preventDefault();
    const result = buildSafeDraft({
      category,
      hostelType,
      stateChannel,
      requestType,
      sharedArea,
      observedDate,
      summary,
      checkedIds,
    });
    setDraftResult(result);
    if (result.redactedCategories.length > 0) {
      setStatusMessage(
        `Draft created with sensitive items automatically redacted (${result.redactedCategories.join(', ')}). It stays only in this browser session and has not been submitted.`
      );
    } else {
      setStatusMessage(
        'Draft created in this browser session only. It has not been submitted to any authority.'
      );
    }
  }

  function handleResetDraft() {
    setSharedArea('');
    setObservedDate('');
    setSummary('');
    setDraftResult(null);
    setStatusMessage('Draft inputs cleared.');
  }

  async function handleCopyDraft() {
    if (!draftResult?.draft) return;
    try {
      await navigator.clipboard.writeText(draftResult.draft);
      setStatusMessage('Prepared draft copied to clipboard.');
    } catch {
      setStatusMessage('Clipboard unavailable. Use Download draft instead.');
    }
  }

  function handleDownloadDraft() {
    if (!draftResult?.draft || typeof document === 'undefined') return;
    const blob = new Blob([draftResult.draft], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hostel-${category.id}-request-note.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage('Draft downloaded. Review before sharing with an official office.');
  }

  return (
    <div className="hfca-shell">
      <a className="hfca-skip-link" href="#hfca-main">
        Skip to complaint assistant
      </a>

      <StandardPageHeader
        eyebrow="Student & Guardian Hostel Aid"
        badgeText={`Issue #${ASSISTANT_META.issueNumber}`}
        badgeType="accent"
        title={ASSISTANT_META.title}
        subtitle={ASSISTANT_META.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Hostel Facility Complaint Assistant' },
        ]}
      >
        <div className="hfca-meta-bar">
          <span className="hfca-pill hfca-pill--reviewed" data-testid="last-reviewed">
            Last reviewed: {ASSISTANT_META.lastReviewed}
          </span>
          <span className="hfca-pill hfca-pill--privacy">
            <ShieldCheck size={14} aria-hidden="true" /> No private student records collected
          </span>
        </div>
      </StandardPageHeader>

      <main id="hfca-main">
        <div className="hfca-banner hfca-banner--emergency" role="note" aria-label="Emergency helplines">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>Immediate danger? Use emergency services first — do not wait for repair forms.</strong>
            <span>
              For active fire, sparking wires, violent threats, ragging, severe illness, or unsafe
              conditions involving minors, contact official helplines immediately:
            </span>
            <ul className="hfca-helpline-list">
              {EMERGENCY_HELPLINES.map((line) => (
                <li key={line.id}>
                  <strong>{line.number}</strong> {line.label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="hfca-banner hfca-banner--scope" role="note">
          <Info size={20} aria-hidden="true" />
          <div>
            <strong>Scope &amp; privacy notice</strong>
            <span>{ASSISTANT_META.disclaimer}</span>
          </div>
        </div>

        {/* Step 1: Select concern category */}
        <section className="hfca-card" aria-labelledby="hfca-category-heading">
          <div className="hfca-card-head">
            <div>
              <span className="hfca-kicker">Step 1 / Concern category</span>
              <h2 id="hfca-category-heading">What facility issue do you need to report?</h2>
            </div>
          </div>
          <p className="hfca-lead">
            Choose a concern below to get a tailored evidence and information checklist plus the
            right inspection focus.
          </p>

          <div
            className="hfca-category-grid"
            role="group"
            aria-label="Essential hostel facility concern categories"
          >
            {CONCERN_CATEGORIES.map((item) => {
              const selected = item.id === category.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="hfca-category-btn"
                  aria-pressed={selected}
                  onClick={() => selectCategory(item.id)}
                >
                  <strong>{item.label}</strong>
                  <span>{item.shortSummary}</span>
                </button>
              );
            })}
          </div>

          <div className="hfca-urgency">
            <strong>Safety &amp; inspection note ({category.label}): </strong>
            {category.urgencyNote}
          </div>
        </section>

        {/* Step 2: Category-specific checklist */}
        <section className="hfca-card" aria-labelledby="hfca-checklist-heading">
          <div className="hfca-card-head">
            <div>
              <span className="hfca-kicker">Step 2 / Evidence &amp; information checklist</span>
              <h2 id="hfca-checklist-heading">{category.label} reporting checklist</h2>
            </div>
            <div className="hfca-progress-wrap">
              <span className="hfca-progress-badge">
                {completedCount}/{totalItems} ready ({completionPct}%)
              </span>
              <button type="button" className="hfca-link-btn" onClick={clearChecklist}>
                Clear ticks
              </button>
            </div>
          </div>
          <p className="hfca-lead">
            <strong>What an inspector typically checks:</strong> {category.inspectionFocus}
          </p>

          <div
            className="hfca-progress-bar"
            role="progressbar"
            aria-label={`${category.label} checklist progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={completionPct}
          >
            <span style={{ width: `${completionPct}%` }} />
          </div>

          <div className="hfca-checklist">
            {category.checklist.map((item) => {
              const done = checkedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={done ? 'hfca-check hfca-check--done' : 'hfca-check'}
                >
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </span>
                  {done && <CheckCircle2 size={18} aria-hidden="true" />}
                </label>
              );
            })}
          </div>

          <div className="hfca-avoid" role="note">
            <strong>Do not publish or share:</strong> {category.avoidSharing}
            <ul>
              {PRIVACY_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Step 3: Hostel administration & escalation ladder */}
        <section className="hfca-card" aria-labelledby="hfca-channel-heading">
          <div className="hfca-card-head">
            <div>
              <span className="hfca-kicker">Step 3 / Who to contact</span>
              <h2 id="hfca-channel-heading">Identify hostel administration and escalation channel</h2>
            </div>
          </div>
          <p className="hfca-lead">
            Exact complaint desks depend on who runs the hostel and your State/UT. Choose both
            below to view your first contact and next escalation step.
          </p>

          <div className="hfca-form-grid">
            <label className="hfca-field" htmlFor="hfca-hostel-type">
              Hostel administration type
              <select
                id="hfca-hostel-type"
                className="hfca-select"
                value={hostelTypeId}
                onChange={(event) => setHostelTypeId(event.target.value)}
              >
                {HOSTEL_ADMIN_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="hfca-field" htmlFor="hfca-state">
              State / Union Territory
              <select
                id="hfca-state"
                className="hfca-select"
                value={stateId}
                onChange={(event) => setStateId(event.target.value)}
              >
                {STATE_ESCALATION_CHANNELS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="hfca-ladder">
            <article className="hfca-ladder-step">
              <span className="hfca-step-tag">First contact</span>
              <h3>{hostelType.firstContact.role}</h3>
              <p>{hostelType.firstContact.how}</p>
            </article>
            <article className="hfca-ladder-step">
              <span className="hfca-step-tag">Next escalation step</span>
              <h3>{hostelType.nextEscalation.role}</h3>
              <p>{hostelType.nextEscalation.how}</p>
            </article>
            <article className="hfca-ladder-step">
              <span className="hfca-step-tag">District / department level</span>
              <h3>{hostelType.departmentEscalation.role}</h3>
              <p>{hostelType.departmentEscalation.how}</p>
            </article>
          </div>

          <div className="hfca-portal-box">
            <strong>Category-specific department:</strong> {category.departmentHint}
            <br />
            <strong>District desk ({stateChannel.name}):</strong> {stateChannel.districtDesk}
            <br />
            <strong>State grievance channel: </strong>
            {isSafeHttpsUrl(stateChannel.portalUrl) ? (
              <a href={stateChannel.portalUrl} target="_blank" rel="noopener noreferrer">
                {stateChannel.portalName} <ExternalLink size={14} aria-hidden="true" />
              </a>
            ) : (
              <span>{stateChannel.portalName}</span>
            )}
            <br />
            <small>
              {stateChannel.note} (Catalog source date: {stateChannel.catalogLastVerified}.)
            </small>
          </div>
        </section>

        {/* Step 4: Plain-language acknowledgement, follow-up & escalation */}
        <section className="hfca-card" aria-labelledby="hfca-followup-heading">
          <div className="hfca-card-head">
            <div>
              <span className="hfca-kicker">Step 4 / Plain-language process</span>
              <h2 id="hfca-followup-heading">Acknowledgement, follow-up and escalation steps</h2>
            </div>
          </div>
          <ol className="hfca-steps-list">
            {FOLLOW_UP_STEPS.map((step) => (
              <li key={step.stage}>
                <span className="hfca-step-tag">
                  {step.stage} · {step.window}
                </span>
                <strong>{step.title}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Step 5: Optional session-only non-sensitive note builder */}
        <section className="hfca-card" aria-labelledby="hfca-draft-heading">
          <div className="hfca-card-head">
            <div>
              <span className="hfca-kicker">Step 5 / Session-only preparation</span>
              <h2 id="hfca-draft-heading">Build a non-sensitive repair or inspection note</h2>
            </div>
          </div>
          <p className="hfca-lead">
            Optional: prepare a plain-text draft to copy into an official register, email, or
            grievance portal. This form intentionally has no student name, roll number, room number,
            phone, Aadhaar, or file-upload fields, and nothing is saved after you leave this page.
          </p>

          <form onSubmit={handlePrepareDraft}>
            <div className="hfca-form-grid">
              <label className="hfca-field" htmlFor="hfca-request-type">
                Request type
                <select
                  id="hfca-request-type"
                  className="hfca-select"
                  value={requestType}
                  onChange={(event) => setRequestType(event.target.value)}
                >
                  <option value="Repair request">Repair request</option>
                  <option value="Inspection request">Inspection request</option>
                  <option value="Follow-up on pending complaint">
                    Follow-up on pending complaint
                  </option>
                </select>
              </label>

              <label className="hfca-field" htmlFor="hfca-observed-date">
                Date observed (optional)
                <input
                  id="hfca-observed-date"
                  type="date"
                  className="hfca-input"
                  value={observedDate}
                  onChange={(event) => setObservedDate(event.target.value)}
                />
              </label>

              <label className="hfca-field hfca-field--full" htmlFor="hfca-shared-area">
                Shared area or floor (avoid exact room/bed numbers)
                <input
                  id="hfca-shared-area"
                  type="text"
                  className="hfca-input"
                  maxLength={160}
                  placeholder="Example: Floor 2 east wing washroom corridor"
                  value={sharedArea}
                  onChange={(event) => setSharedArea(event.target.value)}
                />
              </label>

              <label className="hfca-field hfca-field--full" htmlFor="hfca-summary">
                Factual description (do not include names, phones, IDs, or medical records)
                <textarea
                  id="hfca-summary"
                  className="hfca-textarea"
                  maxLength={600}
                  placeholder="Describe what is broken or unsafe, since when, and approximately how many residents are affected."
                  value={summary}
                  onChange={(event) => setSummary(event.target.value)}
                />
              </label>
            </div>

            <div className="hfca-actions">
              <button type="submit" className="hfca-btn">
                <ClipboardList size={16} aria-hidden="true" /> Prepare note
              </button>
              <button
                type="button"
                className="hfca-btn hfca-btn--secondary"
                onClick={handleResetDraft}
              >
                Reset note
              </button>
            </div>
          </form>

          {statusMessage && (
            <p
              className={
                draftResult?.redactedCategories?.length
                  ? 'hfca-status hfca-status--warning'
                  : 'hfca-status'
              }
              role="status"
              aria-live="polite"
            >
              {statusMessage}
            </p>
          )}

          {draftResult?.draft && (
            <div className="hfca-draft-box">
              <h3>Prepared note (local session only — review before submitting)</h3>
              <pre>{draftResult.draft}</pre>
              <div className="hfca-actions">
                <button type="button" className="hfca-btn" onClick={handleCopyDraft}>
                  <Copy size={16} aria-hidden="true" /> Copy note
                </button>
                <button
                  type="button"
                  className="hfca-btn hfca-btn--secondary"
                  onClick={handleDownloadDraft}
                >
                  <Download size={16} aria-hidden="true" /> Download .txt
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Step 6: Official contact, grievance links & source attribution */}
        <section className="hfca-card" aria-labelledby="hfca-sources-heading">
          <div className="hfca-card-head">
            <div>
              <span className="hfca-kicker">Step 6 / Source attribution</span>
              <h2 id="hfca-sources-heading">Official contacts and grievance links</h2>
            </div>
            <span className="hfca-pill hfca-pill--reviewed">
              Last reviewed: {ASSISTANT_META.lastReviewed}
            </span>
          </div>
          <p className="hfca-lead">{ASSISTANT_META.reviewNote}</p>

          <div className="hfca-source-grid">
            {sources.map((src) => (
              <article key={src.id} className="hfca-source-item">
                {isSafeHttpsUrl(src.url) ? (
                  <a href={src.url} target="_blank" rel="noopener noreferrer">
                    {src.title} <ExternalLink size={14} aria-hidden="true" />
                  </a>
                ) : (
                  <strong>{src.title}</strong>
                )}
                <small>
                  <strong>Authority:</strong> {src.authority}
                </small>
                <small>{src.scope}</small>
                <small>Catalog last-verified: {src.catalogLastVerified}</small>
              </article>
            ))}
          </div>
        </section>

        <footer className="hfca-footer">
          <strong>Source &amp; freshness note:</strong> {ASSISTANT_META.reviewNote}{' '}
          {ASSISTANT_META.disclaimer}
        </footer>
      </main>
    </div>
  );
}
