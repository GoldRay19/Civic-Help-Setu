/**
 * @file DirectoryPanels.jsx
 * @description Accessible modular UI sections for Issue #8098:
 * advisories (with expiry & revision history), district coverage & contacts,
 * public facility guidance, low-bandwidth summary, and local PII-redacted correction draft.
 */

import { useState } from 'react';
import { safeTelHref } from '../../utils/safeContent.js';
import {
  buildRedactedCorrectionDraft,
  evaluateAdvisoryStatus,
  formatLowBandwidthSummary,
  resolveDistrictCoverage,
} from './directoryEngine.js';
import { CORRECTION_CATEGORIES, HAZARD_TYPES } from './schema.js';

function hazardLabel(id) {
  return HAZARD_TYPES.find((h) => h.id === id)?.label || id;
}

export function AdvisoryCard({
  record,
  evaluation,
  plainLanguage,
  lowBandwidth,
  referenceNow,
  onSuggestCorrection,
}) {
  const [expanded, setExpanded] = useState(false);
  const historyId = `history-${record.id}`;
  const headingId = `advisory-title-${record.id}`;
  const summaryText = plainLanguage ? record.plainSummary : record.technicalSummary;

  return (
    <li>
      <article
        className="storm-dir__card"
        aria-labelledby={headingId}
        data-status={evaluation.code}
      >
        <div>
          <span
            className={`storm-dir__badge storm-dir__badge--${evaluation.tone}`}
            aria-label={`Status: ${evaluation.label}`}
          >
            {evaluation.prefix} {evaluation.label}
          </span>
        </div>

        <h3 id={headingId}>{record.title}</h3>
        <p>{summaryText}</p>

        <dl className="storm-dir__meta">
          <div>
            <dt>Issuing authority</dt>
            <dd>{record.authority}</dd>
          </div>
          <div>
            <dt>Jurisdiction</dt>
            <dd>{record.jurisdictionLabel}</dd>
          </div>
          <div>
            <dt>Hazards</dt>
            <dd>{record.hazards.map(hazardLabel).join(', ')}</dd>
          </div>
          <div>
            <dt>Version &amp; record status</dt>
            <dd>
              Version {record.version} · {record.status}
              {record.hasRevisions ? ` (${record.history.length} versions recorded)` : ''}
            </dd>
          </div>
          <div>
            <dt>Published timestamp</dt>
            <dd>{record.publishedAt || 'Not pinned (verify on source)'}</dd>
          </div>
          <div>
            <dt>Expiry timestamp</dt>
            <dd>{record.expiresAt || 'No expiry pinned'}</dd>
          </div>
          <div>
            <dt>Last verified date</dt>
            <dd>{record.lastVerifiedDate}</dd>
          </div>
          <div>
            <dt>Source URL</dt>
            <dd>
              {evaluation.hasSourceUrl && evaluation.safeSourceUrl ? (
                <a
                  href={evaluation.safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {evaluation.safeSourceUrl}
                  <span className="storm-dir__sr-only"> (opens official external site in a new tab)</span>
                </a>
              ) : (
                'Unavailable — no verified HTTPS official link'
              )}
            </dd>
          </div>
        </dl>

        {(record.uncertaintyNote || evaluation.reasons.length > 0) && (
          <p className="storm-dir__uncertainty">
            <strong>Scope &amp; uncertainty:</strong>{' '}
            {[evaluation.reasons.join(' '), record.uncertaintyNote].filter(Boolean).join(' ')}
          </p>
        )}

        <div className="storm-dir__card-actions">
          {evaluation.hasSourceUrl && evaluation.safeSourceUrl ? (
            <a
              href={evaluation.safeSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open {record.authority} source for {record.title}
              <span className="storm-dir__sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <span>Link withheld because official source is unavailable.</span>
          )}

          {record.hasRevisions && !lowBandwidth && (
            <button
              type="button"
              className="storm-dir__btn"
              aria-expanded={expanded}
              aria-controls={historyId}
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded
                ? `Hide revision history (${record.history.length})`
                : `Show revision history (${record.history.length})`}
            </button>
          )}

          {typeof onSuggestCorrection === 'function' && (
            <button
              type="button"
              className="storm-dir__btn"
              onClick={() => onSuggestCorrection(record.id)}
            >
              Flag update for {record.id}
            </button>
          )}
        </div>

        {record.hasRevisions && (expanded || lowBandwidth) && (
          <ol id={historyId} className="storm-dir__history" aria-label={`Revision history for ${record.title}`}>
            {record.history.map((rev) => {
              const revEval = evaluateAdvisoryStatus(rev, referenceNow);
              const isLatest = rev.version === record.version;
              return (
                <li key={`${rev.id}-v${rev.version}`}>
                  <strong>
                    Version {rev.version} · {rev.status}
                    {isLatest ? ' (latest entry)' : ' (earlier revision)'}
                  </strong>{' '}
                  — <span>{revEval.prefix}</span>
                  <p>{plainLanguage ? rev.plainSummary : rev.technicalSummary}</p>
                  <p>
                    Published: {rev.publishedAt || 'unknown'} · Expires: {rev.expiresAt || 'none'} · Last verified:{' '}
                    {rev.lastVerifiedDate}
                  </p>
                  {rev.changeNote && (
                    <p>
                      <strong>Change note:</strong> {rev.changeNote}
                    </p>
                  )}
                  {revEval.hasSourceUrl && revEval.safeSourceUrl ? (
                    <a
                      href={revEval.safeSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Source for {rev.id} version {rev.version}
                      <span className="storm-dir__sr-only"> (opens in a new tab)</span>
                    </a>
                  ) : (
                    <span>No verified HTTPS link for version {rev.version}.</span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </article>
    </li>
  );
}

export function LowBandwidthSummaryPanel({ evaluatedAdvisories, referenceDateLabel }) {
  const summaryText = formatLowBandwidthSummary(evaluatedAdvisories, referenceDateLabel);
  return (
    <section
      id="low-bandwidth-summary"
      className="storm-dir__section"
      aria-labelledby="low-bw-heading"
    >
      <h2 id="low-bw-heading">Plain-text low-bandwidth summary</h2>
      <p className="storm-dir__lead">
        Copy or print this lightweight text view for slow connections or offline reference. Verify live status on official portals whenever connectivity allows.
      </p>
      <pre className="storm-dir__pre" tabIndex={0} aria-label="Plain-text summary of matching advisories">
        {summaryText}
      </pre>
    </section>
  );
}

export function DistrictCoveragePanel({
  catalog,
  selectedStateCode,
  onStateChange,
  districtQuery,
  onDistrictQueryChange,
}) {
  const coverage = resolveDistrictCoverage(catalog, {
    stateCode: selectedStateCode,
    districtQuery,
  });

  return (
    <section id="district-contacts" className="storm-dir__section" aria-labelledby="contacts-heading">
      <h2 id="contacts-heading">District disaster-management contacts</h2>
      <p className="storm-dir__lead">
        Only verified official national numbers and official SDMA portals are listed. Direct district landlines are not invented or guessed — check your district .gov.in website if a local number is missing.
      </p>

      <h3>Standard national channels</h3>
      <ul className="storm-dir__helpline-grid">
        {catalog.nationalHelplines.map((line) => {
          const telHref = safeTelHref(line.number);
          return (
            <li key={line.id} className="storm-dir__card">
              <strong>{line.label}</strong>
              <p className="storm-dir__helpline-num">
                {telHref ? (
                  <a href={telHref} aria-label={`Dial ${line.number} for ${line.label}`}>
                    {line.number}
                  </a>
                ) : (
                  line.number
                )}
              </p>
              <p>{line.scope}</p>
              <p className="storm-dir__uncertainty">
                {line.verificationNote} Last verified {line.lastVerifiedDate}.
              </p>
              <a href={line.sourceUrl} target="_blank" rel="noopener noreferrer">
                Official source for {line.number}
                <span className="storm-dir__sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          );
        })}
      </ul>

      <h3>Look up state or district coverage</h3>
      <div className="storm-dir__filters">
        <label className="storm-dir__field">
          State or UT (contacts)
          <select
            value={selectedStateCode}
            onChange={(e) => onStateChange(e.target.value)}
          >
            <option value="">All mapped states &amp; UTs</option>
            {catalog.states.map((st) => (
              <option key={st.code} value={st.code}>
                {st.name} ({st.verificationStatus})
              </option>
            ))}
          </select>
        </label>

        <label className="storm-dir__field">
          District name lookup
          <input
            type="search"
            value={districtQuery}
            onChange={(e) => onDistrictQueryChange(e.target.value)}
            placeholder="Example: Patna, Dehradun, or any district"
            autoComplete="off"
          />
        </label>
      </div>

      <div
        className={`storm-dir__banner${coverage.coverageStatus === 'missing' || coverage.coverageStatus === 'state_unavailable' ? ' storm-dir__banner--stale' : ''}`}
        role="status"
        aria-live="polite"
      >
        <strong>
          {coverage.coverageStatus === 'missing'
            ? 'Missing district coverage'
            : coverage.coverageStatus === 'state_unavailable'
              ? 'State portal HTTPS source unavailable'
              : 'Coverage scope notice'}
        </strong>
        <p>{coverage.message}</p>
        {coverage.fallbackActions.length > 0 && (
          <ul className="storm-dir__missing-list">
            {coverage.fallbackActions.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        )}
      </div>

      {coverage.selectedState && (
        <article className="storm-dir__card" aria-label={`${coverage.selectedState.name} SDMA portal`}>
          <h3>{coverage.selectedState.authority}</h3>
          <p>
            Status: <strong>{coverage.selectedState.verificationStatus}</strong> · Last verified{' '}
            {coverage.selectedState.lastVerifiedDate}
          </p>
          <p>{coverage.selectedState.seocNote}</p>
          {coverage.selectedState.portalUrl ? (
            <a
              href={coverage.selectedState.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open {coverage.selectedState.name} official portal
              <span className="storm-dir__sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <p>
              No verified HTTPS URL is recorded for {coverage.selectedState.name}. Use{' '}
              <a href="https://www.india.gov.in/" target="_blank" rel="noopener noreferrer">
                india.gov.in
                <span className="storm-dir__sr-only"> (opens in a new tab)</span>
              </a>{' '}
              to locate the official site.
            </p>
          )}
        </article>
      )}

      {coverage.matches.length > 0 && (
        <ul className="storm-dir__list" style={{ marginTop: '1rem' }} aria-label="Matched district disaster management records">
          {coverage.matches.map((dist) => (
            <li key={dist.id} className="storm-dir__card">
              <h3>{dist.officeName}</h3>
              <p>
                <strong>Contact status:</strong> {dist.helplineDisplay}
              </p>
              <p>
                <strong>Last verified:</strong> {dist.lastVerifiedDate} · <strong>Coverage:</strong>{' '}
                {dist.coverageStatus}
              </p>
              <ul className="storm-dir__missing-list" aria-label={`Data gaps for ${dist.districtName}`}>
                {dist.missingDetails.map((gap) => (
                  <li key={gap}>{gap}</li>
                ))}
              </ul>
              {dist.portalUrl ? (
                <p style={{ marginTop: '0.6rem' }}>
                  <a href={dist.portalUrl} target="_blank" rel="noopener noreferrer">
                    Parent official portal for {dist.districtName}
                    <span className="storm-dir__sr-only"> (opens in a new tab)</span>
                  </a>
                </p>
              ) : (
                <p>No verified HTTPS parent link available.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PublicFacilitiesPanel({ catalog }) {
  const safety = catalog.shelterSafety;
  return (
    <section id="public-facilities" className="storm-dir__section" aria-labelledby="facilities-heading">
      <h2 id="facilities-heading">Public facility &amp; shelter information</h2>
      <p className="storm-dir__lead">
        Live shelter openings, bed counts, operating hours, and step-free accessibility change rapidly and are not centrally indexed here. Use the verified safety criteria below and confirm open facilities with your local authority.
      </p>

      {safety && (
        <div className="storm-dir__grid-two" style={{ marginBottom: '1rem' }}>
          <article className="storm-dir__card" aria-labelledby="safer-shelter-heading">
            <h3 id="safer-shelter-heading">Safer shelter choices during lightning &amp; storms</h3>
            <ul className="storm-dir__missing-list">
              {safety.safer.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="storm-dir__uncertainty">
              <strong>Important fact:</strong> {safety.mythFact}
            </p>
          </article>

          <article className="storm-dir__card" aria-labelledby="avoid-shelter-heading">
            <h3 id="avoid-shelter-heading">Structures &amp; locations to avoid</h3>
            <ul className="storm-dir__missing-list">
              {safety.avoid.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="storm-dir__uncertainty">
              Source: IMD / NDMA official safety guidance (last verified {safety.lastVerifiedDate}).{' '}
              <a href={safety.sourceUrl} target="_blank" rel="noopener noreferrer">
                Open IMD thunderstorm Do’s &amp; Don’ts PDF
                <span className="storm-dir__sr-only"> (opens in a new tab)</span>
              </a>
            </p>
          </article>
        </div>
      )}

      <ul className="storm-dir__list" aria-label="Public facility verification guide">
        {catalog.facilities.map((facility) => (
          <li key={facility.id} className="storm-dir__card">
            <span className="storm-dir__badge storm-dir__badge--stale">
              [VERIFY LOCALLY] Live availability not indexed
            </span>
            <h3>{facility.category}</h3>
            <dl className="storm-dir__meta">
              <div>
                <dt>Scope</dt>
                <dd>{facility.jurisdictionScope}</dd>
              </div>
              <div>
                <dt>Capacity / hours</dt>
                <dd>{facility.capacity ?? 'Not indexed — verify locally'} · {facility.hours ?? 'Hours unconfirmed'}</dd>
              </div>
              <div>
                <dt>Last verified</dt>
                <dd>{facility.lastVerifiedDate}</dd>
              </div>
            </dl>
            <p>{facility.accessibilityNote}</p>
            <p className="storm-dir__uncertainty">{facility.verificationGuidance}</p>
            {facility.sourceUrl ? (
              <a href={facility.sourceUrl} target="_blank" rel="noopener noreferrer">
                Official reference for {facility.category}
                <span className="storm-dir__sr-only"> (opens in a new tab)</span>
              </a>
            ) : (
              <span>No verified HTTPS reference URL available.</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CorrectionDraftPanel({ entryId, onEntryIdChange }) {
  const [category, setCategory] = useState('expired_advisory');
  const [observedDate, setObservedDate] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const built = buildRedactedCorrectionDraft({
      entryId,
      category,
      observedDate,
      officialUrl,
      note,
    });
    setDraft(built);
    setCopyStatus('');
  };

  const handleCopy = async () => {
    if (!draft) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(draft.summaryText);
        setCopyStatus('Redacted draft copied to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable. Select and copy the text box above manually.');
      }
    } catch {
      setCopyStatus('Clipboard access denied. Select and copy the text box above manually.');
    }
  };

  return (
    <section
      id="correction-draft"
      className="storm-dir__section storm-dir__correction"
      aria-labelledby="correction-heading"
    >
      <h2 id="correction-heading">Flag outdated or missing directory info</h2>
      <p className="storm-dir__lead">
        This form runs strictly in your browser memory — nothing is saved or sent to any server. Personal phone numbers, emails, Aadhaar/PAN, and coordinates are automatically redacted before preview.
      </p>

      <form onSubmit={handleSubmit} className="storm-dir__card">
        <div className="storm-dir__filters">
          <label className="storm-dir__field">
            Directory entry ID
            <input
              type="text"
              value={entryId}
              onChange={(e) => onEntryIdChange(e.target.value)}
              placeholder="e.g. imd-nowcast-gis"
            />
          </label>
          <label className="storm-dir__field">
            Issue category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CORRECTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="storm-dir__field">
            Observed date (optional)
            <input
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
          </label>
          <label className="storm-dir__field">
            Official HTTPS source URL (optional)
            <input
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://mausam.imd.gov.in/..."
            />
          </label>
        </div>

        <label className="storm-dir__field">
          What changed? (Do not include personal details)
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Describe the updated order, broken link, or missing district portal."
          />
        </label>

        <div className="storm-dir__card-actions">
          <button type="submit" className="storm-dir__btn storm-dir__btn--primary">
            Generate redacted draft
          </button>
          <button
            type="button"
            className="storm-dir__btn"
            onClick={() => {
              setDraft(null);
              setNote('');
              setOfficialUrl('');
              setObservedDate('');
              setCopyStatus('');
            }}
          >
            Clear draft
          </button>
        </div>
      </form>

      {draft && (
        <div className="storm-dir__card" role="status" aria-live="polite" style={{ marginTop: '0.9rem' }}>
          <strong>Local redacted draft ready (not submitted to any server)</strong>
          {draft.redactionApplied && (
            <p className="storm-dir__uncertainty">
              Sensitive pattern detected and redacted automatically.
            </p>
          )}
          {draft.urlWarning && (
            <p className="storm-dir__uncertainty">
              URL warning: {draft.urlWarning}
            </p>
          )}
          <pre className="storm-dir__pre" tabIndex={0}>
            {draft.summaryText}
          </pre>
          <div className="storm-dir__card-actions">
            <button type="button" className="storm-dir__btn" onClick={handleCopy}>
              Copy redacted draft
            </button>
            {copyStatus && <span>{copyStatus}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
