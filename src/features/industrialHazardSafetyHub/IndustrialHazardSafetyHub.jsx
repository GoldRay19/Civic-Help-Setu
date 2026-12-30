import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CHECKLIST,
  CONCERNS,
  CORRECTION_ISSUE_TYPES,
  CORRECTION_TRACKER_URL,
  LOCAL_AREAS,
  PRIVACY_REMINDERS,
  REGIONS,
  RULE_VERSION,
  SOURCES,
  STAGES,
} from './catalog.js';
import {
  buildChecklist,
  buildCorrectionReport,
  resolveGuide,
  sourceFreshnessMeta,
  validateChoices,
} from './engine.js';
import './workspace.css';

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY_CONFLICTS = [];
const initial = { urgency: '', region: '', concern: '', stage: '', localArea: '' };
const labels = {
  urgency: 'Is anyone in immediate danger?',
  region: 'State or territory',
  concern: 'What is the concern?',
  stage: 'Current reporting stage',
  localArea: 'Municipal area, if applicable',
};
const options = {
  urgency: ['Immediate danger', 'No immediate danger', 'Unsure'],
  region: REGIONS,
  concern: CONCERNS,
  stage: STAGES,
  localArea: LOCAL_AREAS,
};
const STATUS_LABELS = {
  verified: 'Verified',
  stale: 'Outdated (stale)',
  conflicting: 'Conflicting (under review)',
  unverified: 'Unverified',
  unavailable: 'Unavailable',
};

function SourceBadge({ status, isNearStale }) {
  const tone = isNearStale ? 'near-stale' : status;
  const label = isNearStale ? 'Verified · re-check soon' : (STATUS_LABELS[status] || status);
  return <span className={'ih-badge ih-badge-' + tone}>{label}</span>;
}

function SourceInlineRef({ source }) {
  const meta = source.meta || {};
  const label = STATUS_LABELS[source.status] || source.status;
  return (
    <div className="ih-inline-source">
      <div className="ih-source-row">
        <strong>{source.title || 'Source unavailable'}</strong>
        <SourceBadge status={source.status} isNearStale={meta.isNearStale} />
      </div>
      <p className="ih-meta">
        <span>{source.level}</span> · <span>{source.authority}</span> · <span>{source.geography}</span>
      </p>
      <p className="ih-meta">
        Last verified: <strong>{source.verified || 'unknown'}</strong>
        {meta.ageDays !== null && meta.ageDays !== undefined ? ` (${meta.ageDays}d ago)` : ''}
        {' · '}Rule version: <code>{source.ruleVersion || RULE_VERSION}</code>
        {' · '}Source version: {source.version || 'Unknown'}
      </p>
      <p className="ih-meta">Publication date: {source.published || 'Not stated on the page'}</p>
      {source.status === 'verified' ? (
        <>
          <p className="ih-url">{source.url}</p>
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={'Open ' + source.title + ' (new tab)'}
          >
            Open official page (new tab)
          </a>
        </>
      ) : source.status === 'stale' && meta.displayUrl ? (
        <>
          <p className="ih-url">{meta.displayUrl} — Outdated; verify directly before relying.</p>
          <p className="ih-meta ih-warn-text">{meta.explanation}</p>
        </>
      ) : (
        <p className="ih-meta ih-warn-text">
          Link withheld pending source review ({label}). {meta.explanation || ''}
        </p>
      )}
    </div>
  );
}

function SourceCard({ source }) {

  return (
    <li className="ih-source-card">
      <SourceInlineRef source={source} />
    </li>
  );

  const freshness = source.status === 'verified' ? 'verified recently' :
    source.status === 'stale' ? 'last checked ' + (source.verified ? new Date(source.verified).toLocaleDateString() : 'unknown date') :
    source.status === 'unavailable' ? 'unavailable' :
    'under review';
  return <li>
    <strong>{source.title || 'Source unavailable'}</strong>
    <p>{source.authority} · {source.geography}</p>
    <p>Status: {freshness}</p>
    <p>Version: {source.version || 'Version unknown'}</p>
    <p>{source.status === 'verified' ? 'Publication date: ' + (source.published || 'Not stated on the page') : 'Link withheld pending source review'}</p>
    {source.status === 'verified' && source.url && <a href={source.url} target="_blank" rel="noreferrer" aria-label={'Open ' + source.title + ' (new tab)'}>Open official page (new tab)</a>}
  </li>;

}

function StepIndicator({ step }) {
  const steps = [
    { id: 1, label: 'Safety check' },
    { id: 2, label: 'Jurisdiction & stage' },
    { id: 3, label: 'Guidance & sources' },
    { id: 4, label: 'Checklist & escalation' },
  ];
  return (
    <nav aria-label="Workflow steps" className="ih-stepper">
      <ol>
        {steps.map((item) => {
          const state = item.id < step ? 'done' : item.id === step ? 'current' : 'upcoming';
          return (
            <li
              key={item.id}
              className={'ih-step ih-step-' + state}
              aria-current={item.id === step ? 'step' : undefined}
            >
              <span className="ih-step-num" aria-hidden="true">{item.id}</span>
              <span>{item.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default function IndustrialHazardSafetyHub({
  sources = SOURCES,
  conflicts = EMPTY_CONFLICTS,
  referenceDate,
  loading = false,
  error = null,
} = {}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [checked, setChecked] = useState({});
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false);
  const [wasOffline, setWasOffline] = useState(false);
  const [message, setMessage] = useState('');
  const [corrSourceId, setCorrSourceId] = useState('');
  const [corrIssueType, setCorrIssueType] = useState('');
  const [corrMessage, setCorrMessage] = useState('');
  const resultHeading = useRef(null);
  const formHeading = useRef(null);

  const activeDate = referenceDate || today();
  const guide = useMemo(
    () => resolveGuide(values, activeDate, sources, conflicts),
    [values, activeDate, sources, conflicts],
  );
  const emergencyMeta = useMemo(
    () => sourceFreshnessMeta(sources.emergency, activeDate, conflicts.includes('emergency')),
    [sources, activeDate, conflicts],
  );
  const urgent = values.urgency === 'Immediate danger' || values.urgency === 'Unsure';
  const checkedCount = Object.values(checked).filter(Boolean).length;
  const currentStep = !values.urgency || urgent ? 1 : submitted ? (checkedCount > 0 ? 4 : 3) : 2;
  const errorKeys = Object.keys(errors).filter((key) => Boolean(errors[key]));
  const corrPreview = corrSourceId && corrIssueType
    ? buildCorrectionReport({
        sourceId: corrSourceId,
        issueType: corrIssueType,
        region: values.region,
        sources,
        today: activeDate,
        conflicts,
      })
    : '';

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true);
      setWasOffline(true);
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (submitted) resultHeading.current?.focus();
  }, [submitted]);

  function change(event) {
    const { name, value } = event.target;
    setValues((old) => ({
      ...old,
      ...(['region', 'concern'].includes(name) ? { localArea: '' } : {}),
      [name]: value,
    }));
    setErrors((old) => ({ ...old, [name]: undefined }));
    setSubmitted(false);
    setChecked({});
    setMessage('');
  }

  function submit(event) {
    event.preventDefault();
    const next = validateChoices(values);
    setErrors(next);
    const firstKey = Object.keys(next)[0];
    if (firstKey) {
      document.getElementById('industrial-' + firstKey)?.focus();
      return;
    }
    setSubmitted(true);
    setMessage('');
  }

  function editSelections() {
    setSubmitted(false);
    setMessage('');
    window.requestAnimationFrame?.(() => formHeading.current?.focus());
  }

  function reset() {
    setValues(initial);
    setErrors({});
    setSubmitted(false);
    setChecked({});
    setMessage('');
    setCorrSourceId('');
    setCorrIssueType('');
    setCorrMessage('');
  }

  function triggerDownload(content, filename, onSuccess) {
    try {
      const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      onSuccess();
    } catch {
      setMessage('Download unavailable. You can print the checklist instead.');
    }
  }

  function download() {
    const content = buildChecklist(values, checked, activeDate, sources, conflicts);
    if (!content) {
      setMessage('A checklist is unavailable for this selection.');
      return;
    }
    triggerDownload(content, 'industrial-safety-checklist.txt', () => {
      setMessage('Checklist prepared for download. Keep personal records private.');
    });
  }

  function downloadCorrection() {
    if (!corrPreview) {
      setCorrMessage('Choose both a source and an issue type before downloading.');
      return;
    }
    try {
      const url = URL.createObjectURL(new Blob([corrPreview], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'industrial-source-correction.txt';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCorrMessage('Privacy-safe correction note downloaded. Review it before sharing publicly.');
    } catch {
      setCorrMessage('Download unavailable. Select and copy the preview text manually.');
    }
  }

  async function copyCorrection() {
    if (!corrPreview) {
      setCorrMessage('Choose both a source and an issue type before copying.');
      return;
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(corrPreview);
        setCorrMessage('Correction note copied to clipboard.');
      } else {
        setCorrMessage('Clipboard unavailable. Download or select the preview text manually.');
      }
    } catch {
      setCorrMessage('Clipboard unavailable. Download or select the preview text manually.');
    }
  }

  function toggleItem(key, isChecked) {
    setChecked((old) => ({ ...old, [key]: isChecked }));
  }

  function field(name) {
    return (
      <div className="ih-field" key={name}>
        <label htmlFor={'industrial-' + name}>{labels[name]}</label>
        <select
          id={'industrial-' + name}
          name={name}
          value={values[name]}
          onChange={change}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? 'industrial-error-' + name : undefined}
        >
          <option value="">Choose an option</option>
          {options[name].map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
        {errors[name] && (
          <span id={'industrial-error-' + name} className="ih-error">{errors[name]}</span>
        )}
      </div>
    );
  }

  const showLocalArea = values.region === 'Maharashtra' && values.concern === CONCERNS[2];
  const sourceEntries = Object.entries(sources || {});

  return (
    <section
      className="ih-workspace"
      aria-labelledby="industrial-title"
      aria-busy={loading || undefined}
    >
      <header className="ih-header">
        <p className="ih-kicker">Information &amp; navigation aid · Rule version <code>{RULE_VERSION}</code></p>
        <h1 id="industrial-title">Industrial Hazard Incident Reporting and Public Safety Information Hub</h1>
        <p>
          Find an official information channel, compare central, state, district, and local-body roles,
          and prepare a privacy-safe follow-up checklist. Civic Help Setu does not receive reports,
          dispatch responders, deliver or approve government services, make legal determinations, or
          guarantee an outcome.
        </p>
      </header>

      <aside className="ih-alert ih-alert-emergency" aria-label="Immediate safety">
        <strong>Immediate danger or uncertainty about safety</strong>
        <p>
          Move away from the affected area if safe to do so. Do not approach or handle unknown material.
          Contact emergency services in India on <a href="tel:112">112</a> and follow official instructions.
        </p>
        {emergencyMeta.linkAllowed && sources.emergency ? (
          <a href={sources.emergency.url} target="_blank" rel="noopener noreferrer">
            Ministry of Home Affairs emergency information (new tab)
          </a>
        ) : (
          <p className="ih-meta">Emergency reference link withheld ({emergencyMeta.status}).</p>
        )}
        <p className="ih-meta">
          India · Central · Source checked {sources.emergency?.verified || 'unknown'} ·{' '}
          <SourceBadge status={emergencyMeta.status} isNearStale={emergencyMeta.isNearStale} />
          {' · '}Rule <code>{RULE_VERSION}</code>
        </p>
      </aside>

      {!online && (
        <p role="status" className="ih-alert ih-alert-info">
          You appear to be offline. The checklist and local guidance remain available. External official
          pages require an internet connection.
        </p>
      )}
      {online && wasOffline && (
        <p role="status" className="ih-alert ih-alert-ok">
          Connection restored. You can now open official external links.
        </p>
      )}

      {loading && (
        <div role="status" className="ih-alert ih-alert-info">
          Loading jurisdiction rules and official source metadata…
        </div>
      )}

      {error && (
        <div role="alert" className="ih-alert ih-alert-error">
          <strong>Unable to load guidance</strong>
          <p>{typeof error === 'string' ? error : 'Guidance data could not be loaded right now.'}</p>
          <p>For immediate danger in India, call <a href="tel:112">112</a>.</p>
        </div>
      )}

      <StepIndicator step={currentStep} />

      <form onSubmit={submit} noValidate className="ih-card">
        <h2 ref={formHeading} tabIndex={-1}>1. Choose the situation</h2>
        {!values.urgency && (
          <p className="ih-empty">
            Start by answering the safety check below. No reporting details are shown or collected if
            anyone may be in immediate danger.
          </p>
        )}
        {field('urgency')}
        {urgent ? (
          <p role="alert" className="ih-urgent-note">
            Use the emergency guidance above. Do not wait to complete this form.
          </p>
        ) : (
          values.urgency === 'No immediate danger' && (
            <>
              <h2>2. Find the responsible channel</h2>
              {errorKeys.length > 0 && (
                <div role="alert" className="ih-alert ih-alert-error">
                  <strong>Complete the highlighted choices</strong>
                  <p>{errorKeys.length} required selection(s) need attention before guidance can be shown.</p>
                </div>
              )}
              <div className="ih-grid-fields">
                {['region', 'concern', 'stage'].map(field)}
                {showLocalArea && field('localArea')}
              </div>
              <div className="ih-actions">
                <button type="submit" className="ih-btn-primary">Show reporting guidance</button>
                <button type="button" className="ih-btn-secondary" onClick={reset}>Reset</button>
              </div>
            </>
          )
        )}
        {(urgent || values.urgency !== 'No immediate danger') && (
          <div className="ih-actions">
            <button type="button" className="ih-btn-secondary" onClick={reset}>Reset</button>
          </div>
        )}
      </form>

      {submitted && !urgent && (
        <section className="ih-result" aria-labelledby="industrial-result">
          <div className="ih-result-head">
            <h2 id="industrial-result" tabIndex={-1} ref={resultHeading}>3. Reporting guidance</h2>
            <button type="button" className="ih-btn-secondary" onClick={editSelections}>
              Edit selections
            </button>
          </div>

          <dl className="ih-summary">
            <div><dt>State / territory</dt><dd>{values.region}</dd></div>
            {showLocalArea && values.localArea && (
              <div><dt>Municipal area</dt><dd>{values.localArea}</dd></div>
            )}
            <div><dt>Concern</dt><dd>{values.concern}</dd></div>
            <div><dt>Stage</dt><dd>{values.stage}</dd></div>
            <div><dt>Rule version</dt><dd><code>{guide.ruleVersion}</code></dd></div>
            <div><dt>Primary source status</dt><dd><SourceBadge status={guide.state} isNearStale={guide.sources[0]?.meta?.isNearStale} /></dd></div>
          </dl>

          <p>
            {guide.kind === 'pollution'
              ? 'Check the relevant state pollution control board for environmental complaints.'
              : guide.kind === 'workplace'
                ? 'Check the state industrial safety and health directorate for workplace safety concerns.'
                : 'Check the district administration or local body for the responsible office and coordination.'}
            {' '}Responsibilities can vary by location and incident.
          </p>

          {guide.state !== 'verified' && (
            <p role="status" className="ih-alert ih-alert-warn">
              A matching source is {guide.state}. Use the official directory to identify the appropriate
              office and verify its current process.
            </p>
          )}

          {guide.dataNotices.length > 0 && (
            <ul className="ih-notices" aria-label="Data freshness and completeness notices">
              {guide.dataNotices.map((notice, index) => (
                <li key={index} className={'ih-notice ih-notice-' + notice.level}>
                  {notice.message}
                </li>
              ))}
            </ul>
          )}

          {showLocalArea && values.localArea === 'Mumbai municipal area' && (
            <p className="ih-note">
              The Mumbai disaster management page provides coordination information. Confirm the
              responsible ward office for non-emergency concerns.
            </p>
          )}

          <section aria-labelledby="ih-tiers-heading" className="ih-subsection">
            <h3 id="ih-tiers-heading">Central, state, district, and local-body roles</h3>
            <p className="ih-meta">
              Authority duties differ across government levels. This matrix is informational and does
              not decide statutory jurisdiction.
            </p>
            <div className="ih-tier-grid">
              {guide.tiers.map((tier) => (
                <article key={tier.level} className="ih-tier-card">
                  <div className="ih-source-row">
                    <h4>{tier.heading}</h4>
                    <span className="ih-level-tag">{tier.level}</span>
                  </div>
                  <p className="ih-meta"><strong>Role status:</strong> {tier.roleStatus}</p>
                  <p>{tier.scope}</p>
                  <p className="ih-meta"><strong>Typical bodies:</strong> {tier.typicalBodies}</p>
                  <SourceInlineRef source={tier.source} />
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="ih-sources-heading" className="ih-subsection">
            <h3 id="ih-sources-heading">Official sources</h3>
            <ul className="ih-sources">
              {guide.sources.map((source) => <SourceCard key={source.id} source={source} />)}
            </ul>
            <p className="ih-meta">
              Links are informational. Opening one does not submit a report. No response deadline is assumed.
            </p>
          </section>

          <section aria-labelledby="ih-stage-heading" className="ih-subsection">
            <h3 id="ih-stage-heading">Possible official process &amp; stage status</h3>
            <div className="ih-stage-box">
              <p><strong>{guide.stageGuide.statusLabel}</strong></p>
              <p>{guide.stageGuide.meaning}</p>
              <p><strong>Suggested next step:</strong> {guide.stageGuide.residentNextStep}</p>
              <p className="ih-meta"><strong>Limitation:</strong> {guide.stageGuide.cannotConfirm}</p>
            </div>
            <ol className="ih-process-list">
              <li>Confirm the responsible office and its published reporting channel.</li>
              <li>Use that channel if you choose to report. Keep any acknowledgement privately.</li>
              <li>The receiving authority determines its next steps. Check its published status or escalation instructions.</li>
            </ol>
            {values.stage !== 'Preparing a report' && (
              <p className="ih-note">
                Check your acknowledgement with the receiving office. If needed, ask that office about
                its published escalation process.
              </p>
            )}
          </section>

          <section aria-labelledby="ih-checklist-heading" className="ih-subsection">
            <h3 id="ih-checklist-heading">Document &amp; preparation checklist</h3>
            <p className="ih-meta">
              Completed items: <strong>{checkedCount}</strong> (stored only in this page’s memory).
            </p>
            <fieldset className="ih-checklist">
              <legend>Preparation checklist</legend>
              {CHECKLIST.map((item, index) => (
                <label key={item}>
                  <input
                    type="checkbox"
                    checked={Boolean(checked['core-' + index])}
                    onChange={(event) => toggleItem('core-' + index, event.target.checked)}
                  />{' '}
                  {item}
                </label>
              ))}
            </fieldset>

            {guide.documents.concernSpecific.length > 0 && (
              <fieldset className="ih-checklist">
                <legend>Records &amp; observations for: {values.concern}</legend>
                {guide.documents.concernSpecific.map((item, index) => (
                  <label key={item}>
                    <input
                      type="checkbox"
                      checked={Boolean(checked['doc-' + index])}
                      onChange={(event) => toggleItem('doc-' + index, event.target.checked)}
                    />{' '}
                    {item}
                  </label>
                ))}
              </fieldset>
            )}

            <fieldset className="ih-checklist ih-checklist-privacy">
              <legend>Privacy &amp; redaction reminders</legend>
              {PRIVACY_REMINDERS.map((item, index) => (
                <label key={item}>
                  <input
                    type="checkbox"
                    checked={Boolean(checked['priv-' + index])}
                    onChange={(event) => toggleItem('priv-' + index, event.target.checked)}
                  />{' '}
                  {item}
                </label>
              ))}
            </fieldset>

            <div className="ih-actions">
              <button type="button" className="ih-btn-primary" onClick={download}>Download checklist</button>
              <button type="button" className="ih-btn-secondary" onClick={() => window.print()}>
                Print checklist
              </button>
            </div>
            <p role="status" className="ih-status-msg">{message}</p>
          </section>

          <section aria-labelledby="ih-escalation-heading" className="ih-subsection">
            <h3 id="ih-escalation-heading">Safe escalation options</h3>
            <p className="ih-meta">
              Non-emergency escalation pathways are listed from closest office to national portal.
              Civic Help Setu does not file escalations or provide legal advice.
            </p>
            <ol className="ih-escalation-list">
              {guide.escalationPaths.map((item) => (
                <li key={item.step} className="ih-escalation-card">
                  <div className="ih-source-row">
                    <strong>{item.step}. {item.title}</strong>
                    <span className="ih-level-tag">{item.level}</span>
                  </div>
                  <p>{item.description}</p>
                  <SourceInlineRef source={item.source} />
                </li>
              ))}
            </ol>
          </section>
        </section>
      )}

      <section className="ih-privacy" aria-labelledby="ih-privacy-heading">
        <h2 id="ih-privacy-heading">Privacy &amp; sensitive submission protection</h2>
        <p>
          Selections and checklist progress stay in this page’s memory and are cleared on refresh. No
          files, names, phone numbers, exact addresses, free-text incident details, or personal
          identifiers are collected, transmitted, or saved to browser storage. Downloads and printouts
          are under your control.
        </p>
      </section>

      <details className="ih-correction">
        <summary>Report an incorrect, broken, outdated, or conflicting source</summary>
        <p className="ih-meta">
          Generate a privacy-safe correction note using only public source metadata. Never include
          personal details, witness names, exact addresses, or incident evidence on the public tracker.
        </p>
        <div className="ih-grid-fields">
          <div className="ih-field">
            <label htmlFor="industrial-corr-source">Public source entry</label>
            <select
              id="industrial-corr-source"
              value={corrSourceId}
              onChange={(event) => {
                setCorrSourceId(event.target.value);
                setCorrMessage('');
              }}
            >
              <option value="">Choose a source</option>
              {sourceEntries.map(([id, source]) => (
                <option key={id} value={id}>
                  {source.level || 'Official'} — {source.title} ({source.geography})
                </option>
              ))}
            </select>
          </div>
          <div className="ih-field">
            <label htmlFor="industrial-corr-issue">Issue type</label>
            <select
              id="industrial-corr-issue"
              value={corrIssueType}
              onChange={(event) => {
                setCorrIssueType(event.target.value);
                setCorrMessage('');
              }}
            >
              <option value="">Choose an issue type</option>
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>
        {corrPreview ? (
          <>
            <pre className="ih-preview" aria-label="Correction report preview">{corrPreview}</pre>
            <div className="ih-actions">
              <button type="button" className="ih-btn-primary" onClick={copyCorrection}>
                Copy correction note
              </button>
              <button type="button" className="ih-btn-secondary" onClick={downloadCorrection}>
                Download correction note
              </button>
            </div>
          </>
        ) : (
          <p className="ih-empty">Select a source and issue type to preview a privacy-safe note.</p>
        )}
        <p role="status" className="ih-status-msg">{corrMessage}</p>
        <p>
          Open the{' '}
          <a href={CORRECTION_TRACKER_URL} target="_blank" rel="noopener noreferrer">
            project issue tracker (new tab)
          </a>
          . Share only the public source URL and general jurisdiction. Never post incident evidence
          or personal details there.
        </p>
      </details>
    </section>
  );
}
