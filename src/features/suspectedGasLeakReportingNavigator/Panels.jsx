/**
 * @file Panels.jsx
 * @description Reusable, accessible UI panels for Issue #8034.
 * Reuses Civic Help Setu's SourceCard component for verified official links.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileWarning,
  Info,
  PhoneCall,
  Printer,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import SourceCard from '../../components/SourceCard.jsx';
import {
  IMMEDIATE_SAFETY_STEPS,
  POST_INCIDENT_STEPS,
  PROHIBITED_SCOPE_NOTICE,
  SEPARATION_MATRIX,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildPrintableCardText,
  buildPublicCatalogCsv,
} from './navigatorEngine.js';
import { maskReferenceId } from './privacy.js';
import {
  CORRECTION_CATEGORIES,
  GAS_TYPES,
  JURISDICTION_OPTIONS,
  SITUATION_TYPES,
} from './schema.js';

const FRESHNESS_BADGE_LABELS = {
  fresh: 'Fresh',
  aging: 'Aging',
  stale: 'Stale',
  outdated: 'Outdated',
  unavailable: 'Unavailable',
};

const ROLE_LABELS = {
  emergency: 'Emergency',
  emergency_directory: 'Official Directory',
  billing: 'Billing / Non-Emergency',
  followup: 'Post-Incident Follow-Up',
  reference: 'Safety Reference',
  warning: 'Warning / Superseded',
};

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function EmergencyBanner({ copy, plainMode, isOnline, resolved }) {
  const erssHref = resolved.alwaysEmergencyContacts.erss112?.telHref || 'tel:112';
  const lpgHref = resolved.alwaysEmergencyContacts.lpg1906?.telHref || 'tel:1906';

  return (
    <div className="sgl-banners">
      {!isOnline && (
        <div className="sgl-banner sgl-banner--offline" role="status">
          <strong>Offline mode:</strong> {copy.offlineBanner}
        </div>
      )}

      <div className="sgl-banner sgl-banner--emergency" role="region" aria-label={copy.emergencyBannerTitle}>
        <div className="sgl-banner__header">
          <ShieldAlert size={20} aria-hidden="true" />
          <strong>{copy.emergencyBannerTitle}</strong>
        </div>
        <ol className="sgl-safety-list">
          {IMMEDIATE_SAFETY_STEPS.map((step) => (
            <li key={step.id}>{plainMode ? step.plain : step.text}</li>
          ))}
        </ol>
        <div className="sgl-emergency-actions">
          <a className="sgl-btn sgl-btn--danger" href={erssHref}>
            <PhoneCall size={16} aria-hidden="true" />
            <span>{copy.emergencyCall112}</span>
          </a>
          <a className="sgl-btn sgl-btn--warning" href={lpgHref}>
            <PhoneCall size={16} aria-hidden="true" />
            <span>{copy.emergencyCall1906}</span>
          </a>
        </div>
      </div>

      <div className="sgl-banner sgl-banner--scope">
        <div className="sgl-banner__header">
          <Info size={18} aria-hidden="true" />
          <span>{copy.independentNotice}</span>
        </div>
        <p className="sgl-scope-boundary">{PROHIBITED_SCOPE_NOTICE}</p>
      </div>
    </div>
  );
}

export function ChannelCard({ channel, copy }) {
  const statusTone = channel.freshness?.level || 'unavailable';
  const isBilling = channel.channelRole === 'billing';
  const isOutdated = statusTone === 'outdated' || channel.verificationStatus === 'outdated';
  const isUnavailable = statusTone === 'unavailable' || channel.verificationStatus === 'unavailable';

  return (
    <article
      className={`sgl-card sgl-channel sgl-channel--${statusTone} ${isBilling ? 'sgl-channel--billing' : ''}`}
      data-channel-id={channel.id}
    >
      <div className="sgl-channel__top">
        <div className="sgl-badges">
          <span className={`sgl-badge sgl-badge--role-${channel.channelRole}`}>
            {ROLE_LABELS[channel.channelRole] || 'Reference'}
          </span>
          <span className={`sgl-badge sgl-badge--${statusTone}`}>
            {FRESHNESS_BADGE_LABELS[statusTone] || statusTone}
          </span>
          {channel.verificationStatus === 'ambiguous' && (
            <span className="sgl-badge sgl-badge--aging">Ambiguous GA</span>
          )}
          {channel.verificationStatus === 'partial' && (
            <span className="sgl-badge sgl-badge--aging">Verify on bill</span>
          )}
        </div>
        <h3 className="sgl-channel__title">{channel.title}</h3>
        <p className="sgl-channel__meta">
          <strong>Authority:</strong> {channel.authority}
        </p>
        <p className="sgl-channel__meta">
          <strong>Jurisdiction:</strong> {channel.jurisdiction}
        </p>
        <p className="sgl-channel__meta">
          <strong>Last verified:</strong>{' '}
          {channel.lastVerifiedDate ? `${channel.lastVerifiedDate} (${channel.freshness.label})` : 'Not verified'}
        </p>
      </div>

      {channel.number && (
        <div className="sgl-number-box">
          {channel.telHref ? (
            <a className="sgl-btn sgl-btn--dial" href={channel.telHref}>
              <PhoneCall size={15} aria-hidden="true" />
              <span>Dial {channel.number}</span>
            </a>
          ) : (
            <span className="sgl-number-blocked" aria-label="Not a dialable emergency contact">
              {channel.number}
            </span>
          )}
          {channel.alternateNumber && !isOutdated && (
            <span className="sgl-alt-number">Alternate listed: {channel.alternateNumber}</span>
          )}
        </div>
      )}

      {channel.numberNote && <p className="sgl-channel__note">{channel.numberNote}</p>}
      {channel.availabilityNote && (
        <p className="sgl-channel__subnote">
          <strong>Availability:</strong> {channel.availabilityNote}
        </p>
      )}
      {channel.conflictOrGapNote && (
        <p className={`sgl-channel__gap ${isOutdated ? 'sgl-channel__gap--alert' : ''}`}>
          <strong>Uncertainty / scope note:</strong> {channel.conflictOrGapNote}
        </p>
      )}

      <div className="sgl-channel__links">
        {channel.safeSourceUrl ? (
          <a
            href={channel.safeSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="sgl-source-link"
          >
            <span>{channel.safeSourceUrl}</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        ) : (
          <span className="sgl-unavailable-text">
            <FileWarning size={14} aria-hidden="true" /> {copy.states.unavailableLabel}
          </span>
        )}
        {channel.safeSecondaryUrl && (
          <a
            href={channel.safeSecondaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="sgl-source-link"
          >
            <span>Cross-check: {channel.safeSecondaryUrl}</span>
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
      </div>

      {isUnavailable && (
        <p className="sgl-channel__subnote" role="note">
          Use ERSS 112 for unified emergency dispatch while local directory feeds remain unavailable.
        </p>
      )}
    </article>
  );
}

export function LookupPanel({
  copy,
  input,
  resolved,
  isLoading,
  onUpdateField,
  onResetFilters,
}) {
  if (isLoading) {
    return (
      <section className="sgl-panel" aria-busy="true" aria-live="polite">
        <div className="sgl-card sgl-state-box" role="status">
          <h2>{copy.lookup.loadingTitle}</h2>
          <p>{copy.lookup.loadingBody}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="sgl-panel" aria-labelledby="sgl-lookup-heading">
      <h2 id="sgl-lookup-heading">{copy.lookup.heading}</h2>

      <form
        className="sgl-card sgl-form-grid"
        onSubmit={(e) => e.preventDefault()}
        aria-label="Utility jurisdiction lookup"
      >
        <div className="sgl-field">
          <label htmlFor="sgl-gas-type">{copy.lookup.gasTypeLabel}</label>
          <select
            id="sgl-gas-type"
            value={input.gasType}
            onChange={(e) => onUpdateField('gasType', e.target.value)}
          >
            {GAS_TYPES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sgl-field">
          <label htmlFor="sgl-situation">{copy.lookup.situationLabel}</label>
          <select
            id="sgl-situation"
            value={input.situation}
            onChange={(e) => onUpdateField('situation', e.target.value)}
          >
            {SITUATION_TYPES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sgl-field">
          <label htmlFor="sgl-jurisdiction">{copy.lookup.jurisdictionLabel}</label>
          <select
            id="sgl-jurisdiction"
            value={input.jurisdictionId}
            onChange={(e) => onUpdateField('jurisdictionId', e.target.value)}
          >
            {JURISDICTION_OPTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sgl-field">
          <label htmlFor="sgl-search">{copy.lookup.searchLabel}</label>
          <input
            id="sgl-search"
            type="search"
            value={input.searchQuery}
            placeholder={copy.lookup.searchPlaceholder}
            onChange={(e) => onUpdateField('searchQuery', e.target.value)}
          />
        </div>

        <div className="sgl-field sgl-field--full sgl-inline-controls">
          <label className="sgl-checkbox-label">
            <input
              type="checkbox"
              checked={input.includeOutdated}
              onChange={(e) => onUpdateField('includeOutdated', e.target.checked)}
            />
            <span>{copy.lookup.includeOutdatedLabel}</span>
          </label>
          <button type="button" className="sgl-btn sgl-btn--ghost" onClick={onResetFilters}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>{copy.lookup.resetFilters}</span>
          </button>
        </div>
      </form>

      <div className="sgl-alerts" aria-live="polite">
        {resolved.isBillingMode && (
          <div className="sgl-card sgl-alert sgl-alert--billing" role="alert">
            <div className="sgl-banner__header">
              <Info size={18} aria-hidden="true" />
              <strong>{copy.lookup.billingRedirectTitle}</strong>
            </div>
            <p>{copy.lookup.billingRedirectBody}</p>
          </div>
        )}

        {resolved.isAmbiguousProvider && (
          <div className="sgl-card sgl-alert sgl-alert--warning" role="alert">
            <div className="sgl-banner__header">
              <AlertTriangle size={18} aria-hidden="true" />
              <strong>{copy.lookup.ambiguityTitle}</strong>
            </div>
            <p>{copy.lookup.ambiguityBody}</p>
            <ul className="sgl-reason-list">
              {resolved.ambiguityReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        {resolved.healthSummary.hasFreshnessAlert && (
          <div className="sgl-card sgl-alert sgl-alert--stale" role="status">
            <strong>{copy.states.staleBannerTitle}:</strong> Catalog currently tracks{' '}
            {resolved.healthSummary.stale} stale, {resolved.healthSummary.outdated} outdated/warning,
            and {resolved.healthSummary.unavailable} unavailable source entries. Check the Sources
            tab before relying on regional contacts.
          </div>
        )}
      </div>

      <h3>{copy.lookup.primaryChannelsHeading}</h3>
      {resolved.primaryChannels.length === 0 ? (
        <div className="sgl-card sgl-state-box" role="status">
          <p>
            <strong>{copy.lookup.emptyTitle}</strong>
          </p>
          <p>{copy.lookup.emptyBody}</p>
          <button type="button" className="sgl-btn sgl-btn--primary" onClick={onResetFilters}>
            {copy.lookup.resetFilters}
          </button>
        </div>
      ) : (
        <div className="sgl-grid">
          {resolved.primaryChannels.map((ch) => (
            <ChannelCard key={ch.id} channel={ch} copy={copy} />
          ))}
        </div>
      )}

      {resolved.warningChannels.length > 0 && (
        <div className="sgl-warnings-section">
          <h3>{copy.lookup.warningsHeading}</h3>
          <div className="sgl-grid">
            {resolved.warningChannels.map((ch) => (
              <ChannelCard key={ch.id} channel={ch} copy={copy} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function FollowUpPanel({
  copy,
  checkedIds,
  onToggleStep,
  onResetChecklist,
  resolved,
}) {
  const [localRef, setLocalRef] = useState('');
  const maskedRef = maskReferenceId(localRef);
  const completedCount = checkedIds.length;

  return (
    <section className="sgl-panel" aria-labelledby="sgl-followup-heading">
      <h2 id="sgl-followup-heading">{copy.followup.heading}</h2>
      <p className="sgl-lead">{copy.followup.lead}</p>

      <div className="sgl-card sgl-followup-meta">
        <div className="sgl-progress-row">
          <span>
            <strong>{copy.followup.progressLabel}:</strong> {completedCount} / {POST_INCIDENT_STEPS.length}
          </span>
          <button type="button" className="sgl-btn sgl-btn--ghost" onClick={onResetChecklist}>
            {copy.followup.resetChecklist}
          </button>
        </div>

        <div className="sgl-field">
          <label htmlFor="sgl-followup-ref">{copy.followup.refLabel}</label>
          <input
            id="sgl-followup-ref"
            type="text"
            autoComplete="off"
            value={localRef}
            placeholder={copy.followup.refPlaceholder}
            onChange={(e) => setLocalRef(e.target.value.slice(0, 40))}
          />
          {maskedRef && (
            <p className="sgl-channel__subnote" aria-live="polite">
              {copy.followup.maskedLabel} <code>{maskedRef}</code> (not written to browser storage)
            </p>
          )}
        </div>
      </div>

      <ul className="sgl-checklist">
        {POST_INCIDENT_STEPS.map((step) => {
          const checked = checkedIds.includes(step.id);
          const source = resolved.allSources.find((s) => s.id === step.sourceId);
          return (
            <li key={step.id} className={`sgl-card sgl-check-item ${checked ? 'is-done' : ''}`}>
              <label className="sgl-checkbox-label sgl-checkbox-label--block">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleStep(step.id)}
                />
                <span>
                  <strong>{step.title}</strong>
                  <span className="sgl-check-detail">{step.detail}</span>
                  {source && source.safeSourceUrl && (
                    <span className="sgl-check-source">
                      Source: {source.title} · {source.lastVerifiedDate || 'Unverified'}
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SeparationPanel({ copy }) {
  return (
    <section className="sgl-panel" aria-labelledby="sgl-sep-heading">
      <h2 id="sgl-sep-heading">{copy.separation.heading}</h2>
      <p className="sgl-lead">{copy.separation.lead}</p>

      <div className="sgl-table-wrap">
        <table className="sgl-table">
          <thead>
            <tr>
              <th scope="col">Criteria</th>
              <th scope="col">Suspected Gas Leak (Emergency)</th>
              <th scope="col">Routine Billing / Service Complaint</th>
            </tr>
          </thead>
          <tbody>
            {SEPARATION_MATRIX.map((row) => (
              <tr key={row.topic}>
                <th scope="row">{row.topic}</th>
                <td>{row.emergency}</td>
                <td>{row.billing}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function OfflineCardPanel({ copy, resolved }) {
  const cardText = buildPrintableCardText(resolved);

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadTxt = () => {
    downloadTextFile('gas-leak-emergency-card.txt', cardText, 'text/plain;charset=utf-8');
  };

  const handleDownloadCsv = () => {
    const csv = buildPublicCatalogCsv(resolved.allSources);
    downloadTextFile('gas-leak-official-sources.csv', csv, 'text/csv;charset=utf-8');
  };

  return (
    <section className="sgl-panel" aria-labelledby="sgl-offline-heading">
      <h2 id="sgl-offline-heading">{copy.offline.heading}</h2>
      <p className="sgl-lead">{copy.offline.lead}</p>

      <div className="sgl-action-row sgl-no-print">
        <button type="button" className="sgl-btn sgl-btn--primary" onClick={handlePrint}>
          <Printer size={16} aria-hidden="true" />
          <span>{copy.offline.printButton}</span>
        </button>
        <button type="button" className="sgl-btn sgl-btn--ghost" onClick={handleDownloadTxt}>
          <Download size={16} aria-hidden="true" />
          <span>{copy.offline.downloadButton}</span>
        </button>
        <button type="button" className="sgl-btn sgl-btn--ghost" onClick={handleDownloadCsv}>
          <Download size={16} aria-hidden="true" />
          <span>{copy.offline.downloadCsvButton}</span>
        </button>
      </div>

      <article className="sgl-card sgl-printable-card" aria-label="Printable emergency summary card">
        <header className="sgl-print-header">
          <h3>Suspected Gas Leak Emergency Card — India</h3>
          <p>
            Catalog {resolved.catalogVersion} · Date: {resolved.referenceDate} · Personal data: NONE
          </p>
        </header>
        <pre className="sgl-print-pre">{cardText}</pre>
      </article>
    </section>
  );
}

export function SourcesAndHealthPanel({ copy, resolved }) {
  const [sourceId, setSourceId] = useState(resolved.allSources[0]?.id || 'src-erss-112');
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [observedDate, setObservedDate] = useState(resolved.referenceDate);
  const [officialUrl, setOfficialUrl] = useState('');
  const [description, setDescription] = useState('');
  const [draftResult, setDraftResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const handleGenerate = (e) => {
    e.preventDefault();
    setCopyStatus('');
    setDraftResult(
      buildCorrectionDraft({
        sourceId,
        category,
        observedDate,
        officialUrl,
        description,
      })
    );
  };

  const handleCopy = async () => {
    if (!draftResult?.ok || !draftResult.draft) return;
    const text = JSON.stringify(draftResult.draft, null, 2);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus(copy.sources.copied);
      } else {
        setCopyStatus(copy.sources.copyFailed);
      }
    } catch {
      setCopyStatus(copy.sources.copyFailed);
    }
  };

  return (
    <section className="sgl-panel" aria-labelledby="sgl-sources-heading">
      <h2 id="sgl-sources-heading">{copy.sources.heading}</h2>
      <p className="sgl-lead">{copy.sources.lead}</p>

      <div className="sgl-card sgl-health-strip" role="region" aria-label="Catalog data health summary">
        <span>
          <strong>Total:</strong> {resolved.healthSummary.total}
        </span>
        <span>
          <strong>Fresh:</strong> {resolved.healthSummary.fresh}
        </span>
        <span>
          <strong>Aging:</strong> {resolved.healthSummary.aging}
        </span>
        <span>
          <strong>Stale:</strong> {resolved.healthSummary.stale}
        </span>
        <span>
          <strong>Outdated/Warning:</strong> {resolved.healthSummary.outdated}
        </span>
        <span>
          <strong>Unavailable:</strong> {resolved.healthSummary.unavailable}
        </span>
      </div>

      <div className="sgl-grid">
        {resolved.allSources.map((src) => (
          <div key={src.id} className="sgl-source-stack">
            <ChannelCard channel={src} copy={copy} />
            {src.safeSourceUrl && src.verificationStatus !== 'outdated' && (
              <SourceCard
                source={{
                  name: src.title,
                  url: src.safeSourceUrl,
                  verified: src.verificationStatus === 'verified',
                  lastVerified: src.lastVerifiedDate,
                }}
              />
            )}
          </div>
        ))}
      </div>

      <div className="sgl-card sgl-ownership-box">
        <h3>{copy.sources.ownershipHeading}</h3>
        <ul>
          <li>
            <strong>Source ownership:</strong> Maintained by Civic Help Setu contributors using
            official government, statutory regulator (PNGRB, PESO, NDMA), and authorized CGD utility
            portals.
          </li>
          <li>
            <strong>Freshness thresholds:</strong> CGD utility numbers age after 45 days (stale
            after 90 days, outdated after 180 days). Emergency/regulator portals age after 60 days
            (stale after 120 days). Local notices age after 30 days.
          </li>
          <li>
            <strong>Update process:</strong> Re-check each official HTTPS portal directly, update
            <code>lastVerifiedDate</code> and <code>CATALOG_VERSION</code>, keep conflicting or
            misattributed numbers non-dialable, and re-run automated tests and security lint.
          </li>
          <li>
            <strong>Limitations:</strong> No live dispatch, no live outage feed, no district-level
            fire station index, and no technical repair, inspection, or leak-testing advice.
          </li>
        </ul>
      </div>

      <div className="sgl-card sgl-correction-box">
        <h3>{copy.sources.correctionHeading}</h3>
        <p className="sgl-lead">{copy.sources.correctionLead}</p>

        <form className="sgl-form-grid" onSubmit={handleGenerate} noValidate>
          <div className="sgl-field">
            <label htmlFor="sgl-corr-source">Source entry</label>
            <select
              id="sgl-corr-source"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            >
              {resolved.allSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div className="sgl-field">
            <label htmlFor="sgl-corr-cat">Issue type</label>
            <select
              id="sgl-corr-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CORRECTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sgl-field">
            <label htmlFor="sgl-corr-date">Observed date (YYYY-MM-DD)</label>
            <input
              id="sgl-corr-date"
              type="text"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
          </div>

          <div className="sgl-field">
            <label htmlFor="sgl-corr-url">Official HTTPS URL (optional, allowlisted only)</label>
            <input
              id="sgl-corr-url"
              type="url"
              placeholder="https://www.pngrb.gov.in/"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
            />
          </div>

          <div className="sgl-field sgl-field--full">
            <label htmlFor="sgl-corr-desc">Factual update (no names, phones, addresses, or consumer IDs)</label>
            <textarea
              id="sgl-corr-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="sgl-field sgl-field--full">
            <button type="submit" className="sgl-btn sgl-btn--primary">
              {copy.sources.generateDraft}
            </button>
          </div>
        </form>

        {draftResult && !draftResult.ok && (
          <div className="sgl-alert sgl-alert--warning" role="alert">
            <ul>
              {Object.values(draftResult.errors).map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {draftResult && draftResult.ok && (
          <div className="sgl-draft-output" role="status">
            <div className="sgl-progress-row">
              <strong>
                <CheckCircle2 size={16} aria-hidden="true" /> Redacted draft ready (
                {draftResult.draft.redactedCount} item(s) scrubbed)
              </strong>
              <button type="button" className="sgl-btn sgl-btn--ghost" onClick={handleCopy}>
                <ClipboardCopy size={14} aria-hidden="true" />
                <span>{copy.sources.copyDraft}</span>
              </button>
            </div>
            {copyStatus && <p className="sgl-channel__subnote">{copyStatus}</p>}
            <pre className="sgl-print-pre">{JSON.stringify(draftResult.draft, null, 2)}</pre>
          </div>
        )}
      </div>
    </section>
  );
}
