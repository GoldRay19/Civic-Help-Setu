import { useEffect, useMemo, useState } from 'react';
import {
  AUTHORITY_REFERENCES,
  CATEGORIES,
  EMERGENCY_CHANNELS,
  EMPTY_FOLLOW_UP,
  FEATURE,
  FOLLOW_UP_STEPS,
  INFO_TO_RETAIN,
  ISSUE_TOPICS,
  PARK_SETTINGS,
  REPORTING_CHECKLIST,
} from './data.js';
import {
  buildReportSummary,
  filterChecklist,
  filterIssueTopics,
  findResponsibleAuthority,
  getChecklistProgress,
  isValidHttpsUrl,
  readDraft,
  validateFollowUpEntry,
} from './engine.js';
import './workspace.css';

const STORAGE_KEY = [FEATURE.slug, 'draft', 'v1'].join(':');

function createEntryId() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    [Date.now(), Math.random().toString(36).slice(2)].join('-')
  );
}

function emptyDraft() {
  return {
    parkSettingId: 'urban-municipal',
    parkLocation: '',
    checked: [],
    notes: '',
    followUps: [],
  };
}

function loadInitialDraft() {
  if (typeof window === 'undefined') return emptyDraft();
  return readDraft(window.localStorage, STORAGE_KEY);
}

function downloadSummaryFile(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Workspace() {
  const [draft, setDraft] = useState(loadInitialDraft);
  const [activeCategory, setActiveCategory] = useState('all');
  const [issueQuery, setIssueQuery] = useState('');
  const [followUpForm, setFollowUpForm] = useState(EMPTY_FOLLOW_UP);
  const [formErrors, setFormErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      setStatusMessage(
        'Browser storage is unavailable. Download your summary before leaving this page.',
      );
    }
  }, [draft]);

  const selectedCategoryInfo = CATEGORIES.find((cat) => cat.id === activeCategory) || null;
  const matchedAuthority = findResponsibleAuthority(draft.parkSettingId);

  const visibleTopics = useMemo(
    () => filterIssueTopics(ISSUE_TOPICS, activeCategory, issueQuery),
    [activeCategory, issueQuery],
  );

  const visibleChecklist = useMemo(
    () => filterChecklist(REPORTING_CHECKLIST, activeCategory),
    [activeCategory],
  );

  const overallProgress = getChecklistProgress(REPORTING_CHECKLIST, draft.checked);
  const emergencyPrimary = EMERGENCY_CHANNELS[0];

  function toggleChecklistItem(itemId) {
    setDraft((current) => ({
      ...current,
      checked: current.checked.includes(itemId)
        ? current.checked.filter((id) => id !== itemId)
        : [...current.checked, itemId],
    }));
  }

  function handleSaveFollowUp(event) {
    event.preventDefault();
    const validation = validateFollowUpEntry(followUpForm);
    setFormErrors(validation.errors);
    if (!validation.valid) return;

    setDraft((current) => ({
      ...current,
      followUps: [
        ...current.followUps,
        {
          ...followUpForm,
          referenceId: followUpForm.referenceId.trim(),
          parkName: followUpForm.parkName.trim(),
          authority: followUpForm.authority.trim(),
          id: createEntryId(),
        },
      ],
    }));
    setFollowUpForm(EMPTY_FOLLOW_UP);
    setFormErrors([]);
    setStatusMessage('Complaint reference saved on this device for follow-up.');
  }

  function updateFollowUpStatus(entryId, nextStatus) {
    setDraft((current) => ({
      ...current,
      followUps: current.followUps.map((item) =>
        item.id === entryId ? { ...item, status: nextStatus } : item,
      ),
    }));
  }

  function removeFollowUp(entryId) {
    setDraft((current) => ({
      ...current,
      followUps: current.followUps.filter((item) => item.id !== entryId),
    }));
  }

  function handleDownloadSummary() {
    const text = buildReportSummary(FEATURE, REPORTING_CHECKLIST, draft);
    downloadSummaryFile([FEATURE.slug, 'summary.txt'].join('-'), text);
    setStatusMessage('Preparation summary downloaded.');
  }

  async function handleCopySummary() {
    const text = buildReportSummary(FEATURE, REPORTING_CHECKLIST, draft);
    try {
      await navigator.clipboard.writeText(text);
      setStatusMessage('Report summary copied.');
    } catch {
      setStatusMessage('Could not copy automatically. Use Download summary instead.');
    }
  }

  function handleClearDraft() {
    if (!window.confirm('Clear your saved checklist, notes, and complaint references?')) return;
    setDraft(emptyDraft());
    setStatusMessage('Local draft cleared.');
  }

  return (
    <main className="park-guide">
      <header className="park-guide-hero">
        <p className="park-guide-eyebrow">Civic Grievance Guide</p>
        <h1>{FEATURE.title}</h1>
        <p className="park-guide-lead">{FEATURE.summary}</p>
        <div className="park-guide-disclaimer">
          <strong>Important:</strong> {FEATURE.disclaimer}
        </div>
      </header>

      <section
        className="park-guide-emergency"
        aria-labelledby="immediate-hazard-heading"
        role="region"
      >
        <h2 id="immediate-hazard-heading">Immediate hazards: use official emergency channels</h2>
        <p>{FEATURE.emergencyNotice}</p>
        <p className="park-guide-muted">
          <strong>Attributed channel:</strong> {emergencyPrimary.name} —{' '}
          {emergencyPrimary.attribution} ({emergencyPrimary.jurisdiction}). {emergencyPrimary.note}
        </p>
        <div className="park-guide-emergency-actions">
          <a className="park-guide-call-btn" href="tel:112">
            Call 112 (Emergency)
          </a>
          {isValidHttpsUrl(emergencyPrimary.url) && (
            <a
              className="park-guide-emergency-link"
              href={emergencyPrimary.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Visit 112.gov.in (Official ERSS portal)
            </a>
          )}
        </div>
      </section>

      <div className="park-guide-stack">
        <section className="park-guide-panel" aria-labelledby="categories-heading">
          <div className="park-guide-section-head">
            <div>
              <p className="park-guide-eyebrow">Step 1</p>
              <h2 id="categories-heading">Choose the issue category</h2>
            </div>
            <span className="park-guide-muted">{visibleTopics.length} topics shown</span>
          </div>
          <p className="park-guide-muted">
            Select Accessibility, Maintenance, or Immediate hazards to filter both the problem guide
            and the reporting checklist below.
          </p>

          <div
            className="park-guide-tabs"
            role="tablist"
            aria-label="Park issue categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              className={'park-guide-tab ' + (activeCategory === 'all' ? 'is-active' : '')}
              onClick={() => setActiveCategory('all')}
            >
              All categories
            </button>
            {CATEGORIES.map((category) => (
              <button
                key={category.id}
                type="button"
                role="tab"
                data-category={category.id}
                aria-selected={activeCategory === category.id}
                className={
                  'park-guide-tab ' + (activeCategory === category.id ? 'is-active' : '')
                }
                onClick={() => setActiveCategory(category.id)}
              >
                {category.label}
              </button>
            ))}
          </div>

          {selectedCategoryInfo && (
            <div className="park-guide-cat-note" data-category={selectedCategoryInfo.id}>
              <strong>{selectedCategoryInfo.label}:</strong> {selectedCategoryInfo.description}{' '}
              <span>{selectedCategoryInfo.responseHint}</span>
            </div>
          )}

          <label className="park-guide-field">
            <span>Search park problems</span>
            <input
              type="search"
              value={issueQuery}
              onChange={(event) => setIssueQuery(event.target.value)}
              placeholder="Try swing, ramp, toilet, light, waste, wire…"
            />
          </label>

          <div className="park-guide-issue-grid">
            {visibleTopics.map((topic) => {
              const catMeta = CATEGORIES.find((cat) => cat.id === topic.category);
              return (
                <article className="park-guide-card" key={topic.id}>
                  <span className="park-guide-badge" data-category={topic.category}>
                    {catMeta ? catMeta.label : topic.category}
                  </span>
                  <h3>{topic.title}</h3>
                  <p>{topic.examples}</p>
                  <p>
                    <strong>Likely unit:</strong> {topic.likelyUnit}
                  </p>
                  <p>
                    <strong>What to note:</strong> {topic.whatToNote}
                  </p>
                  <p className="park-guide-muted">
                    <strong>Safe evidence:</strong> {topic.safeEvidence}
                  </p>
                </article>
              );
            })}
            {visibleTopics.length === 0 && (
              <p className="park-guide-muted">
                No park issues match that search in the selected category.
              </p>
            )}
          </div>
        </section>

        <section className="park-guide-panel" aria-labelledby="authority-finder-heading">
          <p className="park-guide-eyebrow">Step 2</p>
          <h2 id="authority-finder-heading">Find the responsible authority by park location</h2>
          <p className="park-guide-muted">
            Enter your park location and pick the setting that matches the entrance board or local
            neighbourhood.
          </p>

          <div className="park-guide-grid-2">
            <label className="park-guide-field">
              <span>Park name, ward, or city / village</span>
              <input
                type="text"
                value={draft.parkLocation}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, parkLocation: event.target.value }))
                }
                placeholder="Example: Ward 12 Children’s Park, Gate 2, Pune 411004"
              />
            </label>

            <label className="park-guide-field">
              <span>Type of park location</span>
              <select
                value={draft.parkSettingId}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, parkSettingId: event.target.value }))
                }
              >
                {PARK_SETTINGS.map((setting) => (
                  <option key={setting.id} value={setting.id}>
                    {setting.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="park-guide-authority-result" aria-live="polite">
            <h3>Likely authority: {matchedAuthority.primaryAuthority}</h3>
            {draft.parkLocation.trim() && (
              <p>
                <strong>Location noted:</strong> {draft.parkLocation.trim()}
              </p>
            )}
            <p>{matchedAuthority.description}</p>
            <p>
              <strong>How to confirm locally:</strong> {matchedAuthority.whereToConfirm}
            </p>
            <p>
              <strong>Where to submit:</strong> {matchedAuthority.recommendedChannel}
            </p>
            <p className="park-guide-muted">
              <strong>If ownership is disputed or delayed:</strong> {matchedAuthority.fallbackNote}
            </p>
          </div>
        </section>

        <section className="park-guide-panel" aria-labelledby="checklist-heading">
          <div className="park-guide-section-head">
            <div>
              <p className="park-guide-eyebrow">Step 3</p>
              <h2 id="checklist-heading">Short mobile reporting checklist</h2>
            </div>
            <span>
              {overallProgress.complete}/{overallProgress.total} complete · {overallProgress.percent}%
            </span>
          </div>
          <p className="park-guide-muted">
            Plain-language check before you submit. Items are saved only in this browser. Keep
            evidence safe and protect privacy.
          </p>

          <div
            className="park-guide-progress-bar"
            role="progressbar"
            aria-valuenow={overallProgress.percent}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Reporting checklist progress"
          >
            <span style={{ width: overallProgress.percent + '%' }} />
          </div>
          <p className="park-guide-muted">
            {overallProgress.requiredComplete} of {overallProgress.required} required items checked.
          </p>

          <div className="park-guide-checklist">
            {visibleChecklist.map((item) => {
              const isDone = draft.checked.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={'park-guide-check ' + (isDone ? 'is-done' : '')}
                >
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span className="park-guide-check-body">
                    <strong>{item.label}</strong>
                    <small>
                      {item.step} · {item.required ? 'Required' : 'Helpful'} — {item.plainTip}
                    </small>
                  </span>
                </label>
              );
            })}
          </div>

          <label className="park-guide-field">
            <span>Short notes (non-sensitive only)</span>
            <textarea
              maxLength={1000}
              value={draft.notes}
              onChange={(event) =>
                setDraft((current) => ({ ...current, notes: event.target.value }))
              }
              placeholder="Write 2–3 lines describing the problem and landmark. Do not enter passwords, OTPs, or personal ID numbers."
            />
          </label>

          <div className="park-guide-actions">
            <button type="button" className="park-guide-btn" onClick={handleCopySummary}>
              Copy summary
            </button>
            <button
              type="button"
              className="park-guide-btn is-secondary"
              onClick={handleDownloadSummary}
            >
              Download summary
            </button>
            <button
              type="button"
              className="park-guide-btn is-secondary"
              onClick={() => window.print()}
            >
              Print checklist
            </button>
            <button
              type="button"
              className="park-guide-btn is-danger"
              onClick={handleClearDraft}
            >
              Clear saved draft
            </button>
          </div>
          {statusMessage && (
            <p className="park-guide-status" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}
        </section>

        <section className="park-guide-panel" aria-labelledby="followup-heading">
          <p className="park-guide-eyebrow">Step 4</p>
          <h2 id="followup-heading">Complaint reference and follow-up steps</h2>
          <p className="park-guide-muted">
            Getting a reference number is the key to following up if repairs or accessibility fixes
            stall.
          </p>

          <ol className="park-guide-steps">
            {FOLLOW_UP_STEPS.map((item) => (
              <li className="park-guide-step" key={item.step}>
                <strong>
                  {item.step}. {item.title}
                </strong>
                <span>{item.detail}</span>
              </li>
            ))}
          </ol>

          <div className="park-guide-retain-box">
            <h3>What information to keep for follow-up</h3>
            <ul>
              {INFO_TO_RETAIN.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>

          <form
            className="park-guide-followup-form"
            onSubmit={handleSaveFollowUp}
            noValidate
          >
            <h3>Save a complaint reference on this device (optional)</h3>
            <p className="park-guide-muted">
              Private local reminder only — this does not submit to or check any government portal.
            </p>
            <div className="park-guide-grid-2">
              <label className="park-guide-field">
                <span>Complaint / ticket reference number</span>
                <input
                  type="text"
                  value={followUpForm.referenceId}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({ ...current, referenceId: event.target.value }))
                  }
                  placeholder="Example: ULB-2026-00412"
                />
              </label>

              <label className="park-guide-field">
                <span>Park name or gate landmark</span>
                <input
                  type="text"
                  value={followUpForm.parkName}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({ ...current, parkName: event.target.value }))
                  }
                  placeholder="Example: Sector 7 Park, North Gate"
                />
              </label>

              <label className="park-guide-field">
                <span>Authority or department</span>
                <input
                  type="text"
                  value={followUpForm.authority}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({ ...current, authority: event.target.value }))
                  }
                  placeholder="Example: Municipal Horticulture Wing"
                />
              </label>

              <label className="park-guide-field">
                <span>Category</span>
                <select
                  value={followUpForm.category}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({ ...current, category: event.target.value }))
                  }
                >
                  {CATEGORIES.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="park-guide-field">
                <span>Date submitted</span>
                <input
                  type="date"
                  value={followUpForm.submittedDate}
                  onChange={(event) =>
                    setFollowUpForm((current) => ({
                      ...current,
                      submittedDate: event.target.value,
                    }))
                  }
                />
              </label>
            </div>

            {formErrors.length > 0 && (
              <ul className="park-guide-errors" role="alert">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}

            <div className="park-guide-actions">
              <button type="submit" className="park-guide-btn">
                Save complaint reference
              </button>
            </div>
          </form>

          {draft.followUps.length > 0 && (
            <div className="park-guide-record-list" aria-label="Saved complaint references">
              {draft.followUps.map((entry) => (
                <div className="park-guide-record" key={entry.id}>
                  <div className="park-guide-record-meta">
                    <strong>{entry.referenceId}</strong>
                    <span>
                      {entry.parkName} · {entry.authority}
                    </span>
                    <small className="park-guide-muted">
                      Category: {entry.category} · Submitted:{' '}
                      {entry.submittedDate || 'date not recorded'}
                    </small>
                  </div>
                  <div className="park-guide-record-actions">
                    <select
                      aria-label={'Status for ' + entry.referenceId}
                      value={entry.status}
                      onChange={(event) => updateFollowUpStatus(entry.id, event.target.value)}
                    >
                      <option value="Open">Open</option>
                      <option value="Follow-up due">Follow-up due</option>
                      <option value="Escalated">Escalated</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                    <button
                      type="button"
                      className="park-guide-btn is-secondary"
                      onClick={() => removeFollowUp(entry.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="park-guide-panel" aria-labelledby="references-heading">
          <p className="park-guide-eyebrow">Official Attribution</p>
          <h2 id="references-heading">Attributed authorities and official portals</h2>
          <p className="park-guide-muted">
            Every reference below names its issuing authority, jurisdiction, and purpose. Always
            check your local municipal or State portal for ward-specific park maintenance numbers.
          </p>

          <div className="park-guide-ref-grid">
            {AUTHORITY_REFERENCES.map((ref) => (
              <article className="park-guide-ref-card" key={ref.id}>
                <h3>{ref.title}</h3>
                <p>
                  <strong>Authority:</strong> {ref.authority}
                </p>
                <p>
                  <strong>Jurisdiction:</strong> {ref.jurisdiction}
                </p>
                <p>{ref.role}</p>
                <p className="park-guide-muted">{ref.attributionNote}</p>
                {isValidHttpsUrl(ref.url) && (
                  <a href={ref.url} target="_blank" rel="noopener noreferrer">
                    {ref.url}
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
