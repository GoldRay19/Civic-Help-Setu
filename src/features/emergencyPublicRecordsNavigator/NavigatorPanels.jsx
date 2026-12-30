/**
 * @file NavigatorPanels.jsx
 * @description Accessible, modular UI panels for Issue #8131:
 * Emergency public records preservation and disaster-damaged document replacement navigator.
 */

import { useState } from 'react';
import {
  CORRECTION_ISSUE_TYPES,
  DIGITAL_ACCESS_MODES,
  DISPUTE_STATUSES,
  DOCUMENT_DOMAINS,
  EMERGENCY_NOTICE,
  LOSS_SCENARIOS,
  OUT_OF_SCOPE_NOTICE,
  UNREDACTED_ID_WARNING,
} from './schema.js';
import { OFFICIAL_SOURCES, STATE_VARIATIONS } from './sources.js';
import { checkOfficialDomain, validateOfficialUrl } from './privacy.js';
import {
  buildCorrectionReportDraft,
  buildPrivatePreparationPacket,
  evaluateSourceFreshness,
  exportPublicSourcesCsv,
} from './navigatorEngine.js';

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function OfficialLink({ url, label }) {
  const safe = validateOfficialUrl(url);
  if (!safe) {
    return <span className="eprn-muted">No pinned HTTPS URL (verify via india.gov.in)</span>;
  }
  return (
    <a className="eprn-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

function FreshnessBadge({ status, label }) {
  const safeClass =
    status === 'verified'
      ? 'eprn-badge--verified'
      : status === 'partial' || status === 'aging' || status === 'conflicting'
        ? 'eprn-badge--partial'
        : 'eprn-badge--outdated';
  return <span className={`eprn-badge ${safeClass}`}>{label}</span>;
}

export function SafetyAndScopeBanners({ isOnline }) {
  return (
    <div className="eprn-banners" aria-label="Scope, privacy, and emergency notices">
      <div className="eprn-banner eprn-banner--info" role="note">
        <strong>Not a Government Service: </strong>
        {OUT_OF_SCOPE_NOTICE}
      </div>

      <div className="eprn-banner eprn-banner--warning" role="alert">
        <strong>Privacy Warning — Never Upload Unredacted Identity Documents: </strong>
        {UNREDACTED_ID_WARNING}
      </div>

      <div className="eprn-banner eprn-banner--caution" role="note">
        <strong>Emergency &amp; Fraud Helplines: </strong>
        {EMERGENCY_NOTICE}
        <div className="eprn-helpline-row">
          <span>
            Emergency: <strong>112</strong>{' '}
            (<OfficialLink url="https://112.gov.in/" label="112.gov.in" />)
          </span>
          <span>
            District Relief Ops: <strong>1077</strong>
          </span>
          <span>
            Free Legal Aid (NALSA): <strong>15100</strong>{' '}
            (<OfficialLink url="https://nalsa.gov.in/" label="nalsa.gov.in" />)
          </span>
          <span>
            Cyber Fraud: <strong>1930</strong>{' '}
            (<OfficialLink url="https://cybercrime.gov.in/" label="cybercrime.gov.in" />)
          </span>
        </div>
      </div>

      {!isOnline && (
        <div className="eprn-banner eprn-banner--caution" role="status">
          <strong>Offline mode: </strong>
          You appear to be offline. Core navigation and checklists still work locally; official
          portal links require connectivity.
        </div>
      )}
    </div>
  );
}

export function GuidedNavigatorPanel({
  resolved,
  validationErrors,
  onUpdateField,
  onToggleDomain,
  onJumpToTab,
}) {
  const { input, state, stateLandPortal, stagePlan, legalAidRecommended } = resolved;

  return (
    <div className="eprn-grid">
      <section className="eprn-card" aria-labelledby="eprn-intake-heading">
        <h2 id="eprn-intake-heading">Configure Your Document Recovery Guide</h2>
        <p className="eprn-muted">
          Choose your state/UT, affected record types, loss situation, and whether records are
          disputed. Everything runs locally in your browser.
        </p>

        <div className="eprn-grid eprn-grid--two">
          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-state-select">
              State / Union Territory
            </label>
            <select
              id="eprn-state-select"
              className="eprn-select"
              value={input.stateCode}
              onChange={(e) => onUpdateField('stateCode', e.target.value)}
            >
              {STATE_VARIATIONS.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>

          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-loss-select">
              How were the records affected?
            </label>
            <select
              id="eprn-loss-select"
              className="eprn-select"
              value={input.lossScenario}
              onChange={(e) => onUpdateField('lossScenario', e.target.value)}
            >
              {LOSS_SCENARIOS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-access-select">
              Registered mobile / digital access
            </label>
            <select
              id="eprn-access-select"
              className="eprn-select"
              value={input.digitalAccess}
              onChange={(e) => onUpdateField('digitalAccess', e.target.value)}
            >
              {DIGITAL_ACCESS_MODES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-dispute-select">
              Any dispute or missing office register?
            </label>
            <select
              id="eprn-dispute-select"
              className="eprn-select"
              value={input.disputeStatus}
              onChange={(e) => onUpdateField('disputeStatus', e.target.value)}
            >
              {DISPUTE_STATUSES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <fieldset className="eprn-field" style={{ border: 0, padding: 0, margin: '0.5rem 0 0' }}>
          <legend className="eprn-label" style={{ marginBottom: '0.5rem' }}>
            Affected document categories (select one or more)
          </legend>
          <div className="eprn-checkbox-grid">
            {DOCUMENT_DOMAINS.map((domain) => {
              const checked = input.selectedDomains.includes(domain.id);
              return (
                <label key={domain.id} className="eprn-check-item" htmlFor={`eprn-domain-${domain.id}`}>
                  <input
                    id={`eprn-domain-${domain.id}`}
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDomain(domain.id)}
                  />
                  <span>
                    <strong>{domain.label}</strong>
                    <br />
                    <span className="eprn-muted">{domain.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {validationErrors.selectedDomains && (
            <p className="eprn-error-text" role="alert">
              {validationErrors.selectedDomains}
            </p>
          )}
        </fieldset>
      </section>

      <section className="eprn-card" aria-labelledby="eprn-state-snapshot-heading">
        <h2 id="eprn-state-snapshot-heading">State Snapshot: {state.name}</h2>
        <div className="eprn-meta-row">
          <FreshnessBadge
            status={state.verificationStatus}
            label={
              state.verificationStatus === 'verified'
                ? 'State profile verified'
                : state.verificationStatus === 'conflicting'
                  ? 'Portal transition notice'
                  : state.verificationStatus === 'partial'
                    ? 'Partial state links'
                    : 'Fallback directory'
            }
          />
          <span>Land portal: <strong>{state.landPortalName}</strong></span>
          {stateLandPortal && stateLandPortal.sourceUrl && (
            <OfficialLink url={stateLandPortal.sourceUrl} label="Open land portal" />
          )}
          {state.disasterPortalUrl && (
            <OfficialLink url={state.disasterPortalUrl} label="State disaster / relief portal" />
          )}
        </div>
        <p className="eprn-muted">{state.civilAndDisasterNote}</p>
        <div className="eprn-actions">
          <button
            type="button"
            className="eprn-btn eprn-btn--primary"
            onClick={() => onJumpToTab('authorities')}
          >
            View Authorities &amp; Fees ({resolved.authorities.length})
          </button>
          <button
            type="button"
            className="eprn-btn"
            onClick={() => onJumpToTab('state-legal')}
          >
            {legalAidRecommended ? 'Open Legal Aid Steps (Recommended)' : 'State Variations & Legal Aid'}
          </button>
          <button
            type="button"
            className="eprn-btn"
            onClick={() => onJumpToTab('checklist')}
          >
            Open Recovery Checklist ({resolved.checklist.length})
          </button>
        </div>
      </section>

      <section className="eprn-grid eprn-grid--two" aria-label="Four-stage cross-department recovery plan">
        {stagePlan.map((stage) => (
          <article key={stage.id} className="eprn-card">
            <div className="eprn-meta-row">
              <span className="eprn-badge">{stage.priority}</span>
            </div>
            <h3>{stage.stepLabel}</h3>
            <p className="eprn-muted">{stage.summary}</p>
            <ul className="eprn-list">
              {stage.actions.map((action, idx) => (
                <li key={idx}>{action}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </div>
  );
}

export function AuthoritiesAndFeesPanel({ resolved, onReportSource }) {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = resolved.authorities.filter((item) => {
    if (!normalizedQuery) return true;
    return [
      item.documentType,
      item.responsibleAuthority,
      item.feeDeadlineSourceNote,
      item.digitalRecovery,
      ...(item.acceptableAlternatives || []),
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });

  return (
    <div className="eprn-grid">
      <section className="eprn-card">
        <h2>Document-to-Authority Mapping, Alternatives &amp; Official Fee/Deadline Sources</h2>
        <p className="eprn-muted">
          Showing {filtered.length} of {resolved.authorities.length} document types for your
          selected categories in <strong>{resolved.state.name}</strong>. Fees and service deadlines
          change through official circulars — always verify live amounts and any disaster waivers
          on the linked official portal before paying.
        </p>
        <div className="eprn-field" style={{ maxWidth: 420 }}>
          <label className="eprn-label" htmlFor="eprn-authority-filter">
            Filter document type or authority
          </label>
          <input
            id="eprn-authority-filter"
            type="search"
            className="eprn-input"
            placeholder="e.g., Birth, PAN, RoR, CBSE, PPO..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="eprn-card">
          <p className="eprn-muted">No matching document entries. Clear the filter or select more categories.</p>
        </div>
      ) : (
        filtered.map((auth) => (
          <article key={auth.id} className="eprn-card">
            <h3>{auth.documentType}</h3>
            <p>
              <strong>Responsible Official Authority:</strong> {auth.responsibleAuthority}
            </p>
            <div className="eprn-grid eprn-grid--two">
              <div>
                <p>
                  <strong>Loss reporting:</strong> {auth.lossReportChannel}
                </p>
                <p>
                  <strong>Digital recovery:</strong> {auth.digitalRecovery}
                </p>
                <p>
                  <strong>Certified / duplicate copy process:</strong> {auth.certifiedCopyProcess}
                </p>
              </div>
              <div>
                <p>
                  <strong>Acceptable alternatives (verify acceptance with recipient):</strong>
                </p>
                <ul className="eprn-list">
                  {auth.acceptableAlternatives.map((alt, idx) => (
                    <li key={idx}>{alt}</li>
                  ))}
                </ul>
                <p>
                  <strong>Official fee &amp; deadline source:</strong> {auth.feeDeadlineSourceNote}
                </p>
              </div>
            </div>
            <p className="eprn-muted">
              <strong>{resolved.state.name} variation:</strong> {auth.stateNote}
            </p>
            <p className="eprn-muted">
              <strong>Dispute / Legal aid note:</strong> {auth.disputeLegalAidNote}
            </p>
            <div className="eprn-meta-row" aria-label={`Official sources for ${auth.documentType}`}>
              {auth.linkedSources.map((src) => (
                <span key={src.id} className="eprn-badge">
                  {src.sourceUrl ? (
                    <OfficialLink url={src.sourceUrl} label={src.title.split(' — ')[0]} />
                  ) : (
                    src.title.split(' — ')[0]
                  )}
                  {' · '}
                  {src.freshness.status}
                  {src.lastVerifiedDate ? ` (${src.lastVerifiedDate})` : ''}
                </span>
              ))}
              {auth.linkedSources[0] && (
                <button
                  type="button"
                  className="eprn-btn"
                  onClick={() => onReportSource(auth.linkedSources[0].id)}
                >
                  Report outdated info
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}

export function StateAndLegalAidPanel({ resolved, onSelectState }) {
  return (
    <div className="eprn-grid">
      <section className="eprn-card" aria-labelledby="eprn-legal-aid-heading">
        <h2 id="eprn-legal-aid-heading">Legal Aid for Disputed, Missing, or Damaged Registers</h2>
        <p className="eprn-muted">
          {resolved.legalAidRecommended
            ? `Action recommended: You selected "${resolved.disputeStatus.label}". Reach out to free legal aid before signing disputed affidavits or losing appeal deadlines.`
            : 'If a government register was destroyed, a name/DOB mismatches, or a property/benefit record is disputed, free legal aid is available under Indian law.'}
        </p>
        <div className="eprn-grid eprn-grid--two">
          {resolved.legalAidPathways.map((pathway) => (
            <article key={pathway.id} className="eprn-card" style={{ margin: 0 }}>
              <div className="eprn-meta-row">
                {pathway.helpline && (
                  <span className="eprn-badge eprn-badge--verified">
                    Helpline: {pathway.helpline}
                  </span>
                )}
                {pathway.source && (
                  <FreshnessBadge
                    status={pathway.source.freshness.status}
                    label={pathway.source.freshness.label}
                  />
                )}
              </div>
              <h3>{pathway.title}</h3>
              <p className="eprn-muted">
                <strong>Authority:</strong> {pathway.authority}
              </p>
              <p>
                <strong>When to use:</strong> {pathway.whenToUse}
              </p>
              <p>{pathway.details}</p>
              {pathway.source && pathway.source.sourceUrl && (
                <p>
                  Official portal:{' '}
                  <OfficialLink url={pathway.source.sourceUrl} label={pathway.source.sourceUrl} />
                </p>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="eprn-card" aria-labelledby="eprn-state-variations-heading">
        <h2 id="eprn-state-variations-heading">State &amp; UT Portal Variations</h2>
        <p className="eprn-muted">
          Land records, e-District portals, police lost-article reports, and disaster fee-waiver
          circulars differ across states. Missing or transitional portals (such as Telangana’s
          Dharani-to-Bhu Bharati transition and Madhya Pradesh’s unpinned SDMA link) are marked
          explicitly.
        </p>
        <div className="eprn-table-wrap">
          <table className="eprn-table">
            <thead>
              <tr>
                <th scope="col">State / UT</th>
                <th scope="col">Land Record Portal</th>
                <th scope="col">Disaster / Extra Official Link</th>
                <th scope="col">Status</th>
                <th scope="col">State-Specific Note</th>
              </tr>
            </thead>
            <tbody>
              {STATE_VARIATIONS.map((item) => {
                const isSelected = item.code === resolved.state.code;
                return (
                  <tr
                    key={item.code}
                    style={isSelected ? { background: 'rgba(56, 189, 248, 0.1)' } : undefined}
                  >
                    <td>
                      <strong>{item.name}</strong>
                      <br />
                      <button
                        type="button"
                        className="eprn-btn"
                        style={{ marginTop: '0.35rem', padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                        onClick={() => onSelectState(item.code)}
                      >
                        {isSelected ? 'Selected' : 'Use state'}
                      </button>
                    </td>
                    <td>{item.landPortalName}</td>
                    <td>
                      {item.disasterPortalUrl ? (
                        <OfficialLink url={item.disasterPortalUrl} label="Disaster / Revenue" />
                      ) : (
                        <span className="eprn-muted">Not pinned — verify via india.gov.in</span>
                      )}
                      {item.extraUrl && (
                        <>
                          <br />
                          <OfficialLink url={item.extraUrl} label="Extra official portal" />
                        </>
                      )}
                    </td>
                    <td>
                      <FreshnessBadge status={item.verificationStatus} label={item.verificationStatus} />
                    </td>
                    <td>{item.civilAndDisasterNote}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function ScamPreventionPanel({ resolved }) {
  const [urlInput, setUrlInput] = useState('');
  const [checkResult, setCheckResult] = useState(null);

  const handleVerifyUrl = (e) => {
    e.preventDefault();
    setCheckResult(checkOfficialDomain(urlInput));
  };

  return (
    <div className="eprn-grid">
      <section className="eprn-card" aria-labelledby="eprn-verifier-heading">
        <h2 id="eprn-verifier-heading">Official Domain Verifier (Local Only — Never Fetches URL)</h2>
        <p className="eprn-muted">
          Paste any link before uploading documents or paying replacement fees. This checks the
          hostname locally against our curated official allowlist and flags lookalikes, HTTP links,
          and embedded credentials.
        </p>
        <form onSubmit={handleVerifyUrl} className="eprn-grid" style={{ maxWidth: 680 }}>
          <div className="eprn-field" style={{ marginBottom: 0 }}>
            <label className="eprn-label" htmlFor="eprn-url-check">
              URL to inspect
            </label>
            <input
              id="eprn-url-check"
              type="text"
              className="eprn-input"
              placeholder="https://myaadhaar.uidai.gov.in/"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
          </div>
          <div className="eprn-actions" style={{ marginTop: 0 }}>
            <button type="submit" className="eprn-btn eprn-btn--primary">
              Inspect Domain
            </button>
            <button
              type="button"
              className="eprn-btn"
              onClick={() => {
                setUrlInput('');
                setCheckResult(null);
              }}
            >
              Clear
            </button>
          </div>
        </form>

        {checkResult && (
          <div
            role="status"
            className={`eprn-banner ${
              checkResult.status === 'verified_official'
                ? 'eprn-banner--ok'
                : checkResult.status === 'suspicious_spoof' || checkResult.status === 'insecure_http'
                  ? 'eprn-banner--warning'
                  : 'eprn-banner--caution'
            }`}
            style={{ marginTop: '0.85rem' }}
          >
            <strong>
              {checkResult.status === 'verified_official' && 'Matched curated allowlist'}
              {checkResult.status === 'suspicious_spoof' && 'Warning: Possible lookalike / spoof'}
              {checkResult.status === 'insecure_http' && 'Warning: Insecure HTTP link'}
              {checkResult.status === 'unlisted' && 'Not in curated allowlist'}
              {checkResult.status === 'invalid' && 'Invalid URL'}
            </strong>
            {checkResult.hostname ? ` (${checkResult.hostname})` : ''}: {checkResult.reason}
          </div>
        )}
      </section>

      <section className="eprn-grid eprn-grid--two" aria-label="Scam prevention rules">
        {resolved.scamRules.map((rule) => (
          <article key={rule.id} className="eprn-card">
            <h3>{rule.title}</h3>
            <p className="eprn-muted">{rule.guidance}</p>
          </article>
        ))}
      </section>

      <section className="eprn-card">
        <h3>Official Fraud &amp; Telecom Misuse Reporting</h3>
        <ul className="eprn-list">
          <li>
            <strong>Cyber Crime Helpline 1930:</strong>{' '}
            <OfficialLink url="https://cybercrime.gov.in/" label="https://cybercrime.gov.in/" /> — report
            fake duplicate-document payment portals, phishing calls, and financial cyber fraud.
          </li>
          <li>
            <strong>Sanchar Saathi (DoT):</strong>{' '}
            <OfficialLink url="https://sancharsaathi.gov.in/" label="https://sancharsaathi.gov.in/" /> — block
            lost/stolen phones and inspect mobile numbers registered under your name.
          </li>
          <li>
            <strong>National Portal Cross-Check:</strong>{' '}
            <OfficialLink url="https://www.india.gov.in/" label="https://www.india.gov.in/" /> — verify
            links for state departments and agencies not listed in this navigator.
          </li>
        </ul>
      </section>
    </div>
  );
}

export function SourcesAndCorrectionsPanel({
  referenceDate,
  correctionSourceId,
  onChangeCorrectionSourceId,
}) {
  const [issueType, setIssueType] = useState('fee_or_deadline_changed');
  const [observedDate, setObservedDate] = useState('');
  const [proposedUrl, setProposedUrl] = useState('');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState(null);
  const [csvFeedback, setCsvFeedback] = useState('');

  const handleGenerateDraft = (e) => {
    e.preventDefault();
    setDraft(
      buildCorrectionReportDraft({
        sourceId: correctionSourceId,
        issueType,
        observedDate,
        proposedUrl,
        description,
      })
    );
  };

  const handleDownloadCsv = () => {
    const csv = exportPublicSourcesCsv(referenceDate);
    triggerDownload(
      `emergency-public-records-sources-${referenceDate}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    setCsvFeedback('Exported public source catalog CSV (formula-injection neutralized).');
  };

  return (
    <div className="eprn-grid">
      <section className="eprn-card">
        <h2>Official Source Dates, Verification Status &amp; Gaps</h2>
        <p className="eprn-muted">
          <code>publicationDate</code> remains blank wherever an exact primary circular date is not
          pinned. Freshness is evaluated relative to <strong>{referenceDate}</strong>.
        </p>
        <div className="eprn-actions" style={{ marginBottom: '0.75rem' }}>
          <button type="button" className="eprn-btn eprn-btn--primary" onClick={handleDownloadCsv}>
            Export Public Sources CSV
          </button>
        </div>
        {csvFeedback && (
          <p className="eprn-muted" role="status">
            {csvFeedback}
          </p>
        )}
        <div className="eprn-table-wrap">
          <table className="eprn-table">
            <thead>
              <tr>
                <th scope="col">Source &amp; Authority</th>
                <th scope="col">Dates (Pub / Eff / Verified)</th>
                <th scope="col">Freshness</th>
                <th scope="col">Gap / Transition Note</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_SOURCES.map((src) => {
                const freshness = evaluateSourceFreshness(src, referenceDate);
                return (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.title}</strong>
                      <br />
                      <span className="eprn-muted">{src.issuingAuthority}</span>
                      <br />
                      <OfficialLink url={src.sourceUrl} label={src.sourceUrl || 'Unavailable'} />
                      <br />
                      <button
                        type="button"
                        className="eprn-btn"
                        style={{ marginTop: '0.35rem', padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                        onClick={() => onChangeCorrectionSourceId(src.id)}
                      >
                        Select for correction
                      </button>
                    </td>
                    <td>
                      Pub: {src.publicationDate || 'Not pinned'}
                      <br />
                      Eff: {src.effectiveDate || 'Not pinned'}
                      <br />
                      Verified: <strong>{src.lastVerifiedDate}</strong>
                    </td>
                    <td>
                      <FreshnessBadge status={freshness.status} label={freshness.label} />
                    </td>
                    <td>{src.conflictOrGapNote || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="eprn-card" aria-labelledby="eprn-correction-heading">
        <h2 id="eprn-correction-heading">Draft a Redacted Outdated-Info Report (Local Only)</h2>
        <p className="eprn-muted">
          Personal IDs, OTPs, phone numbers, emails, bank/account numbers, and non-allowlisted URLs
          are automatically stripped from the generated draft. Nothing is uploaded or submitted.
        </p>
        <form onSubmit={handleGenerateDraft} className="eprn-grid" style={{ maxWidth: 720 }}>
          <div className="eprn-grid eprn-grid--two">
            <div className="eprn-field">
              <label className="eprn-label" htmlFor="eprn-corr-source">
                Source entry
              </label>
              <select
                id="eprn-corr-source"
                className="eprn-select"
                value={correctionSourceId}
                onChange={(e) => onChangeCorrectionSourceId(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="eprn-field">
              <label className="eprn-label" htmlFor="eprn-corr-type">
                Issue type
              </label>
              <select
                id="eprn-corr-type"
                className="eprn-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="eprn-grid eprn-grid--two">
            <div className="eprn-field">
              <label className="eprn-label" htmlFor="eprn-corr-date">
                Observed date (optional, YYYY-MM-DD)
              </label>
              <input
                id="eprn-corr-date"
                type="date"
                className="eprn-input"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
              />
            </div>

            <div className="eprn-field">
              <label className="eprn-label" htmlFor="eprn-corr-url">
                Official replacement URL (optional)
              </label>
              <input
                id="eprn-corr-url"
                type="text"
                className="eprn-input"
                placeholder="https://..."
                value={proposedUrl}
                onChange={(e) => setProposedUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-corr-desc">
              What changed? (Do NOT enter unredacted IDs)
            </label>
            <textarea
              id="eprn-corr-desc"
              className="eprn-textarea"
              placeholder="Describe the fee, deadline, or URL change without personal details."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="eprn-actions" style={{ marginTop: 0 }}>
            <button type="submit" className="eprn-btn eprn-btn--primary">
              Generate Redacted Draft
            </button>
          </div>
        </form>

        {draft && (
          <div style={{ marginTop: '1rem' }} role="status">
            {draft.rejectedUrlReason && (
              <div className="eprn-banner eprn-banner--warning" style={{ marginBottom: '0.65rem' }}>
                {draft.rejectedUrlReason}
              </div>
            )}
            {draft.redactionsApplied.length > 0 && (
              <div className="eprn-banner eprn-banner--caution" style={{ marginBottom: '0.65rem' }}>
                <strong>Automatic redactions applied:</strong> {draft.redactionsApplied.join(', ')}
              </div>
            )}
            <pre className="eprn-pre">{JSON.stringify(draft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function ChecklistAndPrivacyPanel({
  resolved,
  checkedItemIds,
  consentToStoreLocally,
  storageNotice,
  onToggleItem,
  onResetChecklist,
  onToggleConsent,
  onClearAllData,
}) {
  const [optionalNote, setOptionalNote] = useState('');
  const [referenceHint, setReferenceHint] = useState('');
  const [packetPreview, setPacketPreview] = useState(null);

  const total = resolved.checklist.length;
  const completedCount = resolved.checklist.filter((item) => checkedItemIds.includes(item.id)).length;
  const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  const grouped = resolved.checklist.reduce((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  const handleBuildPacket = () => {
    const packet = buildPrivatePreparationPacket({
      resolvedPlan: resolved,
      checkedItemIds,
      optionalNote,
      referenceHint,
    });
    setPacketPreview(packet);
  };

  const handleDownloadPacket = () => {
    const packet = buildPrivatePreparationPacket({
      resolvedPlan: resolved,
      checkedItemIds,
      optionalNote,
      referenceHint,
    });
    setPacketPreview(packet);
    triggerDownload(
      `private-document-recovery-checklist-${resolved.referenceDate}.json`,
      JSON.stringify(packet, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <div className="eprn-grid">
      <section className="eprn-card" aria-labelledby="eprn-checklist-heading">
        <h2 id="eprn-checklist-heading">Personal Recovery Checklist</h2>
        <p className="eprn-muted">
          Completed {completedCount} of {total} steps ({percent}%).
        </p>
        <div
          className="eprn-progress"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Recovery checklist progress"
        >
          <div className="eprn-progress-bar" style={{ width: `${percent}%` }} />
        </div>

        <div className="eprn-grid eprn-grid--two">
          {Object.entries(grouped).map(([groupName, items]) => (
            <div key={groupName} className="eprn-card" style={{ margin: 0 }}>
              <h3>{groupName}</h3>
              <div className="eprn-grid" style={{ gap: '0.5rem' }}>
                {items.map((item) => (
                  <label key={item.id} className="eprn-check-item" htmlFor={`eprn-${item.id}`}>
                    <input
                      id={`eprn-${item.id}`}
                      type="checkbox"
                      checked={checkedItemIds.includes(item.id)}
                      onChange={() => onToggleItem(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="eprn-actions">
          <button type="button" className="eprn-btn" onClick={onResetChecklist}>
            Reset checklist checks
          </button>
        </div>
      </section>

      <section className="eprn-card" aria-labelledby="eprn-privacy-heading">
        <h2 id="eprn-privacy-heading">Privacy &amp; Device-Local Storage Controls</h2>
        <p className="eprn-muted">
          Default mode is <strong>memory-only</strong> (nothing saved to your browser). If you opt
          in below, only non-sensitive category selections and checklist IDs are saved in{' '}
          <code>localStorage</code>. Free-text notes and reference hints are never stored.
        </p>

        <label className="eprn-check-item" htmlFor="eprn-local-consent">
          <input
            id="eprn-local-consent"
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>
            <strong>Save non-sensitive selections on this device (optional opt-in)</strong>
            <br />
            <span className="eprn-muted">
              Uncheck at any time to immediately delete saved browser data.
            </span>
          </span>
        </label>

        {storageNotice && (
          <div className="eprn-banner eprn-banner--info" role="status" style={{ marginTop: '0.75rem' }}>
            {storageNotice}
          </div>
        )}

        <div className="eprn-actions">
          <button type="button" className="eprn-btn eprn-btn--danger" onClick={onClearAllData}>
            Clear all local data
          </button>
        </div>
      </section>

      <section className="eprn-card" aria-labelledby="eprn-export-heading">
        <h2 id="eprn-export-heading">Private Redacted Preparation Packet (Offline Export)</h2>
        <p className="eprn-muted">
          Generate a personal JSON summary (<code>isPublicView: false</code>). Reference hints are
          masked to their last 4 characters and personal IDs detected in optional notes are
          automatically redacted before preview or download.
        </p>
        <div className="eprn-grid eprn-grid--two" style={{ maxWidth: 760 }}>
          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-ref-hint">
              Optional acknowledgement reference hint (masked to last 4)
            </label>
            <input
              id="eprn-ref-hint"
              type="text"
              className="eprn-input"
              placeholder="e.g., NCR-2026-987654"
              value={referenceHint}
              onChange={(e) => setReferenceHint(e.target.value)}
            />
          </div>
          <div className="eprn-field">
            <label className="eprn-label" htmlFor="eprn-private-note">
              Optional personal reminder note (auto-redacted; never saved)
            </label>
            <input
              id="eprn-private-note"
              type="text"
              className="eprn-input"
              placeholder="e.g., Ask Tahsil desk about fee waiver"
              value={optionalNote}
              onChange={(e) => setOptionalNote(e.target.value)}
            />
          </div>
        </div>
        <div className="eprn-actions">
          <button type="button" className="eprn-btn eprn-btn--primary" onClick={handleBuildPacket}>
            Preview Redacted Packet
          </button>
          <button type="button" className="eprn-btn" onClick={handleDownloadPacket}>
            Download Private JSON
          </button>
        </div>

        {packetPreview && (
          <div style={{ marginTop: '0.85rem' }} role="status">
            {packetPreview.redactionsApplied.length > 0 && (
              <div className="eprn-banner eprn-banner--caution" style={{ marginBottom: '0.65rem' }}>
                <strong>Sensitive data redacted:</strong> {packetPreview.redactionsApplied.join(', ')}
              </div>
            )}
            <pre className="eprn-pre">{JSON.stringify(packetPreview, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}
