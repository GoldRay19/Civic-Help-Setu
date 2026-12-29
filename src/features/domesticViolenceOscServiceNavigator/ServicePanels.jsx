/**
 * @file ServicePanels.jsx
 * @description Accessible sub-panels for Issue #7291:
 * StatusBadge, SourceTraceCard, PathwayStepsPanel, DocumentChecklistPanel,
 * AvailabilityAndLegalAidPanel, SourcesDirectoryPanel, and SafetyAndGlossaryPanel.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DISCREET_SAFETY_TIPS,
  DOCUMENT_CHECKLIST,
  GLOSSARY_TERMS,
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  auditSources,
  buildSafeExportPayload,
  calculateChecklistProgress,
  filterSources,
} from './engine.js';
import { safeHelplineHref, safeOfficialHref } from './privacy.js';
import { DATA_STATUSES } from './schema.js';

const STATUS_LABELS = Object.freeze({
  verified: 'VERIFIED',
  stale: 'STALE',
  conflicting: 'CONFLICTING',
  expired: 'EXPIRED',
  unavailable: 'UNAVAILABLE',
  missing: 'MISSING',
});

export function StatusBadge({ status = 'missing' }) {
  const normalized = STATUS_LABELS[status] ? status : 'missing';
  return (
    <span className={`dvosc-badge dvosc-badge--${normalized}`}>
      [{STATUS_LABELS[normalized]}]
    </span>
  );
}

export function SourceTraceCard({ source }) {
  if (!source) return null;
  const effectiveStatus = source.audit?.effectiveStatus || source.dataStatus || 'missing';
  const href = safeOfficialHref(source.url || source.safeUrl);

  return (
    <article className="dvosc-source-card">
      <div className="dvosc-source-card__top">
        <h4 className="dvosc-source-card__title">{source.title}</h4>
        <StatusBadge status={effectiveStatus} />
      </div>
      <p className="dvosc-meta">
        <strong>Authority:</strong> {source.authority} &middot;{' '}
        <strong>Jurisdiction:</strong> {source.jurisdiction} &middot;{' '}
        <strong>Rule Version:</strong> {source.ruleVersion || 'N/A'}
      </p>
      <p className="dvosc-meta">
        <strong>Last Verified:</strong> {source.lastVerifiedDate || 'Not recorded'}
        {typeof source.audit?.ageDays === 'number' && ` (${source.audit.ageDays} days old)`}
      </p>
      {source.coverageNote && <p className="dvosc-body">{source.coverageNote}</p>}
      {source.limitationNote && (
        <p className="dvosc-note">
          <strong>Limit / Caveat:</strong> {source.limitationNote}
        </p>
      )}
      {source.dataKind === 'illustrative_edge_case' && (
        <p className="dvosc-edge-tag">Transparent edge-case disclosure record</p>
      )}
      {href ? (
        <a
          className="dvosc-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Official Portal ({href})
        </a>
      ) : (
        <p className="dvosc-muted">
          Official URL not published / unverified in this release — do not rely on guessed links.
        </p>
      )}
    </article>
  );
}

export function PathwayStepsPanel({ routed, language }) {
  if (!routed?.ok) {
    return (
      <EmptyState
        title={language === 'hi' ? 'कोई मार्गदर्शन चयनित नहीं' : 'No pathway ready yet'}
        message={
          language === 'hi'
            ? 'कृपया सहायता खोजक टैब में कम से कम एक सहायता मार्ग चुनें।'
            : 'Complete the Support Finder selections to view tailored official steps.'
        }
      />
    );
  }

  return (
    <section aria-labelledby="dvosc-steps-heading" className="dvosc-panel">
      <h2 id="dvosc-steps-heading">
        {language === 'hi'
          ? 'चरण-दर-चरण अनुवर्ती मार्ग एवं पात्रता नियम'
          : 'Clear Follow-Up Steps & Traceable Eligibility Rules'}
      </h2>

      {routed.followUpSteps.length === 0 ? (
        <EmptyState
          title="No steps matched"
          message="Select at least one support pathway in Support Finder."
        />
      ) : (
        <ol className="dvosc-step-list">
          {routed.followUpSteps.map((step) => (
            <li key={step.id} className="dvosc-step-card">
              <div className="dvosc-step-card__head">
                <span className="dvosc-step-num" aria-hidden="true">{step.order}</span>
                <h3>{language === 'hi' ? step.titleHi : step.titleEn}</h3>
                <StatusBadge status={step.source?.audit?.effectiveStatus || 'missing'} />
              </div>
              <p className="dvosc-body">{language === 'hi' ? step.actionHi : step.actionEn}</p>
              <p className="dvosc-meta">
                <strong>Authority:</strong> {step.authority}
              </p>
              <p className="dvosc-meta">
                <strong>Fee Rule:</strong> {step.feeNote}
              </p>
              <p className="dvosc-meta">
                <strong>Live Status Disclosure:</strong> {step.liveStatusNote}
              </p>
              <p className="dvosc-meta">
                <strong>Source:</strong> {step.source?.title} &middot;{' '}
                <strong>Verified:</strong> {step.source?.lastVerifiedDate || 'Not recorded'}
                {safeOfficialHref(step.source?.url) && (
                  <>
                    {' '}&middot;{' '}
                    <a
                      className="dvosc-link"
                      href={safeOfficialHref(step.source.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official Link
                    </a>
                  </>
                )}
              </p>
            </li>
          ))}
        </ol>
      )}

      <div className="dvosc-subblock">
        <h3>
          {language === 'hi'
            ? 'आधिकारिक स्रोत आधारित पात्रता, शुल्क एवं समय-सीमा नियम'
            : 'Source-Traced Eligibility, Fee & Deadline Rules'}
        </h3>
        <div className="dvosc-card-grid">
          {routed.eligibilityRules.map((rule) => (
            <article key={rule.id} className="dvosc-card">
              <div className="dvosc-source-card__top">
                <h4>{language === 'hi' ? rule.titleHi : rule.titleEn}</h4>
                <StatusBadge status={rule.source?.audit?.effectiveStatus || 'missing'} />
              </div>
              <p className="dvosc-body">{language === 'hi' ? rule.ruleHi : rule.ruleEn}</p>
              <p className="dvosc-meta"><strong>Fee:</strong> {rule.feeDetail}</p>
              <p className="dvosc-meta"><strong>Deadline / Duration:</strong> {rule.deadlineDetail}</p>
              <p className="dvosc-meta">
                <strong>Jurisdiction:</strong> {rule.jurisdiction} &middot;{' '}
                <strong>Source Verified:</strong> {rule.lastVerifiedDate || 'Not recorded'}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function DocumentChecklistPanel({
  intake,
  checkedChecklist,
  onToggleItem,
  onClearChecklist,
  language,
}) {
  const [exportMessage, setExportMessage] = useState('');
  const progress = useMemo(() => calculateChecklistProgress(checkedChecklist), [checkedChecklist]);

  const exportPreview = useMemo(
    () =>
      JSON.stringify(
        buildSafeExportPayload({
          intake,
          checkedChecklist,
          referenceDate: GUIDE_META.referenceDate,
        }),
        null,
        2,
      ),
    [intake, checkedChecklist],
  );

  const handleDownload = () => {
    try {
      const blob = new Blob([exportPreview], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'dv-osc-non-identifying-checklist.json';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setExportMessage('Downloaded non-identifying checklist summary JSON.');
    } catch {
      setExportMessage('Download unavailable in this browser — you can copy the safe JSON summary below.');
    }
  };

  return (
    <section aria-labelledby="dvosc-checklist-heading" className="dvosc-panel">
      <h2 id="dvosc-checklist-heading">
        {language === 'hi'
          ? 'गैर-पहचान दस्तावेज़ एवं साक्ष्य चेकलिस्ट'
          : 'Non-Identifying Document & Evidence Checklist'}
      </h2>
      <p className="dvosc-note">
        <strong>No-Upload Guarantee:</strong> This checklist tracks readiness checkboxes only.
        There are no file upload fields and no text boxes for incident narratives or ID numbers.
        Crisis support via 112 / 181 never requires documents first.
      </p>

      <div className="dvosc-progress-bar" role="progressbar" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist readiness progress">
        <div className="dvosc-progress-bar__fill" style={{ width: `${progress.percent}%` }} />
      </div>
      <p className="dvosc-meta">
        {progress.completed} of {progress.total} items reviewed ({progress.percent}%)
      </p>

      <ul className="dvosc-checklist">
        {DOCUMENT_CHECKLIST.map((item) => {
          const checked = Boolean(checkedChecklist[item.id]);
          return (
            <li key={item.id} className="dvosc-checklist__item">
              <label className="dvosc-checkbox-label">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleItem(item.id)}
                />
                <span>
                  <strong>{language === 'hi' ? item.labelHi : item.labelEn}</strong>
                  <span className="dvosc-checklist__note">
                    {language === 'hi' ? item.noteHi : item.noteEn}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="dvosc-actions">
        <button type="button" className="dvosc-btn dvosc-btn--primary" onClick={handleDownload}>
          Download Safe JSON Summary
        </button>
        <button type="button" className="dvosc-btn" onClick={() => window.print()}>
          Print Checklist
        </button>
        <button type="button" className="dvosc-btn dvosc-btn--danger" onClick={onClearChecklist}>
          Clear Checkboxes
        </button>
      </div>
      {exportMessage && (
        <p className="dvosc-status-msg" role="status" aria-live="polite">{exportMessage}</p>
      )}

      <details className="dvosc-details">
        <summary>Preview redacted export JSON (zero PII / zero narratives)</summary>
        <pre className="dvosc-code">{exportPreview}</pre>
      </details>
    </section>
  );
}

export function AvailabilityAndLegalAidPanel({ routed, language }) {
  return (
    <section aria-labelledby="dvosc-availability-heading" className="dvosc-panel">
      <h2 id="dvosc-availability-heading">
        {language === 'hi'
          ? 'स्थानीय उपलब्धता सीमाएं एवं निःशुल्क कानूनी सहायता'
          : 'Local Availability Limits & Free Legal Aid'}
      </h2>
      <p className="dvosc-note">
        <strong>No Live Status Claimed:</strong> Civic Help Setu does not integrate with live
        district Sakhi OSC occupancy, shelter beds, or Protection Officer duty rosters. Always
        confirm directly by calling <strong>181</strong> or <strong>112</strong>.
      </p>

      {routed?.ok && routed.profile && (
        <article className="dvosc-card dvosc-highlight">
          <div className="dvosc-source-card__top">
            <h3>{language === 'hi' ? routed.profile.nameHi : routed.profile.nameEn}</h3>
            <StatusBadge status={routed.profile.dataStatus} />
          </div>
          <p className="dvosc-body"><strong>Nodal Department:</strong> {routed.profile.nodalDepartment}</p>
          <p className="dvosc-body"><strong>Protection Officers:</strong> {routed.profile.protectionOfficerBasis}</p>
          <p className="dvosc-body"><strong>Shelter Pathway:</strong> {routed.profile.shelterNote}</p>
          <p className="dvosc-body"><strong>Fees:</strong> {routed.profile.feeStatus}</p>
          <p className="dvosc-note"><strong>Local Limit:</strong> {routed.profile.availabilityLimit}</p>
        </article>
      )}

      <div className="dvosc-card-grid">
        {(routed?.availabilityLimits || []).map((limit) => (
          <article key={limit.id} className="dvosc-card">
            <div className="dvosc-source-card__top">
              <h3>{language === 'hi' ? limit.titleHi : limit.titleEn}</h3>
              <StatusBadge status={limit.source?.audit?.effectiveStatus || limit.dataStatus} />
            </div>
            <p className="dvosc-body">{language === 'hi' ? limit.detailHi : limit.detailEn}</p>
            <p className="dvosc-meta">
              <strong>Source:</strong> {limit.source?.title || 'Unverified'} &middot;{' '}
              <strong>Verified:</strong> {limit.source?.lastVerifiedDate || 'Not recorded'}
            </p>
          </article>
        ))}
      </div>

      <div className="dvosc-subblock">
        <h3>{language === 'hi' ? 'आपातकालीन एवं कानूनी सहायता हेल्पलाइन' : 'Official Emergency & Legal Aid Helplines'}</h3>
        <div className="dvosc-helpline-grid">
          {(routed?.helplines || []).map((h) => {
            const telHref = safeHelplineHref(h.number);
            return (
              <div key={h.id} className="dvosc-helpline-card">
                <span className="dvosc-helpline-num">{h.number}</span>
                <strong>{language === 'hi' ? h.nameHi : h.nameEn}</strong>
                <span className="dvosc-meta">{h.availability}</span>
                <p className="dvosc-body">{language === 'hi' ? h.purposeHi : h.purposeEn}</p>
                {telHref && (
                  <a className="dvosc-btn dvosc-btn--small" href={telHref}>
                    Call {h.number}
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function SourcesDirectoryPanel({ language }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');

  const audited = useMemo(
    () => auditSources(OFFICIAL_SOURCES, GUIDE_META.referenceDate),
    [],
  );

  const jurisdictions = useMemo(() => {
    const unique = new Set(audited.evaluated.map((s) => s.jurisdiction).filter(Boolean));
    return ['all', ...Array.from(unique).sort()];
  }, [audited]);

  const filtered = useMemo(
    () =>
      filterSources(audited.evaluated, {
        query,
        status: statusFilter,
        jurisdiction: jurisdictionFilter,
      }),
    [audited, query, statusFilter, jurisdictionFilter],
  );

  return (
    <section aria-labelledby="dvosc-sources-heading" className="dvosc-panel">
      <h2 id="dvosc-sources-heading">
        {language === 'hi'
          ? 'सत्यापित आधिकारिक स्रोत निर्देशिका'
          : 'Traceable Official Sources Directory'}
      </h2>
      <p className="dvosc-meta">
        Reference audit date: {audited.referenceDate} &middot; Total: {audited.counts.total} &middot;{' '}
        Verified: {audited.counts.verified} &middot; Stale: {audited.counts.stale} &middot;{' '}
        Conflicting: {audited.counts.conflicting} &middot; Expired: {audited.counts.expired} &middot;{' '}
        Unavailable: {audited.counts.unavailable} &middot; Missing: {audited.counts.missing}
      </p>

      <div className="dvosc-filter-row">
        <label className="dvosc-field">
          <span>Search sources</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., NALSA, Maharashtra, PWDVA"
          />
        </label>
        <label className="dvosc-field">
          <span>Status</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            {DATA_STATUSES.map((st) => (
              <option key={st} value={st}>{STATUS_LABELS[st]}</option>
            ))}
          </select>
        </label>
        <label className="dvosc-field">
          <span>Jurisdiction</span>
          <select
            value={jurisdictionFilter}
            onChange={(e) => setJurisdictionFilter(e.target.value)}
          >
            {jurisdictions.map((jur) => (
              <option key={jur} value={jur}>{jur === 'all' ? 'All jurisdictions' : jur}</option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching official sources"
          message="Try clearing your search or status filter."
          actionLabel="Reset Filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
            setJurisdictionFilter('all');
          }}
        />
      ) : (
        <div className="dvosc-card-grid">
          {filtered.map((source) => (
            <SourceTraceCard key={source.id} source={source} />
          ))}
        </div>
      )}
    </section>
  );
}

export function SafetyAndGlossaryPanel({ language }) {
  return (
    <section aria-labelledby="dvosc-safety-heading" className="dvosc-panel">
      <h2 id="dvosc-safety-heading">
        {language === 'hi'
          ? 'डिजिटल सुरक्षा सुझाव एवं सरल शब्दावली'
          : 'Discreet Safety Tips & Plain-Language Glossary'}
      </h2>

      <div className="dvosc-subblock">
        <h3>{language === 'hi' ? 'साझा उपकरण सुरक्षा' : 'Shared-Device & Discreet Navigation Tips'}</h3>
        <ul className="dvosc-list">
          {DISCREET_SAFETY_TIPS.map((tip) => (
            <li key={tip.id}>{language === 'hi' ? tip.textHi : tip.textEn}</li>
          ))}
        </ul>
      </div>

      <div className="dvosc-subblock">
        <h3>{language === 'hi' ? 'सरल शब्दावली' : 'Plain-Language Glossary'}</h3>
        <dl className="dvosc-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.termEn} className="dvosc-glossary__item">
              <dt>{language === 'hi' ? item.termHi : item.termEn}</dt>
              <dd>{language === 'hi' ? item.meaningHi : item.meaningEn}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
