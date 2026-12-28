/**
 * @file SafeReportingAndGuidance.jsx
 * @description Sub-panels for jurisdiction authority/steps/documents guidance,
 * emergency-first safe reporting routes, privacy-safe on-device masked reference
 * notes, and official source registry (Issue #6462).
 */

import { useState } from 'react';
import {
  GLOSSARY_ITEMS,
  OFFICIAL_SOURCES,
  PORTAL_DISCLAIMERS,
  SAFE_REPORTING_CHANNELS,
  STATE_PROFILES,
} from './catalog.js';
import {
  buildSafeReportingPlan,
  evaluateOfficialSourceRecord,
  resolveAuthorityGuidance,
} from './engine.js';
import { redactChildSensitiveText, validateMaskedReference } from './privacy.js';
import { LOCAL_REFERENCE_STAGES } from './schema.js';

function toneClass(tone) {
  if (tone === 'ok') return 'cci-badge-ok';
  if (tone === 'warn') return 'cci-badge-warn';
  if (tone === 'alert') return 'cci-badge-alert';
  return 'cci-badge-muted';
}

export function AuthorityGuidancePanel({ referenceDate }) {
  const [stateCode, setStateCode] = useState('MH');
  const [scenario, setScenario] = useState('verify_recognition');

  const guidance = resolveAuthorityGuidance(stateCode, scenario, referenceDate);
  const { profile, source, sourceHealth, focus, statutoryAnchors } = guidance;

  return (
    <section className="cci-panel" aria-labelledby="cci-authority-heading">
      <div>
        <h2 id="cci-authority-heading">Authority, Required Steps &amp; Documents</h2>
        <p className="cci-helper">
          Select your state/UT and task to see the responsible department, district office, official forms, and
          last-verified source date. Arrangements vary by State JJ Rules and district administration.
        </p>
      </div>

      <div className="cci-filters">
        <div className="cci-field">
          <label htmlFor="cci-guide-state">State / UT</label>
          <select
            id="cci-guide-state"
            className="cci-select"
            value={stateCode}
            onChange={(e) => setStateCode(e.target.value)}
          >
            {STATE_PROFILES.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="cci-field">
          <label htmlFor="cci-guide-scenario">What do you need to do?</label>
          <select
            id="cci-guide-scenario"
            className="cci-select"
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
          >
            <option value="verify_recognition">Check recognition &amp; inspection status</option>
            <option value="register_or_renew">Register or renew a CCI (Section 41)</option>
            <option value="report_concern">Report a safeguarding or compliance concern</option>
          </select>
        </div>
      </div>

      {sourceHealth.status === 'unavailable' && (
        <div className="cci-alert-warn" role="status">
          <strong>Source currently unavailable:</strong> Our last check could not retrieve the linked state portal (
          {profile.portalUrl}). Use the district office, Childline 1098, or statutory commission channels below rather
          than assuming status.
        </div>
      )}

      {sourceHealth.status === 'stale' && (
        <div className="cci-alert-warn" role="status">
          <strong>Stale verification warning:</strong> {sourceHealth.detail} Re-verify current forms and contacts on
          the official portal.
        </div>
      )}

      <article className="cci-card">
        <div className="cci-card-header">
          <div>
            <h3>{focus.title}</h3>
            <p className="cci-card-meta">
              {profile.name} &middot; {profile.departmentName}
            </p>
          </div>
          <div className="cci-badge-row">
            <span className={`cci-badge ${toneClass(sourceHealth.meta.tone)}`}>
              {sourceHealth.meta.label}
            </span>
          </div>
        </div>

        <p>{focus.summary}</p>

        <div className="cci-stage-grid">
          <div className="cci-stage-box">
            <div className="cci-stage-title">District Oversight</div>
            <div>{profile.districtAuthority}</div>
          </div>
          <div className="cci-stage-box">
            <div className="cci-stage-title">State Commission</div>
            <div>{profile.stateCommission}</div>
          </div>
          <div className="cci-stage-box">
            <div className="cci-stage-title">Registration Form</div>
            <div>{profile.registrationForm}</div>
          </div>
          <div className="cci-stage-box">
            <div className="cci-stage-title">Inspection Format</div>
            <div>{profile.inspectionForm}</div>
          </div>
        </div>

        <p className="cci-helper">
          <strong>Local variation:</strong> {profile.localVariationNote}
        </p>

        <div className="cci-two-col">
          <div>
            <h3>Required Steps</h3>
            <ol>
              {focus.keySteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          <div>
            <h3>Documents Checklist (JJ Act / Model Rules)</h3>
            <ul>
              {profile.requiredDocuments.map((doc) => (
                <li key={doc}>{doc}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="cci-provenance">
          <span>
            Jurisdiction: <strong>{source.jurisdiction}</strong> &middot; Published:{' '}
            <strong>{source.publishedAt}</strong> &middot; Last verified:{' '}
            <strong>{profile.lastVerifiedAt}</strong>
          </span>
          <a
            href={profile.portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="cci-link"
          >
            Official portal ({source.title})
          </a>
        </div>

        <p className="cci-helper">
          Statutory anchors:{' '}
          {statutoryAnchors.map((a, idx) => (
            <span key={a.id}>
              <a href={a.url} target="_blank" rel="noopener noreferrer" className="cci-link">
                {a.title}
              </a>
              {idx < statutoryAnchors.length - 1 ? ' · ' : ''}
            </span>
          ))}
        </p>
      </article>
    </section>
  );
}

export function SafeReportingPanel({
  references,
  onAddReference,
  onDeleteReference,
  onClearAllReferences,
  recoveredFromCorruption,
  referenceDate,
}) {
  const [situation, setSituation] = useState('safety_concern');
  const [maskedReference, setMaskedReference] = useState('');
  const [stateCode, setStateCode] = useState('MH');
  const [channelId, setChannelId] = useState('ch_1098');
  const [stageId, setStageId] = useState('authority_contacted');
  const [rawNote, setRawNote] = useState('');
  const [formError, setFormError] = useState('');
  const [redactionNotice, setRedactionNotice] = useState('');

  const plan = buildSafeReportingPlan(situation);

  function handleSave(event) {
    event.preventDefault();
    setFormError('');
    setRedactionNotice('');

    const refCheck = validateMaskedReference(maskedReference);
    if (!refCheck.valid) {
      setFormError(refCheck.error);
      return;
    }

    const noteCheck = redactChildSensitiveText(rawNote);
    if (noteCheck.hadRedactions) {
      setRedactionNotice(
        `Sensitive details were automatically masked (${noteCheck.redactions.join(', ')}) before saving locally.`
      );
    }

    onAddReference({
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      maskedReference: refCheck.value,
      stateCode,
      channelId,
      stageId,
      loggedDate: typeof referenceDate === 'string' ? referenceDate : new Date().toISOString().slice(0, 10),
      sanitizedNote: noteCheck.sanitized,
    });

    setMaskedReference('');
    setRawNote('');
  }

  return (
    <section className="cci-panel" aria-labelledby="cci-report-heading">
      <div>
        <h2 id="cci-report-heading">Safe Reporting Route &amp; Local Reference Log</h2>
        <p className="cci-helper">
          This portal never files complaints directly and never stores child-identifying data. Follow the emergency-first
          official channels below and optionally keep a masked, on-device reminder.
        </p>
      </div>

      <div className="cci-field" style={{ maxWidth: '420px' }}>
        <label htmlFor="cci-situation-select">Which situation are you responding to?</label>
        <select
          id="cci-situation-select"
          className="cci-select"
          value={situation}
          onChange={(e) => setSituation(e.target.value)}
        >
          <option value="immediate_danger">Immediate physical danger or emergency right now</option>
          <option value="safety_concern">Care, protection, neglect, or safeguarding concern</option>
          <option value="unregistered_or_inspection">Unregistered home or overdue inspection disclosure</option>
        </select>
      </div>

      <div className="cci-emergency-strip" role="note" aria-label="Recommended first step">
        <div>
          <strong>Recommended first step: {plan.headline}</strong>
          <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem', fontSize: '0.86rem' }}>
            {plan.privacyReminders.map((rem) => (
              <li key={rem}>{rem}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="cci-channel-grid">
        {plan.channels.map((ch, index) => {
          const source = OFFICIAL_SOURCES.find((s) => s.id === ch.sourceId);
          return (
            <article key={ch.id} className="cci-card">
              <div className="cci-card-header">
                <div>
                  <h3>
                    {index + 1}. {ch.name}
                  </h3>
                  <p className="cci-card-meta">{ch.authorityType}</p>
                </div>
                <span className={`cci-badge ${index === 0 ? 'cci-badge-alert' : 'cci-badge-sample'}`}>
                  {index === 0 ? 'Priority' : 'Channel'}
                </span>
              </div>
              <p>
                <strong>Contact:</strong> {ch.contact}
              </p>
              <p className="cci-helper">{ch.whenToUse}</p>
              <p className="cci-helper">
                <strong>Privacy rule:</strong> {ch.privacyNote}
              </p>
              <div className="cci-provenance">
                <span>{source ? `Verified: ${source.verifiedAt}` : 'Official channel'}</span>
                <a href={ch.url} target="_blank" rel="noopener noreferrer" className="cci-link">
                  Open official link
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <article className="cci-card" aria-labelledby="cci-local-log-heading">
        <div className="cci-card-header">
          <div>
            <h3 id="cci-local-log-heading">On-Device Masked Reference Log (Optional)</h3>
            <p className="cci-card-meta">
              Stored strictly in your browser (`localStorage` with memory fallback). Not transmitted or verified with any
              government portal.
            </p>
          </div>
          <span className="cci-badge cci-badge-muted">Local only</span>
        </div>

        {recoveredFromCorruption && (
          <div className="cci-alert-warn" role="status">
            Saved browser notes could not be parsed and were safely reset to prevent displaying invalid data.
          </div>
        )}

        <form onSubmit={handleSave} noValidate>
          <div className="cci-filters" style={{ marginBottom: '0.75rem' }}>
            <div className="cci-field">
              <label htmlFor="cci-ref-code">Masked reference ID *</label>
              <input
                id="cci-ref-code"
                type="text"
                className="cci-input"
                placeholder="e.g., REF-MH-2026-XX12"
                value={maskedReference}
                onChange={(e) => setMaskedReference(e.target.value)}
                aria-invalid={Boolean(formError)}
                aria-describedby="cci-ref-help"
              />
              <p id="cci-ref-help" className="cci-helper">
                4–32 chars, mask digits with XX. No child names, phone numbers, or emails.
              </p>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-ref-state">State / UT</label>
              <select
                id="cci-ref-state"
                className="cci-select"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
              >
                {STATE_PROFILES.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-ref-channel">Channel contacted</label>
              <select
                id="cci-ref-channel"
                className="cci-select"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
              >
                {SAFE_REPORTING_CHANNELS.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cci-field">
              <label htmlFor="cci-ref-stage">Personal follow-up stage</label>
              <select
                id="cci-ref-stage"
                className="cci-select"
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
              >
                {LOCAL_REFERENCE_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="cci-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="cci-ref-note">Non-identifying note (optional, auto-redacted)</label>
            <textarea
              id="cci-ref-note"
              className="cci-textarea"
              placeholder="Write a brief neutral reminder without names, photos, schools, phones, or Aadhaar numbers."
              value={rawNote}
              onChange={(e) => setRawNote(e.target.value)}
              maxLength={400}
            />
          </div>

          {formError && (
            <div className="cci-alert-error" role="alert" style={{ marginBottom: '0.75rem' }}>
              {formError}
            </div>
          )}

          {redactionNotice && (
            <div className="cci-alert-warn" role="status" style={{ marginBottom: '0.75rem' }}>
              {redactionNotice}
            </div>
          )}

          <div className="cci-filter-actions">
            <button type="submit" className="cci-btn cci-btn-primary">
              Save masked reference locally
            </button>
            {references.length > 0 && (
              <button type="button" className="cci-btn cci-btn-danger" onClick={onClearAllReferences}>
                Clear all local notes
              </button>
            )}
          </div>
        </form>

        {references.length === 0 ? (
          <div className="cci-empty" style={{ marginTop: '0.75rem' }}>
            No local masked references saved on this device.
          </div>
        ) : (
          <div className="cci-record-list" style={{ marginTop: '0.75rem' }}>
            {references.map((item) => {
              const stageMeta = LOCAL_REFERENCE_STAGES.find((s) => s.id === item.stageId);
              const chMeta = SAFE_REPORTING_CHANNELS.find((c) => c.id === item.channelId);
              return (
                <div key={item.id} className="cci-ref-item">
                  <div className="cci-card-header">
                    <div>
                      <strong>{item.maskedReference}</strong>
                      <p className="cci-card-meta">
                        {item.stateCode} &middot; {chMeta ? chMeta.name : item.channelId} &middot; Logged{' '}
                        {item.loggedDate}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="cci-btn cci-btn-danger"
                      onClick={() => onDeleteReference(item.id)}
                      aria-label={`Remove local reference ${item.maskedReference}`}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="cci-badge-row">
                    <span className="cci-badge cci-badge-muted">
                      {stageMeta ? stageMeta.label : item.stageId}
                    </span>
                    <span className="cci-badge cci-badge-warn">Not officially confirmed</span>
                  </div>
                  {item.sanitizedNote && <p className="cci-helper">{item.sanitizedNote}</p>}
                </div>
              );
            })}
          </div>
        )}
      </article>
    </section>
  );
}

export function OfficialSourcesPanel({ referenceDate }) {
  return (
    <section className="cci-panel" aria-labelledby="cci-sources-heading">
      <div>
        <h2 id="cci-sources-heading">Official Sources, Dates &amp; Data Limitations</h2>
        <p className="cci-helper">
          Every statutory rule, form, helpline, and state portal referenced in this workspace links directly to an
          authentic HTTPS <code>.gov.in</code> or <code>.nic.in</code> source with jurisdiction and last-verified date.
        </p>
      </div>

      <div className="cci-table-wrap">
        <table className="cci-table">
          <thead>
            <tr>
              <th scope="col">Official Source</th>
              <th scope="col">Jurisdiction</th>
              <th scope="col">Published</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Freshness</th>
              <th scope="col">Scope</th>
            </tr>
          </thead>
          <tbody>
            {OFFICIAL_SOURCES.map((src) => {
              const health = evaluateOfficialSourceRecord(src, referenceDate);
              return (
                <tr key={src.id}>
                  <td>
                    <a href={src.url} target="_blank" rel="noopener noreferrer" className="cci-link">
                      {src.title}
                    </a>
                    <div className="cci-helper">{src.department}</div>
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>{src.publishedAt}</td>
                  <td>{src.verifiedAt}</td>
                  <td>
                    <span className={`cci-badge ${toneClass(health.meta.tone)}`}>
                      {health.meta.label}
                    </span>
                  </td>
                  <td>{src.covers}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="cci-two-col">
        <article className="cci-card">
          <h3>Plain-Language Glossary</h3>
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.88rem' }}>
            {GLOSSARY_ITEMS.map((g) => (
              <div key={g.term}>
                <dt style={{ fontWeight: 700 }}>{g.term}</dt>
                <dd style={{ margin: '0.15rem 0 0', color: 'var(--text-secondary, #cbd5e1)' }}>
                  {g.definition}
                </dd>
              </div>
            ))}
          </dl>
        </article>

        <article className="cci-card">
          <h3>Scope Boundaries &amp; Guarantees</h3>
          <ul style={{ margin: 0, paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.88rem' }}>
            {PORTAL_DISCLAIMERS.map((line) => (
              <li key={line}>{line}</li>
            ))}
            <li>
              <strong>Update cadence:</strong> Statutory laws and central forms reviewed quarterly; state portal link
              availability audited monthly; stale (&gt;180 days) and unavailable records are visibly flagged.
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
}
