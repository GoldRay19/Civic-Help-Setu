/**
 * @file TrackerPanels.jsx
 * @description Modular, accessible panels for the Public Toilet Maintenance
 * Contract and Service Quality Complaint Tracker (#7327).
 */

import { useMemo, useState } from 'react';
import {
  COMPLAINT_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  FOLLOW_UP_STATUSES,
  GLOSSARY_TERMS,
  GUIDE_META,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildFollowUpMilestones,
  computeSourceHealth,
  createFollowUpEntry,
  filterFollowUpHistory,
  filterOfficialSources,
  getCategoryById,
  getJurisdictionById,
  getStatusById,
  summarizeContractDisclosures,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ state = 'unavailable', label = '' }) {
  let cssMod;
  let defaultLabel;

  switch (state) {
    case 'verified':
    case 'present':
      cssMod = 'verified';
      defaultLabel = state === 'present' ? '[PRESENT]' : '[VERIFIED]';
      break;
    case 'outdated':
      cssMod = 'outdated';
      defaultLabel = '[OUTDATED]';
      break;
    case 'conflicting':
      cssMod = 'conflicting';
      defaultLabel = '[CONFLICT]';
      break;
    case 'incomplete':
    case 'missing':
      cssMod = 'incomplete';
      defaultLabel = state === 'missing' ? '[MISSING]' : '[INCOMPLETE]';
      break;
    case 'local':
      cssMod = 'local';
      defaultLabel = '[LOCAL ONLY]';
      break;
    default:
      cssMod = 'unavailable';
      defaultLabel = '[UNAVAILABLE]';
      break;
  }

  return (
    <span className={`ptct-badge ptct-badge--${cssMod}`}>
      {label || defaultLabel}
    </span>
  );
}

export function ProvenanceBox({ routing }) {
  const safeUrl = safeHttpUrl(routing.primaryPortalUrl);

  return (
    <div className="ptct-provenance" role="region" aria-label="Source provenance and freshness">
      <div className="ptct-provenance__row">
        <strong>Authority:</strong> <span>{routing.primaryAuthority}</span>
      </div>
      <div className="ptct-provenance__row">
        <strong>Jurisdiction:</strong> <span>{routing.jurisdiction.name} ({routing.jurisdiction.state})</span>
      </div>
      <div className="ptct-provenance__row">
        <strong>Rule / Channel Version:</strong> <span>{routing.jurisdiction.ruleVersion}</span>
      </div>
      <div className="ptct-provenance__row">
        <strong>Last Verified:</strong>{' '}
        <span>{routing.jurisdiction.lastVerifiedAt}</span>{' '}
        <StatusBadge state={routing.freshness.effectiveState} label={routing.freshness.badge} />{' '}
        <StatusBadge state="local" label="[NO LIVE STATUS]" />
      </div>
      {safeUrl && (
        <div className="ptct-provenance__row">
          <strong>Official Portal:</strong>{' '}
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ptct-link"
          >
            {routing.primaryPortalLabel} ({safeUrl})
          </a>
        </div>
      )}
    </div>
  );
}

export function ContractDisclosurePanel({ disclosureStates, onUpdateDisclosure, routing }) {
  const summary = useMemo(
    () => summarizeContractDisclosures(disclosureStates),
    [disclosureStates]
  );

  return (
    <section className="ptct-panel" aria-labelledby="ptct-contract-heading">
      <div className="ptct-panel__header">
        <h2 id="ptct-contract-heading">Maintenance Contract &amp; User-Charge Disclosure Check</h2>
        <StatusBadge state="local" label="[NO LIVE CONTRACT API]" />
      </div>
      <p className="ptct-muted">
        Check the physical display boards at the facility and record what you actually see.
        Civic Help Setu does <strong>not</strong> invent tender IDs, rupee fee amounts, contractor KPIs, or cleaning schedules.
      </p>

      <div className="ptct-notice ptct-notice--info" role="note">
        <strong>User-charge note for {routing.jurisdiction.name}:</strong>{' '}
        {routing.jurisdiction.feeDisclosureNote}
      </div>

      <div className="ptct-summary-grid" aria-label="Contract disclosure summary">
        <div className="ptct-stat">
          <span className="ptct-stat__value">{summary.counts.present}</span>
          <span className="ptct-stat__label">Present</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{summary.counts.missing}</span>
          <span className="ptct-stat__label">Missing</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{summary.counts.conflicting}</span>
          <span className="ptct-stat__label">Conflicting</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{summary.counts.unavailable}</span>
          <span className="ptct-stat__label">Unavailable</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{summary.counts.unchecked}</span>
          <span className="ptct-stat__label">Unchecked</span>
        </div>
      </div>

      <div className="ptct-list">
        {summary.fields.map((field) => (
          <div key={field.id} className="ptct-card">
            <div className="ptct-card__top">
              <div>
                <h3>{field.label}</h3>
                <p className="ptct-muted">{field.whatToCheck}</p>
              </div>
              <StatusBadge state={field.state} />
            </div>
            <div className="ptct-field ptct-field--compact">
              <label htmlFor={`disclosure-${field.id}`}>Observed status</label>
              <select
                id={`disclosure-${field.id}`}
                value={field.state}
                onChange={(e) => onUpdateDisclosure(field.id, e.target.value)}
              >
                <option value="unchecked">Unchecked</option>
                <option value="present">Present on site board</option>
                <option value="missing">Missing / Not posted</option>
                <option value="conflicting">Conflicting information</option>
                <option value="unavailable">Unavailable / Unreadable</option>
              </select>
            </div>
            {(field.state === 'missing' ||
              field.state === 'conflicting' ||
              field.state === 'unavailable') && (
              <p className="ptct-tip">{field.ifMissing}</p>
            )}
          </div>
        ))}
      </div>

      {summary.hasTransparencyGaps && (
        <div className="ptct-notice ptct-notice--warning" role="status">
          <strong>Transparency gap noted:</strong> One or more maintenance or fee disclosures are missing, conflicting, or unavailable. You may document this on the official municipal portal or request contract terms under the RTI Act, 2005 (central portal:{' '}
          <a href="https://rtionline.gov.in/" target="_blank" rel="noopener noreferrer" className="ptct-link">
            rtionline.gov.in
          </a>
          ; states operate separate RTI portals).
        </div>
      )}
    </section>
  );
}

export function EvidenceChecklistPanel({ items, checkedIds, onToggle, category, ownership }) {
  const completedCount = items.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <section className="ptct-panel" aria-labelledby="ptct-evidence-heading">
      <div className="ptct-panel__header">
        <h2 id="ptct-evidence-heading">Evidence &amp; Documentation Checklist</h2>
        <span className="ptct-chip">
          {completedCount} / {items.length} checked
        </span>
      </div>
      <p className="ptct-muted">
        Adapted for <strong>{category.label}</strong> ({ownership.label}). Civic Help Setu does{' '}
        <strong>not accept file or photo uploads</strong> — keep photos on your own device and crop out faces, bystanders, and personal details before submitting to an official portal.
      </p>

      <ul className="ptct-checklist">
        {items.map((item) => {
          const checked = checkedIds.includes(item.id);
          return (
            <li key={item.id} className="ptct-checklist__item">
              <label className="ptct-checkbox-label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  {item.requiredForRouting && (
                    <>
                      {' '}
                      <StatusBadge state="incomplete" label="[KEY FOR ROUTING]" />
                    </>
                  )}
                  <span className="ptct-checklist__reason">{item.reason}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FollowUpHistoryPanel({
  entries,
  onAddEntry,
  onDeleteEntry,
  defaultJurisdictionId,
  defaultCategoryId,
  firstReportedDate,
  onChangeFirstReportedDate,
}) {
  const [actionDate, setActionDate] = useState(GUIDE_META.referenceDate);
  const [statusId, setStatusId] = useState('submitted_official');
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [jurisdictionId, setJurisdictionId] = useState(defaultJurisdictionId);
  const [facilityLabel, setFacilityLabel] = useState('');
  const [channelNote, setChannelNote] = useState('');
  const [note, setNote] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [successMessage, setSuccessMessage] = useState('');

  const [filterStatus, setFilterStatus] = useState('all');
  const [filterCategory, setFilterCategory] = useState('all');

  const filtered = useMemo(
    () =>
      filterFollowUpHistory(entries, {
        statusId: filterStatus,
        categoryId: filterCategory,
      }),
    [entries, filterStatus, filterCategory]
  );

  const milestones = useMemo(
    () => buildFollowUpMilestones(firstReportedDate),
    [firstReportedDate]
  );

  function handleSubmit(e) {
    e.preventDefault();
    setSuccessMessage('');
    const result = createFollowUpEntry({
      actionDate,
      statusId,
      categoryId,
      jurisdictionId,
      facilityLabel,
      channelNote,
      note,
    });
    if (!result.valid) {
      setFormErrors(result.errors);
      return;
    }
    setFormErrors([]);
    onAddEntry(result.entry);
    if (!firstReportedDate) {
      onChangeFirstReportedDate(result.entry.actionDate);
    }
    setFacilityLabel('');
    setChannelNote('');
    setNote('');
    setSuccessMessage(
      'Follow-up entry added locally (NOT submitted to any government portal or live system).'
    );
  }

  return (
    <section className="ptct-panel" aria-labelledby="ptct-history-heading">
      <div className="ptct-panel__header">
        <h2 id="ptct-history-heading">Complaint Follow-Up History (Local Only)</h2>
        <StatusBadge state="local" label="[USER RECORDED · NON-LIVE]" />
      </div>
      <p className="ptct-muted">
        Keep a personal timeline of dates you reported a defect, sent a reminder, reopened a closed-without-fix issue, or filed an RTI request. Do <strong>not</strong> paste live ticket numbers, names, phone numbers, emails, Aadhaar, OTPs, or home addresses.
      </p>

      <div className="ptct-card ptct-card--subtle">
        <h3>Optional Non-Binding Follow-Up Prompt Dates</h3>
        <div className="ptct-field ptct-field--compact">
          <label htmlFor="ptct-first-date">First complaint date (YYYY-MM-DD)</label>
          <input
            id="ptct-first-date"
            type="date"
            value={firstReportedDate}
            onChange={(e) => onChangeFirstReportedDate(e.target.value)}
          />
        </div>
        {milestones.length > 0 ? (
          <ul className="ptct-milestone-list">
            {milestones.map((ms) => (
              <li key={ms.id}>
                <strong>{ms.targetDate}</strong> ({ms.offsetLabel}) — {ms.title}:{' '}
                <span className="ptct-muted">{ms.note}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ptct-muted">
            Enter a valid date above to see suggested non-binding check-in prompts. Actual SLA timelines come only from your city Citizen Charter.
          </p>
        )}
      </div>

      <form className="ptct-form" onSubmit={handleSubmit} noValidate>
        <h3>Log a New Local Follow-Up Entry</h3>

        {formErrors.length > 0 && (
          <div className="ptct-notice ptct-notice--error" role="alert">
            <strong>Please fix the following:</strong>
            <ul>
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {successMessage && (
          <div className="ptct-notice ptct-notice--success" role="status" aria-live="polite">
            {successMessage}
          </div>
        )}

        <div className="ptct-form-grid">
          <div className="ptct-field">
            <label htmlFor="fu-date">Date</label>
            <input
              id="fu-date"
              type="date"
              value={actionDate}
              onChange={(e) => setActionDate(e.target.value)}
              required
            />
          </div>

          <div className="ptct-field">
            <label htmlFor="fu-status">Follow-Up Status</label>
            <select
              id="fu-status"
              value={statusId}
              onChange={(e) => setStatusId(e.target.value)}
            >
              {FOLLOW_UP_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ptct-field">
            <label htmlFor="fu-city">City / Jurisdiction</label>
            <select
              id="fu-city"
              value={jurisdictionId}
              onChange={(e) => setJurisdictionId(e.target.value)}
            >
              {JURISDICTION_PROFILES.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div className="ptct-field">
            <label htmlFor="fu-category">Issue Category</label>
            <select
              id="fu-category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="ptct-field">
            <label htmlFor="fu-facility">Public Landmark / Ward (no home address)</label>
            <input
              id="fu-facility"
              type="text"
              placeholder="e.g., Market Block East Gate, Ward 12"
              value={facilityLabel}
              onChange={(e) => setFacilityLabel(e.target.value)}
              maxLength={120}
            />
          </div>

          <div className="ptct-field">
            <label htmlFor="fu-channel">Official Channel Used (optional)</label>
            <input
              id="fu-channel"
              type="text"
              placeholder="e.g., Municipal 311 App / Helpline"
              value={channelNote}
              onChange={(e) => setChannelNote(e.target.value)}
              maxLength={120}
            />
          </div>
        </div>

        <div className="ptct-field">
          <label htmlFor="fu-note">Observation / Follow-Up Summary (no personal or ticket IDs)</label>
          <textarea
            id="fu-note"
            rows={3}
            placeholder="Describe the condition observed or follow-up action taken..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
          />
        </div>

        <button type="submit" className="ptct-btn ptct-btn--primary">
          Add Local Follow-Up Entry
        </button>
      </form>

      <div className="ptct-history-controls">
        <h3>Recorded Entries ({filtered.length} shown of {entries.length})</h3>
        <div className="ptct-filter-row">
          <div className="ptct-field ptct-field--compact">
            <label htmlFor="fu-filter-status">Filter by status</label>
            <select
              id="fu-filter-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              {FOLLOW_UP_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ptct-field ptct-field--compact">
            <label htmlFor="fu-filter-category">Filter by category</label>
            <select
              id="fu-filter-category"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="all">All categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="ptct-notice ptct-notice--info" role="status">
          No local follow-up entries match the current view. Add an entry above to start tracking your own follow-up dates.
        </div>
      ) : (
        <ul className="ptct-list">
          {filtered.map((item) => {
            const st = getStatusById(item.statusId);
            const cat = getCategoryById(item.categoryId);
            const jur = getJurisdictionById(item.jurisdictionId);
            return (
              <li key={item.id} className="ptct-card">
                <div className="ptct-card__top">
                  <div>
                    <strong>{item.actionDate}</strong> — {item.facilityLabel}
                    <div className="ptct-meta-line">
                      <span>{jur.name}</span> · <span>{cat.label}</span>
                      {item.channelNote ? <> · <span>{item.channelNote}</span></> : null}
                    </div>
                  </div>
                  <StatusBadge state="local" label={`${st.label} ${st.badge}`} />
                </div>
                <p>{item.note}</p>
                <div className="ptct-card__actions">
                  <button
                    type="button"
                    className="ptct-btn ptct-btn--secondary"
                    onClick={() => onDeleteEntry(item.id)}
                  >
                    Remove Entry
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function EscalationPanel() {
  return (
    <section className="ptct-panel" aria-labelledby="ptct-escalation-heading">
      <h2 id="ptct-escalation-heading">Safe Escalation Ladder</h2>
      <p className="ptct-muted">
        Escalate step-by-step when a maintenance defect persists, a ticket is closed without repair, or contract/user-charge rules are unclear.
      </p>
      <ol className="ptct-list">
        {ESCALATION_LADDER.map((step) => {
          const safeUrl = safeHttpUrl(step.officialUrl);
          return (
            <li key={step.step} className="ptct-card">
              <div className="ptct-card__top">
                <h3>
                  Step {step.step}: {step.title}
                </h3>
                <span className="ptct-chip">{step.tier.toUpperCase()}</span>
              </div>
              <p>
                <strong>When to use:</strong> {step.whenToUse}
              </p>
              <p>{step.action}</p>
              {safeUrl && (
                <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="ptct-link">
                  {step.sourceLabel} ({safeUrl})
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function SourcesPanel() {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [dataKind, setDataKind] = useState('all');

  const health = useMemo(() => computeSourceHealth(OFFICIAL_SOURCES), []);
  const sources = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        query,
        tier,
        freshness,
        dataKind,
      }),
    [query, tier, freshness, dataKind]
  );

  return (
    <section className="ptct-panel" aria-labelledby="ptct-sources-heading">
      <h2 id="ptct-sources-heading">Official Sources &amp; Freshness Audit</h2>
      <p className="ptct-muted">
        Reference date: <strong>{GUIDE_META.referenceDate}</strong>. Records older than{' '}
        <strong>{GUIDE_META.freshnessThresholdDays} days</strong> are automatically flagged{' '}
        <code>[OUTDATED]</code>.
      </p>

      <div className="ptct-summary-grid" aria-label="Source health summary">
        <div className="ptct-stat">
          <span className="ptct-stat__value">{health.total}</span>
          <span className="ptct-stat__label">Total</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{health.verified}</span>
          <span className="ptct-stat__label">Verified</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{health.outdated}</span>
          <span className="ptct-stat__label">Outdated</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{health.conflicting}</span>
          <span className="ptct-stat__label">Conflicting</span>
        </div>
        <div className="ptct-stat">
          <span className="ptct-stat__value">{health.unavailable}</span>
          <span className="ptct-stat__label">Unavailable</span>
        </div>
      </div>

      <div className="ptct-form-grid">
        <div className="ptct-field">
          <label htmlFor="src-query">Search sources</label>
          <input
            id="src-query"
            type="search"
            placeholder="City, ministry, RPwD, RTI..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="ptct-field">
          <label htmlFor="src-tier">Tier</label>
          <select id="src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {TIER_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div className="ptct-field">
          <label htmlFor="src-freshness">Freshness</label>
          <select
            id="src-freshness"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All states</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="ptct-field">
          <label htmlFor="src-kind">Record Kind</label>
          <select id="src-kind" value={dataKind} onChange={(e) => setDataKind(e.target.value)}>
            <option value="all">All records</option>
            <option value="official_reference">Official Reference</option>
            <option value="illustrative_demo">Illustrative Demo</option>
          </select>
        </div>
      </div>

      {sources.length === 0 ? (
        <div className="ptct-notice ptct-notice--info" role="status">
          No sources match your filter criteria.
        </div>
      ) : (
        <ul className="ptct-list">
          {sources.map((src) => {
            const safeUrl = safeHttpUrl(src.sourceUrl);
            return (
              <li key={src.id} className="ptct-card">
                <div className="ptct-card__top">
                  <h3>{src.title}</h3>
                  <div className="ptct-badges">
                    <StatusBadge
                      state={src.freshness.effectiveState}
                      label={src.freshness.badge}
                    />
                    <span className="ptct-chip">
                      {src.dataKind === 'illustrative_demo' ? 'DEMO EXAMPLE' : 'OFFICIAL REF'}
                    </span>
                  </div>
                </div>
                <p className="ptct-meta-line">
                  <strong>{src.authority}</strong> · {src.geography} · {src.ruleVersion} · Last verified:{' '}
                  {src.lastVerifiedAt}
                </p>
                <p className="ptct-muted">{src.note}</p>
                {safeUrl && (
                  <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="ptct-link">
                    {safeUrl}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draftJson, setDraftJson] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    const res = buildCorrectionReportDraft({ issueType, geography, sourceUrl, summary });
    if (!res.valid) {
      setErrors(res.errors);
      setDraftJson('');
      return;
    }
    setErrors([]);
    setDraftJson(JSON.stringify(res.draft, null, 2));
  }

  return (
    <section className="ptct-panel" aria-labelledby="ptct-correction-heading">
      <div className="ptct-panel__header">
        <h2 id="ptct-correction-heading">Report a Catalog Correction (Local Draft)</h2>
        <StatusBadge state="local" label="[UNSENT · LOCAL ONLY]" />
      </div>
      <p className="ptct-muted">
        Generates a validated, unsent JSON draft locally so contributors can open a GitHub issue or pull request. Nothing is transmitted from this page.
      </p>

      <form className="ptct-form" onSubmit={handleSubmit} noValidate>
        {errors.length > 0 && (
          <div className="ptct-notice ptct-notice--error" role="alert">
            <ul>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="ptct-form-grid">
          <div className="ptct-field">
            <label htmlFor="corr-type">Issue Type</label>
            <select
              id="corr-type"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ptct-field">
            <label htmlFor="corr-geo">Affected City / ULB / State</label>
            <input
              id="corr-geo"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Pune, Maharashtra"
            />
          </div>
        </div>

        <div className="ptct-field">
          <label htmlFor="corr-url">Official HTTPS .gov.in / .nic.in URL (optional)</label>
          <input
            id="corr-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.gov.in/"
          />
        </div>

        <div className="ptct-field">
          <label htmlFor="corr-summary">Summary (no personal data, phone, email, or ticket IDs)</label>
          <textarea
            id="corr-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the outdated link, rule change, or conflict (min 15 chars)..."
          />
        </div>

        <button type="submit" className="ptct-btn ptct-btn--primary">
          Generate Local Draft JSON
        </button>
      </form>

      {draftJson && (
        <div className="ptct-card ptct-card--subtle" role="status" aria-live="polite">
          <h3>Generated Local Draft (Not Sent)</h3>
          <pre className="ptct-pre">{draftJson}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="ptct-panel" aria-labelledby="ptct-glossary-heading">
      <h2 id="ptct-glossary-heading">Plain-Language Glossary</h2>
      <dl className="ptct-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="ptct-card">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
