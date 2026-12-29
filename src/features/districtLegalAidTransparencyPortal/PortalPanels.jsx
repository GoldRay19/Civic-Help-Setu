/**
 * @file PortalPanels.jsx
 * @description Modular, accessible UI panels for the District Legal Aid
 * Eligibility, Application and Case-Assignment Transparency Portal (#6437).
 *
 * Security & privacy:
 * - Zero dangerouslySetInnerHTML / raw HTML injection.
 * - All external links pass through HTTPS .gov.in / .nic.in validation.
 * - Non-color-only badges pair explicit text labels with contrast styling.
 */

import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ELIGIBILITY_CATEGORIES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  PORTAL_META,
  PUBLIC_PROCESS_MILESTONES,
  REPORT_ISSUE_TYPES,
} from './catalog.js';
import { detectSensitiveInput } from './privacy.js';

export function StatusBadge({ status = 'neutral', label }) {
  const allowed = new Set([
    'healthy',
    'incomplete',
    'due_soon',
    'stale',
    'unavailable',
    'conflicting',
    'missing_provenance',
    'demo',
    'neutral',
  ]);
  const variant = allowed.has(status) ? status : 'neutral';
  return <span className={`dlatp-badge dlatp-badge--${variant}`}>{label}</span>;
}

export function SourceProvenanceItem({ source }) {
  const health = source.health || {
    status: 'missing_provenance',
    badge: '[MISSING SOURCE]',
    reason: 'Verification status unavailable.',
  };
  return (
    <li className="dlatp-item">
      <div className="dlatp-item-head">
        <h4 className="dlatp-item-title">{source.title}</h4>
        <StatusBadge status={health.status} label={health.badge} />
      </div>
      <p>{source.summary}</p>
      <div className="dlatp-meta-line">
        <span>
          <strong>Authority:</strong> {source.authority}
        </span>
        <span>
          <strong>Jurisdiction:</strong> {source.jurisdiction}
        </span>
        <span>
          <strong>Rule/Ref:</strong> {source.ruleVersion}
        </span>
        <span>
          <strong>Last Verified:</strong> {source.lastVerifiedDate}
        </span>
      </div>
      <p className="dlatp-field-hint">
        <strong>Health check:</strong> {health.reason}
      </p>
      {source.safeUrl ? (
        <a
          className="dlatp-link"
          href={source.safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open official portal: {source.safeUrl}
        </a>
      ) : (
        <span className="dlatp-field-error">Official URL unavailable or failed domain verification.</span>
      )}
    </li>
  );
}

export function AuthorityChannelsPanel({ route }) {
  return (
    <div>
      <section className="dlatp-card" aria-labelledby="dlatp-route-heading">
        <div className="dlatp-item-head">
          <h2 id="dlatp-route-heading">Recommended Authority &amp; Jurisdiction Summary</h2>
          <StatusBadge status="neutral" label="INFORMATIONAL GUIDE ONLY" />
        </div>
        {route.tierMismatchNotice && (
          <div className="dlatp-banner dlatp-banner--warning" role="alert">
            <strong>Authority tier note:</strong> {route.tierMismatchNotice}
          </div>
        )}
        {route.hasUnreliableSource && (
          <div className="dlatp-banner dlatp-banner--alert" role="status">
            <strong>Source freshness alert:</strong> One or more official sources for this locality
            are marked <code>[STALE]</code>, <code>[UNAVAILABLE]</code>, or <code>[CONFLICT]</code>.
            Confirm details directly on the primary portal or helpline 15100 before travelling.
          </div>
        )}
        <div className="dlatp-grid-2">
          <div>
            <dl className="dlatp-dl">
              <dt>State / Union Territory</dt>
              <dd>{route.displayState}</dd>
              <dt>District / Locality</dt>
              <dd>{route.displayDistrict}</dd>
              <dt>Authority Tier</dt>
              <dd>{route.tierInfo.primaryAuthority}</dd>
            </dl>
          </div>
          <div>
            <dl className="dlatp-dl">
              <dt>Department / Court Forum</dt>
              <dd>{route.department.label}</dd>
              <dt>Service Requested</dt>
              <dd>{route.service.label}</dd>
              <dt>Mandate</dt>
              <dd>{route.tierInfo.mandate}</dd>
            </dl>
          </div>
        </div>
        <div className="dlatp-banner dlatp-banner--boundary">
          <p style={{ margin: '0 0 0.35rem' }}>
            <strong>State / UT variation:</strong> {route.profile.channelNote}
          </p>
          <p style={{ margin: '0 0 0.35rem' }}>
            <strong>LADCS / Panel variation:</strong> {route.profile.ladcsVariationNote}
          </p>
          <p style={{ margin: 0 }}>
            <strong>Forum note:</strong> {route.department.note}
          </p>
        </div>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-channels-heading">
        <h3 id="dlatp-channels-heading">Application &amp; Contact Channels for {route.tierInfo.shortLabel}</h3>
        <p className="dlatp-field-hint">
          This portal never submits applications on your behalf. Use the verified official channels below directly.
        </p>
        <ul className="dlatp-list">
          {route.channels.map((channel) => (
            <li key={channel.id} className="dlatp-item">
              <div className="dlatp-item-head">
                <h4 className="dlatp-item-title">{channel.label}</h4>
                <div className="dlatp-btn-row">
                  <StatusBadge status="neutral" label={channel.mode} />
                  <StatusBadge status={channel.sourceHealth.status} label={channel.sourceHealth.badge} />
                </div>
              </div>
              <p>
                <strong>Best for:</strong> {channel.bestFor}
              </p>
              <p>
                <strong>Accessibility:</strong> {channel.accessibilityNote}
              </p>
              <p className="dlatp-field-hint">
                <strong>Important:</strong> {channel.caveat}
                {channel.lastVerifiedDate ? ` (Source verified: ${channel.lastVerifiedDate})` : ''}
              </p>
              <div className="dlatp-btn-row">
                {channel.safeOfficialUrl && (
                  <a
                    className="dlatp-link"
                    href={channel.safeOfficialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Official link: {channel.safeOfficialUrl}
                  </a>
                )}
                {channel.safeAltUrl && (
                  <a
                    className="dlatp-link"
                    href={channel.safeAltUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Alternate NIC mirror (verify active): {channel.safeAltUrl}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-route-sources-heading">
        <h3 id="dlatp-route-sources-heading">Official Sources Linked to This Jurisdiction</h3>
        <ul className="dlatp-list">
          {route.sources.map((src) => (
            <SourceProvenanceItem key={src.id} source={src} />
          ))}
        </ul>
      </section>
    </div>
  );
}

export function EligibilityDeclarationsPanel({
  guide,
  selectedCategoryId,
  onSelectCategory,
  checkedDeclarations,
  onToggleDeclaration,
  checkedDocs,
  onToggleDoc,
}) {
  return (
    <div>
      <section className="dlatp-card" aria-labelledby="dlatp-elig-heading">
        <div className="dlatp-item-head">
          <h2 id="dlatp-elig-heading">Free Legal Aid Eligibility Guide (Section 12 — Informational Only)</h2>
          <StatusBadge status="incomplete" label="NOT A LEGAL DETERMINATION" />
        </div>
        <div className="dlatp-banner dlatp-banner--warning">
          <strong>Important boundary:</strong> Selecting a category below only adjusts your reading checklist.
          It does <strong>not</strong> verify legal, financial, or technical eligibility. Only the competent
          Legal Services Authority verifies eligibility after formal scrutiny.
        </div>

        <div className="dlatp-field" style={{ maxWidth: '560px', marginBottom: '1rem' }}>
          <label htmlFor="dlatp-elig-select">Explore a statutory category (Legal Services Authorities Act, 1987)</label>
          <select
            id="dlatp-elig-select"
            value={selectedCategoryId}
            onChange={(e) => onSelectCategory(e.target.value)}
          >
            {ELIGIBILITY_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.sectionRef} — {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="dlatp-item" role="region" aria-label="Selected eligibility category details">
          <div className="dlatp-item-head">
            <h3 className="dlatp-item-title">
              {guide.category.sectionRef}: {guide.category.label}
            </h3>
            <StatusBadge
              status={guide.category.requiresIncomeThreshold ? 'due_soon' : 'neutral'}
              label={guide.category.requiresIncomeThreshold ? 'INCOME RULE VARIES BY STATE' : 'STATUTORY CATEGORY'}
            />
          </div>
          <p>{guide.category.plainSummary}</p>
          <p>
            <strong>Typical proof (kept offline):</strong> {guide.category.typicalProof}
          </p>
          <p>
            <strong>Income rule note:</strong> {guide.incomeThresholdNote}
          </p>
          <p className="dlatp-field-hint">{guide.category.caveat}</p>
        </div>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-decl-heading">
        <h3 id="dlatp-decl-heading">Required Declarations Checklist</h3>
        <p className="dlatp-field-hint">
          Review these plain-language declarations before visiting the Front Office or official LSAMS portal.
          Ticking items only tracks your local preparation — nothing is signed or submitted here.
        </p>
        <ul className="dlatp-list">
          {guide.declarations.map((decl) => {
            const checked = checkedDeclarations.includes(decl.id);
            return (
              <li key={decl.id}>
                <label className="dlatp-check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDeclaration(decl.id)}
                  />
                  <span>
                    <strong>{decl.title}</strong>{' '}
                    <StatusBadge
                      status={decl.mandatory ? 'neutral' : 'demo'}
                      label={decl.mandatory ? 'STANDARD' : 'CONDITIONAL'}
                    />
                    <br />
                    <span className="dlatp-field-hint">{decl.plainText}</span>
                    <br />
                    <span className="dlatp-field-hint">
                      <em>Check:</em> {decl.verificationHint}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-docs-heading">
        <h3 id="dlatp-docs-heading">Documents to Keep Ready Offline</h3>
        <p className="dlatp-field-hint">
          File uploads are intentionally disabled. Keep originals and photocopies offline for direct submission to the authority.
        </p>
        <ul className="dlatp-list">
          {guide.documents.map((doc) => {
            const checked = checkedDocs.includes(doc.id);
            return (
              <li key={doc.id}>
                <label className="dlatp-check-row">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onToggleDoc(doc.id)}
                  />
                  <span>
                    <strong>{doc.label}</strong>{' '}
                    <StatusBadge
                      status={doc.recommendedForSelection ? 'healthy' : 'neutral'}
                      label={doc.mandatory ? 'CORE' : doc.recommendedForSelection ? 'RECOMMENDED' : 'IF APPLICABLE'}
                    />
                    <br />
                    <span className="dlatp-field-hint">{doc.keepOfflineNote}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function MilestonesTransparencyPanel({
  samples,
  showDemoSamples,
  onToggleDemoSamples,
  milestoneNotes,
  noteForm,
  noteError,
  onChangeNoteForm,
  onAddMilestoneNote,
  onDeleteMilestoneNote,
}) {
  const refWarning = detectSensitiveInput(noteForm.localRef);
  const noteWarning = detectSensitiveInput(noteForm.note);

  return (
    <div>
      <section className="dlatp-card" aria-labelledby="dlatp-ms-heading">
        <div className="dlatp-item-head">
          <h2 id="dlatp-ms-heading">Public Process Milestones &amp; Case-Assignment Transparency</h2>
          <StatusBadge status="neutral" label="NO LIVE LSAMS FEED" />
        </div>
        <p>
          These 7 public stages explain what happens from initial enquiry through panel advocate or LADCS assignment.
          Civic Help Setu does not pull live application status — verify filed court dates directly on{' '}
          <a
            className="dlatp-link"
            href="https://services.ecourts.gov.in/ecourtindia_v6/"
            target="_blank"
            rel="noopener noreferrer"
          >
            eCourts Services
          </a>{' '}
          and application tracking on{' '}
          <a
            className="dlatp-link"
            href="https://nalsa.gov.in/lsams/"
            target="_blank"
            rel="noopener noreferrer"
          >
            NALSA LSAMS
          </a>
          .
        </p>
        <ol className="dlatp-list">
          {PUBLIC_PROCESS_MILESTONES.map((step) => (
            <li key={step.id} className="dlatp-item">
              <div className="dlatp-item-head">
                <h3 className="dlatp-item-title">
                  <span className="dlatp-milestone-step" aria-hidden="true">
                    {step.order}
                  </span>
                  Step {step.order}: {step.title}
                </h3>
                <StatusBadge status="neutral" label="NO LIVE FEED" />
              </div>
              <p>{step.transparencyNote}</p>
              <div className="dlatp-meta-line">
                <span>
                  <strong>Owner:</strong> {step.officialOwner}
                </span>
                <span>
                  <strong>Public Record:</strong> {step.publicArtifact}
                </span>
              </div>
              <p className="dlatp-field-hint">{step.slaNote}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-log-heading">
        <h3 id="dlatp-log-heading">Local Follow-Up Note Tracker (Privacy-Masked)</h3>
        <p className="dlatp-field-hint">
          Log your own masked follow-up notes locally. Sensitive IDs, CNR numbers, FIR numbers, phone numbers,
          emails, and personal names are scrubbed before saving.
        </p>
        <form onSubmit={onAddMilestoneNote} noValidate>
          <div className="dlatp-grid-2">
            <div className="dlatp-field">
              <label htmlFor="dlatp-ms-select">Process milestone</label>
              <select
                id="dlatp-ms-select"
                value={noteForm.milestoneId}
                onChange={(e) => onChangeNoteForm({ milestoneId: e.target.value })}
              >
                {PUBLIC_PROCESS_MILESTONES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.order}. {m.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="dlatp-field">
              <label htmlFor="dlatp-ms-class">Note classification</label>
              <select
                id="dlatp-ms-class"
                value={noteForm.classification}
                onChange={(e) => onChangeNoteForm({ classification: e.target.value })}
              >
                <option value="observation">Resident observation (unverified)</option>
                <option value="official_copy">Copied from official written receipt</option>
                <option value="private_note">Private reminder (excluded from summary export)</option>
              </select>
            </div>
            <div className="dlatp-field">
              <label htmlFor="dlatp-ms-ref">Masked local reference marker (optional)</label>
              <input
                id="dlatp-ms-ref"
                type="text"
                maxLength={40}
                placeholder="e.g. LOCAL-2026-01"
                value={noteForm.localRef}
                onChange={(e) => onChangeNoteForm({ localRef: e.target.value })}
              />
              {refWarning.hasSensitive && (
                <span className="dlatp-field-error" role="alert">
                  Privacy warning: detected {refWarning.categories.join(', ')}. It will be masked automatically.
                </span>
              )}
            </div>
            <div className="dlatp-field">
              <label htmlFor="dlatp-ms-date">Date (YYYY-MM-DD, optional)</label>
              <input
                id="dlatp-ms-date"
                type="date"
                value={noteForm.recordedDate}
                onChange={(e) => onChangeNoteForm({ recordedDate: e.target.value })}
              />
            </div>
          </div>
          <div className="dlatp-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="dlatp-ms-note">Short neutral note</label>
            <textarea
              id="dlatp-ms-note"
              maxLength={500}
              placeholder="e.g. Requested written inward stamp at Front Office desk; advised to re-check next week."
              value={noteForm.note}
              onChange={(e) => onChangeNoteForm({ note: e.target.value })}
            />
            {noteWarning.hasSensitive && (
              <span className="dlatp-field-error" role="alert">
                Privacy warning: detected {noteWarning.categories.join(', ')}. It will be redacted on save.
              </span>
            )}
            {noteError && (
              <span className="dlatp-field-error" role="alert">
                {noteError}
              </span>
            )}
          </div>
          <div className="dlatp-btn-row" style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="dlatp-btn dlatp-btn--primary">
              Add Masked Local Note
            </button>
          </div>
        </form>

        <div style={{ marginTop: '1rem' }}>
          {milestoneNotes.length === 0 ? (
            <EmptyState
              compact
              title="No local follow-up notes yet"
              message="Add a neutral, privacy-masked note above to track your own visits and receipts."
            />
          ) : (
            <ul className="dlatp-list">
              {milestoneNotes.map((item) => (
                <li key={item.id} className="dlatp-item">
                  <div className="dlatp-item-head">
                    <h4 className="dlatp-item-title">{item.milestoneTitle}</h4>
                    <div className="dlatp-btn-row">
                      <StatusBadge
                        status="neutral"
                        label={
                          item.classification === 'official_copy'
                            ? 'FROM RECEIPT (LOCAL)'
                            : item.classification === 'private_note'
                              ? 'PRIVATE ONLY'
                              : 'OBSERVATION'
                        }
                      />
                      <button
                        type="button"
                        className="dlatp-btn dlatp-btn--danger"
                        onClick={() => onDeleteMilestoneNote(item.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <p>{item.note}</p>
                  <div className="dlatp-meta-line">
                    <span>
                      <strong>Masked Ref:</strong> {item.maskedRef || 'None'}
                    </span>
                    <span>
                      <strong>Date:</strong> {item.recordedDate || 'Not specified'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-samples-heading">
        <div className="dlatp-item-head">
          <h3 id="dlatp-samples-heading">Illustrative District Transparency Samples (Zero Personal Data)</h3>
          <label className="dlatp-check-row" style={{ minHeight: '44px' }}>
            <input
              type="checkbox"
              checked={showDemoSamples}
              onChange={(e) => onToggleDemoSamples(e.target.checked)}
            />
            <span>Show synthetic [DEMO SAMPLE] rows</span>
          </label>
        </div>
        {samples.length === 0 ? (
          <EmptyState
            compact
            title="No sample records displayed"
            message={
              showDemoSamples
                ? 'No illustrative samples match your current state, tier, or service filters.'
                : 'Synthetic [DEMO SAMPLE] rows are currently hidden.'
            }
          />
        ) : (
          <ul className="dlatp-list">
            {samples.map((sample) => (
              <li key={sample.id} className="dlatp-item">
                <div className="dlatp-item-head">
                  <h4 className="dlatp-item-title">
                    {sample.district} — {sample.state}
                  </h4>
                  <div className="dlatp-btn-row">
                    <StatusBadge status="demo" label="[DEMO SAMPLE]" />
                    <StatusBadge status={sample.sourceHealth.status} label={sample.sourceHealth.badge} />
                  </div>
                </div>
                <p>
                  <strong>Channel:</strong> {sample.channelLabel} | <strong>Disclosed stages:</strong>{' '}
                  {sample.disclosedMilestones.join(' → ')}
                </p>
                <p>{sample.accessibilityNote}</p>
                <p className="dlatp-field-hint">{sample.delayFlagNote}</p>
                <div className="dlatp-meta-line">
                  <span>
                    <strong>Source verified:</strong> {sample.lastVerifiedDate}
                  </span>
                  {sample.safeSourceUrl && (
                    <a
                      className="dlatp-link"
                      href={sample.safeSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {sample.safeSourceUrl}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function ReportIssuesPanel({
  form,
  errors,
  drafts,
  onChangeForm,
  onSubmitDraft,
  onRemoveDraft,
}) {
  const summaryWarning = detectSensitiveInput(form.summary);
  const refWarning = detectSensitiveInput(form.localRef);

  return (
    <div>
      <section className="dlatp-card" aria-labelledby="dlatp-report-heading">
        <div className="dlatp-item-head">
          <h2 id="dlatp-report-heading">Prepare an Unsent Report Checklist (Inaccessible Services or Delays)</h2>
          <StatusBadge status="warning" label="UNSENT LOCAL DRAFT ONLY" />
        </div>
        <div className="dlatp-banner dlatp-banner--privacy">
          <strong>Privacy &amp; non-submission guarantee:</strong> {PORTAL_META.privacyNotice} Creating a draft
          here does <strong>not</strong> file a complaint with any government office. Copy or download the
          scrubbed checklist and submit it through the official escalation channels below.
        </div>

        <form onSubmit={onSubmitDraft} noValidate>
          <div className="dlatp-grid-2">
            <div className="dlatp-field">
              <label htmlFor="dlatp-rep-type">Issue category</label>
              <select
                id="dlatp-rep-type"
                value={form.issueType}
                onChange={(e) => onChangeForm({ issueType: e.target.value })}
                aria-invalid={Boolean(errors.issueType)}
              >
                <option value="">Select an issue category</option>
                {REPORT_ISSUE_TYPES.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.label}
                  </option>
                ))}
              </select>
              {errors.issueType && (
                <span className="dlatp-field-error" role="alert">
                  {errors.issueType}
                </span>
              )}
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-rep-tier">Authority tier involved</label>
              <select
                id="dlatp-rep-tier"
                value={form.authorityLevel}
                onChange={(e) => onChangeForm({ authorityLevel: e.target.value })}
                aria-invalid={Boolean(errors.authorityLevel)}
              >
                <option value="local">TLSC / Legal Aid Clinic</option>
                <option value="district">DLSA / LADCS</option>
                <option value="state">SLSA / HCLSC</option>
                <option value="central">NALSA / SCLSC / LSAMS Portal</option>
              </select>
              {errors.authorityLevel && (
                <span className="dlatp-field-error" role="alert">
                  {errors.authorityLevel}
                </span>
              )}
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-rep-state">State / UT</label>
              <input
                id="dlatp-rep-state"
                type="text"
                value={form.stateOrUt}
                onChange={(e) => onChangeForm({ stateOrUt: e.target.value })}
                aria-invalid={Boolean(errors.stateOrUt)}
                placeholder="e.g. Maharashtra"
              />
              {errors.stateOrUt && (
                <span className="dlatp-field-error" role="alert">
                  {errors.stateOrUt}
                </span>
              )}
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-rep-district">District (optional)</label>
              <input
                id="dlatp-rep-district"
                type="text"
                value={form.district}
                onChange={(e) => onChangeForm({ district: e.target.value })}
                placeholder="e.g. Pune District"
              />
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-rep-date">Date observed (YYYY-MM-DD, optional)</label>
              <input
                id="dlatp-rep-date"
                type="date"
                value={form.observedDate}
                onChange={(e) => onChangeForm({ observedDate: e.target.value })}
                aria-invalid={Boolean(errors.observedDate)}
              />
              {errors.observedDate && (
                <span className="dlatp-field-error" role="alert">
                  {errors.observedDate}
                </span>
              )}
            </div>

            <div className="dlatp-field">
              <label htmlFor="dlatp-rep-ref">Masked local reference (optional)</label>
              <input
                id="dlatp-rep-ref"
                type="text"
                maxLength={40}
                value={form.localRef}
                onChange={(e) => onChangeForm({ localRef: e.target.value })}
                aria-invalid={Boolean(errors.localRef)}
                placeholder="e.g. REF-LOCAL-02"
              />
              {refWarning.hasSensitive && (
                <span className="dlatp-field-error" role="alert">
                  Privacy warning: detected {refWarning.categories.join(', ')}. It will be masked.
                </span>
              )}
              {errors.localRef && (
                <span className="dlatp-field-error" role="alert">
                  {errors.localRef}
                </span>
              )}
            </div>
          </div>

          <div className="dlatp-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="dlatp-rep-summary">Neutral factual summary (minimum 15 characters)</label>
            <textarea
              id="dlatp-rep-summary"
              maxLength={1000}
              value={form.summary}
              onChange={(e) => onChangeForm({ summary: e.target.value })}
              aria-invalid={Boolean(errors.summary)}
              placeholder="Describe what barrier or unexplained delay occurred and when, without personal names or ID numbers."
            />
            {summaryWarning.hasSensitive && (
              <span className="dlatp-field-error" role="alert">
                Privacy warning: detected {summaryWarning.categories.join(', ')}. These will be redacted in the draft.
              </span>
            )}
            {errors.summary && (
              <span className="dlatp-field-error" role="alert">
                {errors.summary}
              </span>
            )}
          </div>

          <div className="dlatp-btn-row" style={{ marginTop: '0.85rem' }}>
            <button type="submit" className="dlatp-btn dlatp-btn--primary">
              Generate Scrubbed Unsent Draft
            </button>
          </div>
        </form>

        <div style={{ marginTop: '1rem' }}>
          <h3>Saved Unsent Drafts ({drafts.length})</h3>
          {drafts.length === 0 ? (
            <EmptyState
              compact
              title="No unsent drafts yet"
              message="Use the form above to build a privacy-scrubbed checklist for official escalation."
            />
          ) : (
            <ul className="dlatp-list">
              {drafts.map((draft) => (
                <li key={draft.id} className="dlatp-item">
                  <div className="dlatp-item-head">
                    <h4 className="dlatp-item-title">{draft.issueLabel}</h4>
                    <div className="dlatp-btn-row">
                      <StatusBadge status="incomplete" label="UNSENT DRAFT" />
                      <button
                        type="button"
                        className="dlatp-btn dlatp-btn--danger"
                        onClick={() => onRemoveDraft(draft.id)}
                      >
                        Delete Draft
                      </button>
                    </div>
                  </div>
                  <p>{draft.summary}</p>
                  <div className="dlatp-meta-line">
                    <span>
                      <strong>Location:</strong> {draft.stateOrUt}
                      {draft.district ? ` / ${draft.district}` : ''}
                    </span>
                    <span>
                      <strong>Tier:</strong> {draft.authorityLevel}
                    </span>
                    <span>
                      <strong>Masked Ref:</strong> {draft.maskedRef || 'None'}
                    </span>
                    <span>
                      <strong>Observed:</strong> {draft.observedDate || 'Not specified'}
                    </span>
                  </div>
                  <p className="dlatp-field-hint">
                    <strong>Recommended official route:</strong> {draft.escalationPrimary}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="dlatp-card" aria-labelledby="dlatp-esc-heading">
        <h3 id="dlatp-esc-heading">Official Escalation Ladder (External Submission Only)</h3>
        <ol className="dlatp-list">
          {ESCALATION_LADDER.map((step) => (
            <li key={step.level} className="dlatp-item">
              <div className="dlatp-item-head">
                <h4 className="dlatp-item-title">
                  Level {step.level}: {step.authority}
                </h4>
              </div>
              <p>{step.purpose}</p>
              <p className="dlatp-field-hint">{step.scopeNote}</p>
              <a
                className="dlatp-link"
                href={step.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {step.officialUrl}
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SourcesHealthPanel({
  audit,
  filteredSources,
  sourceFilters,
  onChangeSourceFilters,
  onResetSourceFilters,
  onSimulateUnavailable,
}) {
  return (
    <section className="dlatp-card" aria-labelledby="dlatp-sources-heading">
      <div className="dlatp-item-head">
        <h2 id="dlatp-sources-heading">Official Sources, Verification Dates &amp; Freshness Audit</h2>
        <button
          type="button"
          className="dlatp-btn dlatp-no-print"
          onClick={onSimulateUnavailable}
        >
          Test Unavailable-Source Fallback
        </button>
      </div>
      <p>
        Every time-sensitive reference is tied to an HTTPS <code>.gov.in</code> or <code>.nic.in</code> source with
        explicit jurisdiction and verification date. Reference evaluation date: <strong>{PORTAL_META.referenceDate}</strong>.
        Snapshots older than <strong>{PORTAL_META.staleAfterDays} days</strong> are automatically flagged <code>[STALE]</code>.
      </p>

      <div className="dlatp-kpi-row" aria-label="Source health summary counts">
        <div className="dlatp-kpi">
          <span className="dlatp-kpi-val">{audit.counts.total}</span>
          <span className="dlatp-kpi-lbl">Total Official Sources</span>
        </div>
        <div className="dlatp-kpi">
          <span className="dlatp-kpi-val">{audit.counts.healthy}</span>
          <span className="dlatp-kpi-lbl">Healthy (&le;90 days)</span>
        </div>
        <div className="dlatp-kpi">
          <span className="dlatp-kpi-val">{audit.counts.incomplete + audit.counts.due_soon}</span>
          <span className="dlatp-kpi-lbl">Incomplete / Review Due</span>
        </div>
        <div className="dlatp-kpi">
          <span className="dlatp-kpi-val">
            {audit.counts.stale + audit.counts.unavailable + audit.counts.conflicting + audit.counts.missing_provenance}
          </span>
          <span className="dlatp-kpi-lbl">Stale / Conflict / Unavailable</span>
        </div>
      </div>

      <div className="dlatp-grid-3 dlatp-no-print" style={{ marginBottom: '1rem' }}>
        <div className="dlatp-field">
          <label htmlFor="dlatp-src-cat">Category</label>
          <select
            id="dlatp-src-cat"
            value={sourceFilters.category}
            onChange={(e) => onChangeSourceFilters({ category: e.target.value })}
          >
            <option value="all">All categories</option>
            <option value="rules">Rules &amp; Eligibility</option>
            <option value="forms">Forms &amp; Applications</option>
            <option value="contacts">Authorities &amp; Contacts</option>
            <option value="status">Status &amp; Court Portals</option>
            <option value="grievance">Grievance &amp; Rights</option>
          </select>
        </div>

        <div className="dlatp-field">
          <label htmlFor="dlatp-src-status">Health Status</label>
          <select
            id="dlatp-src-status"
            value={sourceFilters.status}
            onChange={(e) => onChangeSourceFilters({ status: e.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="healthy">Verified Portal</option>
            <option value="incomplete">Incomplete Coverage</option>
            <option value="due_soon">Review Due Soon</option>
            <option value="stale">Stale (&gt;120 days)</option>
            <option value="conflicting">Conflicting References</option>
            <option value="unavailable">Unavailable Deep-Link</option>
          </select>
        </div>

        <div className="dlatp-field">
          <label htmlFor="dlatp-src-search">Search sources</label>
          <input
            id="dlatp-src-search"
            type="search"
            placeholder="Filter by state, authority, or URL"
            value={sourceFilters.query}
            onChange={(e) => onChangeSourceFilters({ query: e.target.value })}
          />
        </div>
      </div>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No official sources match your filters"
          message="Try clearing the search query or selecting a broader health status."
          actionLabel="Reset Source Filters"
          onAction={onResetSourceFilters}
        />
      ) : (
        <ul className="dlatp-list">
          {filteredSources.map((src) => (
            <SourceProvenanceItem key={src.id} source={src} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="dlatp-card" aria-labelledby="dlatp-glossary-heading">
      <h2 id="dlatp-glossary-heading">Plain-Language Glossary</h2>
      <p>Short explanations of legal services acronyms and terms used in this guide.</p>
      <dl className="dlatp-dl">
        {GLOSSARY_TERMS.map((entry) => (
          <div key={entry.term} className="dlatp-item" style={{ marginBottom: '0.5rem' }}>
            <dt>{entry.term}</dt>
            <dd style={{ marginBottom: 0 }}>{entry.plain}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
