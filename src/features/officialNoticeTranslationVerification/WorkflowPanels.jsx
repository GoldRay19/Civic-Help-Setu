/**
 * @file WorkflowPanels.jsx
 * @description Tab panel components for Issue #7337:
 * Official Notice Translation & Plain-Language Verification Workflow.
 */

import { Link } from 'react-router-dom';
import {
  GOVERNANCE_TIER_LABELS,
  LEGAL_MEANING_CHECKS,
  REVIEW_STATUSES,
  REVIEW_STATUS_LABELS,
} from './schema.js';
import { validateOfficialUrl } from './privacy.js';
import {
  FOLLOW_UP_STEPS,
  GLOSSARY_TERMS,
  RELATED_CIVIC_TOOLS,
  VERIFICATION_CHECKLIST,
} from './catalog.js';
import {
  assessSourceFreshness,
  evaluateClauseTraceability,
  validateLegalMeaningCheck,
} from './engine.js';

function StatusBadge({ status }) {
  const labels = {
    verified: 'VERIFIED',
    aging: 'AGING (>90d)',
    stale: 'STALE (>180d)',
    missing: 'MISSING',
    conflicting: 'CONFLICTING',
    expired: 'EXPIRED',
    unavailable: 'UNAVAILABLE',
  };
  return (
    <span className={`ontv-badge ontv-badge--${status || 'missing'}`}>
      {labels[status] || String(status).toUpperCase()}
    </span>
  );
}

function SafeOfficialLink({ url, label, fallbackText }) {
  const check = validateOfficialUrl(url);
  if (!check.valid) {
    return <span className="ontv-badge ontv-badge--missing">{fallbackText}</span>;
  }
  return (
    <a
      className="ontv-link"
      href={check.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label} ({check.host})
    </a>
  );
}

export function RouteAndPrecedencePanel({ route, notice, copy, lang }) {
  const tierLabel = GOVERNANCE_TIER_LABELS[route.tier]?.[lang] || route.tier;
  const reviewLabel =
    REVIEW_STATUS_LABELS[notice.reviewStatus]?.[lang] || notice.reviewStatus;

  return (
    <div>
      <h2>{copy.tabs.route}</h2>

      <div className="ontv-card">
        <div className="ontv-card-header">
          <strong>
            {route.jurisdiction.label[lang]} · {tierLabel}
          </strong>
          <StatusBadge status={route.primaryAssessment.status} />
        </div>
        <p>
          <strong>{copy.common.geography}:</strong> {route.jurisdiction.label[lang]} (
          {route.jurisdiction.code})
        </p>
        <p>
          <strong>Authoritative language rule:</strong> {route.authoritativeLanguage}
        </p>
        <p>
          <strong>Primary portal / gazette:</strong>{' '}
          {route.primarySource ? (
            <>
              {route.primarySource.title} —{' '}
              <SafeOfficialLink
                url={route.primarySource.sourceUrl}
                label={copy.common.openOfficial}
                fallbackText={copy.common.unverifiedHost}
              />
            </>
          ) : (
            copy.common.unverifiedHost
          )}
        </p>
        {route.primarySource && (
          <p>
            <strong>{copy.common.authority}:</strong> {route.primarySource.authority} ·{' '}
            <strong>{copy.common.ruleVersion}:</strong> {route.primarySource.ruleVersion} ·{' '}
            <strong>{copy.common.lastVerified}:</strong>{' '}
            {route.primarySource.lastVerifiedDate || 'Not yet verified'}
          </p>
        )}
        <p>{route.primaryAssessment.reason}</p>

        {route.warnings.length > 0 && (
          <div className="ontv-alert ontv-alert--danger" role="alert">
            <strong>Jurisdiction & Source Warnings</strong>
            <ul>
              {route.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <p>
          <strong>Backup / escalation portals:</strong>{' '}
          {route.backupSource && (
            <SafeOfficialLink
              url={route.backupSource.sourceUrl}
              label="Central / Backup Gazette"
              fallbackText={copy.common.unverifiedHost}
            />
          )}
          {route.rtiSource && (
            <>
              {' · '}
              <SafeOfficialLink
                url={route.rtiSource.sourceUrl}
                label="RTI Portal"
                fallbackText={copy.common.unverifiedHost}
              />
            </>
          )}
          {route.grievanceSource && (
            <>
              {' · '}
              <SafeOfficialLink
                url={route.grievanceSource.sourceUrl}
                label="CPGRAMS"
                fallbackText={copy.common.unverifiedHost}
              />
            </>
          )}
        </p>
      </div>

      <div className="ontv-card">
        <div className="ontv-card-header">
          <strong>{notice.title[lang]}</strong>
          <span className="ontv-badge ontv-badge--sample">
            {copy.common.illustrativeBadge}
          </span>
        </div>
        <p>{notice.summary[lang]}</p>
        <p>
          <strong>Notice ref:</strong> {notice.code} · <strong>Status:</strong>{' '}
          {reviewLabel} · <strong>{copy.common.lastVerified}:</strong>{' '}
          {notice.lastVerifiedDate || 'Unverified'}
          {notice.expiryDate ? ` · ${copy.common.expiryDate}: ${notice.expiryDate}` : ''}
        </p>
        <p>
          <strong>Authoritative language (sample):</strong>{' '}
          {notice.authoritativeLanguage}
        </p>
        <div className="ontv-alert ontv-alert--precedence">
          <strong>{copy.precedenceTitle}</strong>
          <span>{notice.precedenceNote[lang]}</span>
        </div>
      </div>
    </div>
  );
}

export function PlainLanguageClausesPanel({
  notice,
  sourcesById,
  referenceDate,
  copy,
  lang,
}) {
  const legalStatus = validateLegalMeaningCheck(notice.legalMeaningCheck);

  return (
    <div>
      <h2>{copy.tabs.clauses}</h2>
      <p>
        <span className="ontv-badge ontv-badge--sample">
          {copy.common.illustrativeBadge}
        </span>{' '}
        <strong>{notice.code}:</strong> {notice.title[lang]}
      </p>

      {notice.clauses.map((clause) => {
        const trace = evaluateClauseTraceability(clause, sourcesById, referenceDate);
        return (
          <article key={clause.id} className="ontv-card">
            <div className="ontv-card-header">
              <h3>{clause.label}</h3>
              <span
                className={`ontv-badge ${
                  trace.approvalReady
                    ? 'ontv-badge--verified'
                    : trace.unlinkedCount > 0 || trace.blockedCount > 0
                      ? 'ontv-badge--conflicting'
                      : 'ontv-badge--aging'
                }`}
              >
                {trace.approvalReady
                  ? 'All claims verified'
                  : `${trace.blockedCount} flagged / ${trace.unlinkedCount} unlinked`}
              </span>
            </div>

            <div className="ontv-clause-grid">
              <div className="ontv-clause-box ontv-clause-box--original">
                <h4>{copy.common.originalText}</h4>
                <p>{clause.originalText}</p>
              </div>
              <div className="ontv-clause-box ontv-clause-box--en">
                <h4>{copy.common.plainEnText}</h4>
                <p>{clause.plainEn}</p>
              </div>
              <div className="ontv-clause-box ontv-clause-box--hi">
                <h4>{copy.common.plainHiText}</h4>
                <p>{clause.plainHi}</p>
              </div>
            </div>

            <p className="ontv-alert ontv-alert--precedence">
              <strong>Meaning-preservation warning</strong>
              {clause.riskNote[lang]}
            </p>

            <h4>{copy.common.claimsHeading}</h4>
            <div className="ontv-table-wrap">
              <table className="ontv-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Detail</th>
                    <th>Value</th>
                    <th>Jurisdiction</th>
                    <th>Last Verified</th>
                    <th>Source Link</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {trace.results.map(({ claim, source, assessment }) => (
                    <tr key={`${clause.id}-${claim.type}-${claim.label}`}>
                      <td>{claim.type.toUpperCase()}</td>
                      <td>{claim.label}</td>
                      <td>{claim.value}</td>
                      <td>{source?.geography || 'Unverified'}</td>
                      <td>{source?.lastVerifiedDate || 'None'}</td>
                      <td>
                        <SafeOfficialLink
                          url={source?.sourceUrl}
                          label={source?.ruleVersion || 'Source'}
                          fallbackText={copy.common.unverifiedHost}
                        />
                      </td>
                      <td>
                        <StatusBadge status={assessment.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        );
      })}

      <div className="ontv-card">
        <h3>
          Legal-Meaning Preservation Checklist ({legalStatus.completedCount}/
          {legalStatus.totalCount})
        </h3>
        <ul className="ontv-checkbox-list">
          {LEGAL_MEANING_CHECKS.map((item) => {
            const passed = Boolean(notice.legalMeaningCheck?.[item.key]);
            return (
              <li key={item.key} className="ontv-checkbox-item">
                <span
                  className={`ontv-badge ${
                    passed ? 'ontv-badge--verified' : 'ontv-badge--conflicting'
                  }`}
                >
                  {passed ? 'PASS' : 'PENDING'}
                </span>{' '}
                {item[lang]}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function BilingualReviewPanel({
  draftForm,
  onDraftChange,
  draftErrors,
  draftWarnings,
  feedbackMessage,
  consentGiven,
  onConsentChange,
  savedDrafts,
  onSaveDraft,
  onClearData,
  onExportTxt,
  onExportJson,
  onExportCsv,
  copy,
  lang,
}) {
  return (
    <div>
      <h2>{copy.draft.heading}</h2>

      <div className="ontv-alert ontv-alert--info">
        <strong>{copy.common.noFileUploads}</strong>
        <span>{copy.draft.privacyNotice}</span>
      </div>

      {feedbackMessage && (
        <div
          className={`ontv-alert ${
            feedbackMessage.type === 'error' ? 'ontv-alert--danger' : 'ontv-alert--success'
          }`}
          role="status"
          aria-live="polite"
        >
          {feedbackMessage.text}
        </div>
      )}

      {draftWarnings.length > 0 && (
        <div className="ontv-alert ontv-alert--precedence" role="alert">
          <strong>Validation & Redaction Warnings</strong>
          <ul>
            {draftWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={onSaveDraft} noValidate>
        <div className="ontv-form-grid">
          <div className="ontv-field">
            <label htmlFor="ontv-notice-ref">{copy.draft.noticeRef}</label>
            <input
              id="ontv-notice-ref"
              type="text"
              value={draftForm.noticeRefMasked}
              placeholder={copy.draft.noticeRefPlaceholder}
              aria-invalid={Boolean(draftErrors.noticeRefMasked)}
              aria-describedby={draftErrors.noticeRefMasked ? 'ontv-err-ref' : undefined}
              onChange={(e) => onDraftChange('noticeRefMasked', e.target.value)}
            />
            {draftErrors.noticeRefMasked && (
              <span id="ontv-err-ref" className="ontv-field-error">
                {draftErrors.noticeRefMasked}
              </span>
            )}
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-source-url">{copy.draft.sourceUrl}</label>
            <input
              id="ontv-source-url"
              type="url"
              value={draftForm.sourceUrl}
              placeholder={copy.draft.sourceUrlPlaceholder}
              aria-invalid={Boolean(draftErrors.sourceUrl)}
              aria-describedby={draftErrors.sourceUrl ? 'ontv-err-url' : undefined}
              onChange={(e) => onDraftChange('sourceUrl', e.target.value)}
            />
            {draftErrors.sourceUrl && (
              <span id="ontv-err-url" className="ontv-field-error">
                {draftErrors.sourceUrl}
              </span>
            )}
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-last-verified">{copy.draft.lastVerified}</label>
            <input
              id="ontv-last-verified"
              type="date"
              value={draftForm.lastVerifiedDate}
              aria-invalid={Boolean(draftErrors.lastVerifiedDate)}
              aria-describedby={draftErrors.lastVerifiedDate ? 'ontv-err-date' : undefined}
              onChange={(e) => onDraftChange('lastVerifiedDate', e.target.value)}
            />
            {draftErrors.lastVerifiedDate && (
              <span id="ontv-err-date" className="ontv-field-error">
                {draftErrors.lastVerifiedDate}
              </span>
            )}
          </div>

          <div className="ontv-field">
            <label htmlFor="ontv-target-status">{copy.draft.targetStatus}</label>
            <select
              id="ontv-target-status"
              value={draftForm.targetStatus}
              onChange={(e) => onDraftChange('targetStatus', e.target.value)}
            >
              {REVIEW_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {REVIEW_STATUS_LABELS[status]?.[lang] || status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="ontv-field" style={{ marginBottom: '0.85rem' }}>
          <label htmlFor="ontv-plain-en">{copy.draft.plainEn}</label>
          <textarea
            id="ontv-plain-en"
            rows={3}
            value={draftForm.plainEn}
            aria-invalid={Boolean(draftErrors.plainEn)}
            aria-describedby={draftErrors.plainEn ? 'ontv-err-en' : undefined}
            onChange={(e) => onDraftChange('plainEn', e.target.value)}
          />
          {draftErrors.plainEn && (
            <span id="ontv-err-en" className="ontv-field-error">
              {draftErrors.plainEn}
            </span>
          )}
        </div>

        <div className="ontv-field" style={{ marginBottom: '0.85rem' }}>
          <label htmlFor="ontv-plain-hi">{copy.draft.plainHi}</label>
          <textarea
            id="ontv-plain-hi"
            rows={3}
            value={draftForm.plainHi}
            aria-invalid={Boolean(draftErrors.plainHi)}
            aria-describedby={draftErrors.plainHi ? 'ontv-err-hi' : undefined}
            onChange={(e) => onDraftChange('plainHi', e.target.value)}
          />
          {draftErrors.plainHi && (
            <span id="ontv-err-hi" className="ontv-field-error">
              {draftErrors.plainHi}
            </span>
          )}
        </div>

        <div className="ontv-field" style={{ marginBottom: '0.85rem' }}>
          <label htmlFor="ontv-change-note">{copy.draft.changeNote}</label>
          <input
            id="ontv-change-note"
            type="text"
            value={draftForm.changeNote}
            placeholder={copy.draft.changeNotePlaceholder}
            onChange={(e) => onDraftChange('changeNote', e.target.value)}
          />
        </div>

        <fieldset className="ontv-card">
          <legend>
            <strong>Legal-Meaning Preservation Sign-Off</strong>
          </legend>
          <ul className="ontv-checkbox-list">
            {LEGAL_MEANING_CHECKS.map((item) => (
              <li key={item.key} className="ontv-checkbox-item">
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(draftForm.legalMeaningCheck?.[item.key])}
                    onChange={(e) =>
                      onDraftChange('legalMeaningCheck', {
                        ...draftForm.legalMeaningCheck,
                        [item.key]: e.target.checked,
                      })
                    }
                  />
                  <span>{item[lang]}</span>
                </label>
              </li>
            ))}
          </ul>
          {draftErrors.legalMeaningCheck && (
            <span className="ontv-field-error">{draftErrors.legalMeaningCheck}</span>
          )}
        </fieldset>

        <ul className="ontv-checkbox-list">
          <li className="ontv-checkbox-item">
            <label>
              <input
                type="checkbox"
                checked={Boolean(draftForm.precedenceAcknowledged)}
                onChange={(e) =>
                  onDraftChange('precedenceAcknowledged', e.target.checked)
                }
              />
              <span>{copy.draft.precedenceAck}</span>
            </label>
            {draftErrors.precedenceAcknowledged && (
              <div className="ontv-field-error">{draftErrors.precedenceAcknowledged}</div>
            )}
          </li>
          <li className="ontv-checkbox-item">
            <label>
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => onConsentChange(e.target.checked)}
              />
              <span>{copy.draft.consentLabel}</span>
            </label>
          </li>
        </ul>

        <div className="ontv-actions">
          <button type="submit" className="ontv-btn ontv-btn--primary">
            {copy.draft.saveBtn}
          </button>
          <button
            type="button"
            className="ontv-btn ontv-btn--danger"
            onClick={onClearData}
          >
            {copy.draft.clearBtn}
          </button>
          <button
            type="button"
            className="ontv-btn"
            onClick={onExportTxt}
            disabled={savedDrafts.length === 0}
          >
            {copy.draft.exportTxt}
          </button>
          <button
            type="button"
            className="ontv-btn"
            onClick={onExportJson}
            disabled={savedDrafts.length === 0}
          >
            {copy.draft.exportJson}
          </button>
          <button
            type="button"
            className="ontv-btn"
            onClick={onExportCsv}
            disabled={savedDrafts.length === 0}
          >
            {copy.draft.exportCsv}
          </button>
        </div>
      </form>

      {savedDrafts.length > 0 && (
        <div className="ontv-card" style={{ marginTop: '1.25rem' }}>
          <h3>Saved Local Drafts ({savedDrafts.length})</h3>
          <div className="ontv-table-wrap">
            <table className="ontv-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Jurisdiction</th>
                  <th>Status</th>
                  <th>Verified</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {savedDrafts.map((d) => (
                  <tr key={d.id}>
                    <td>{d.noticeRefMasked}</td>
                    <td>
                      {d.stateCode} ({d.tier})
                    </td>
                    <td>{REVIEW_STATUS_LABELS[d.reviewStatus]?.[lang] || d.reviewStatus}</td>
                    <td>{d.lastVerifiedDate}</td>
                    <td>
                      <SafeOfficialLink
                        url={d.sourceUrl}
                        label="Official URL"
                        fallbackText={copy.common.unverifiedHost}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function VersionHistoryPanel({ notice, customVersions, copy, lang }) {
  const combined = [...(notice.versionHistory || []), ...(customVersions || [])];

  return (
    <div>
      <h2>{copy.tabs.history}</h2>
      <p>
        Immutable editorial log for <strong>{notice.code}</strong> ({notice.title[lang]}).
        Every plain-language change preserves its source version and review status.
      </p>

      <div className="ontv-table-wrap">
        <table className="ontv-table">
          <caption>Revision & bilingual review history</caption>
          <thead>
            <tr>
              <th>Version</th>
              <th>Date</th>
              <th>Role</th>
              <th>Status</th>
              <th>Source Version</th>
              <th>Change Summary</th>
            </tr>
          </thead>
          <tbody>
            {combined.map((entry, idx) => (
              <tr key={`${entry.version}-${entry.date}-${idx}`}>
                <td>
                  <strong>{entry.version}</strong>
                </td>
                <td>{entry.date}</td>
                <td>{entry.role}</td>
                <td>{REVIEW_STATUS_LABELS[entry.status]?.[lang] || entry.status}</td>
                <td>{entry.sourceVersion}</td>
                <td>{entry.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ChecklistsAndFollowUpPanel({
  checkedDocs,
  onToggleCheck,
  copy,
  lang,
}) {
  return (
    <div>
      <h2>{copy.tabs.checklist}</h2>

      <div className="ontv-card">
        <h3>Editorial & Citizen Verification Checklist</h3>
        <ul className="ontv-checkbox-list">
          {VERIFICATION_CHECKLIST.map((item) => (
            <li key={item.id} className="ontv-checkbox-item">
              <label>
                <input
                  type="checkbox"
                  checked={checkedDocs.includes(item.id)}
                  onChange={() => onToggleCheck(item.id)}
                />
                <span>
                  <span className="ontv-badge">
                    {item.group === 'editorial' ? 'EDITORIAL' : 'CITIZEN'}
                  </span>{' '}
                  {item[lang]}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="ontv-card">
        <h3>Clear Follow-Up Steps</h3>
        <ol>
          {FOLLOW_UP_STEPS.map((step) => (
            <li key={step.id} style={{ marginBottom: '0.5rem' }}>
              {step[lang]}
            </li>
          ))}
        </ol>
      </div>

      <div className="ontv-card">
        <h3>Related Civic Help Setu Tools</h3>
        <ul>
          {RELATED_CIVIC_TOOLS.map((tool) => (
            <li key={tool.path} style={{ marginBottom: '0.55rem' }}>
              <Link className="ontv-link" to={tool.path}>
                {tool.label[lang]}
              </Link>{' '}
              — {tool.desc[lang]}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function OfficialSourcesPanel({
  sources,
  referenceDate,
  sourceFilter,
  onFilterChange,
  copy,
}) {
  const filtered = sources.filter((src) => {
    const assessment = assessSourceFreshness(src, referenceDate);
    if (sourceFilter !== 'all' && assessment.status !== sourceFilter) return false;
    return true;
  });

  return (
    <div>
      <h2>{copy.tabs.sources}</h2>
      <p>
        Transparent source freshness audit as of snapshot date{' '}
        <strong>{referenceDate}</strong>. Missing, stale, conflicting, expired, and
        unavailable entries are shown explicitly — never fabricated.
      </p>

      <div className="ontv-field" style={{ maxWidth: 280, marginBottom: '1rem' }}>
        <label htmlFor="ontv-source-filter">Filter by verification status</label>
        <select
          id="ontv-source-filter"
          value={sourceFilter}
          onChange={(e) => onFilterChange(e.target.value)}
        >
          <option value="all">All statuses ({sources.length})</option>
          <option value="verified">Verified</option>
          <option value="aging">Aging (&gt;90 days)</option>
          <option value="stale">Stale (&gt;180 days)</option>
          <option value="missing">Missing URL</option>
          <option value="conflicting">Conflicting</option>
          <option value="expired">Expired</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="ontv-state-box">
          <h3>{copy.states.emptyTitle}</h3>
          <p>{copy.states.emptyBody}</p>
          <button
            type="button"
            className="ontv-btn"
            onClick={() => onFilterChange('all')}
          >
            {copy.states.emptyAction}
          </button>
        </div>
      ) : (
        <div className="ontv-table-wrap">
          <table className="ontv-table">
            <thead>
              <tr>
                <th>Source & Authority</th>
                <th>Jurisdiction / Tier</th>
                <th>Rule Version</th>
                <th>Last Verified</th>
                <th>Status</th>
                <th>Official Link</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((src) => {
                const assessment = assessSourceFreshness(src, referenceDate);
                return (
                  <tr key={src.id}>
                    <td>
                      <strong>{src.title}</strong>
                      <div>{src.authority}</div>
                      <small>{src.notes}</small>
                    </td>
                    <td>
                      {src.geography} ({src.tier})
                    </td>
                    <td>{src.ruleVersion}</td>
                    <td>
                      {src.lastVerifiedDate || 'None'}
                      {src.expiryDate ? <div>Expires: {src.expiryDate}</div> : null}
                    </td>
                    <td>
                      <StatusBadge status={assessment.status} />
                    </td>
                    <td>
                      <SafeOfficialLink
                        url={src.sourceUrl}
                        label={copy.common.openOfficial}
                        fallbackText={copy.common.unverifiedHost}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function GlossaryPanel({ copy, lang }) {
  return (
    <div>
      <h2>{copy.tabs.glossary}</h2>
      <dl>
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="ontv-card">
            <dt>
              <strong>
                {lang === 'hi' ? `${item.hiTerm} (${item.term})` : `${item.term} (${item.hiTerm})`}
              </strong>
            </dt>
            <dd style={{ margin: '0.35rem 0 0' }}>{item[lang]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
