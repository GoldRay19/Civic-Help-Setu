/**
 * @file DirectoryPanels.jsx
 * @description Reusable, accessible, low-bandwidth section panels for Issue #8091.
 * Reuses EmptyState from src/components/common/AsyncStatePanel.jsx.
 */

import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Download,
  ExternalLink,
  HeartPulse,
  PhoneCall,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { STATE_JURISDICTIONS } from './catalog.js';
import { auditSafetyOfContent, buildOfflineContactCardText } from './engine.js';

function FreshnessBadge({ freshness, isUnavailable = false }) {
  if (isUnavailable) {
    return <span className="ufe-scope-tag ufe-scope-tag--unavailable">Unavailable source</span>;
  }
  const status = freshness?.status || 'unverified';
  const labelMap = {
    fresh: 'Fresh / verified',
    aging: 'Aging — re-check',
    stale: 'Stale — needs re-verification',
    expired: 'Expired',
    unverified: 'Unverified date',
  };
  const mod =
    status === 'stale' || status === 'expired' || status === 'unverified'
      ? ` ufe-scope-tag--${status === 'expired' ? 'expired' : 'stale'}`
      : '';
  return <span className={`ufe-scope-tag${mod}`}>{labelMap[status] || status}</span>;
}

function OfficialSourceLink({ url, label = 'Open official source' }) {
  if (!url) {
    return <span className="ufe-meta">Official HTTPS link unavailable in this catalog.</span>;
  }
  return (
    <a className="ufe-link" href={url} target="_blank" rel="noopener noreferrer">
      {label} <ExternalLink size={13} aria-hidden="true" style={{ verticalAlign: 'middle' }} />
    </a>
  );
}

export function EmergencyAndAdvisoriesPanel({
  language,
  copy,
  resolved,
  advisoryState,
  trappedItems,
}) {
  const [checkTitle, setCheckTitle] = useState('');
  const [checkText, setCheckText] = useState('');
  const [checkUrl, setCheckUrl] = useState('');
  const [checkVerified, setCheckVerified] = useState(false);
  const [auditResult, setAuditResult] = useState(null);

  const handleSafetyCheck = (event) => {
    event.preventDefault();
    setAuditResult(
      auditSafetyOfContent({
        title: checkTitle,
        text: checkText,
        sourceUrl: checkUrl,
        isOfficialVerified: checkVerified,
      })
    );
  };

  return (
    <div className="ufe-panel" lang={language}>
      <section className="ufe-card ufe-card--emergency" aria-labelledby="ufe-evac-summary-heading">
        <span className="ufe-scope-tag ufe-scope-tag--emergency">{copy.emergencyBadge}</span>
        <h2 id="ufe-evac-summary-heading">{copy.summaryHeading}</h2>
        <p>{copy.separationNote}</p>
        <ol className="ufe-steps">
          {copy.summaryBullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
        <div className="ufe-meta">
          Source: NDMA / MHA Public Fire Safety Guidance —{' '}
          <OfficialSourceLink url="https://ndma.gov.in/" label="https://ndma.gov.in/" /> · Last
          verified: {resolved.catalogMeta.lastVerifiedDate}
        </div>
      </section>

      <div className="ufe-grid">
        <section className="ufe-card ufe-card--emergency" aria-labelledby="ufe-donot-heading">
          <h3 id="ufe-donot-heading">
            <ShieldAlert size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} />{' '}
            {copy.doNotTitle}
          </h3>
          <ul className="ufe-bullets">
            {copy.doNotBullets.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="ufe-card" aria-labelledby="ufe-trapped-heading">
          <h3 id="ufe-trapped-heading">{copy.trappedTitle}</h3>
          <ul className="ufe-bullets">
            {trappedItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="ufe-meta">
            Source: NDMA / MHA Public Fire Safety Guidance · Last verified:{' '}
            {resolved.catalogMeta.lastVerifiedDate}
          </p>
        </section>
      </div>

      <section className="ufe-card" aria-labelledby="ufe-advisories-heading">
        <span className="ufe-scope-tag ufe-scope-tag--emergency">Official Incident Advisories</span>
        <h2 id="ufe-advisories-heading">Verified public advisories</h2>
        <p>
          Showing advisories for{' '}
          <strong>
            {resolved.selectedDistrict
              ? `${resolved.selectedDistrict.name}, ${resolved.selectedState?.name || ''}`
              : resolved.selectedState
                ? resolved.selectedState.name
                : 'National (All India)'}
          </strong>
          . Unverified incident rumors and operational responder details are strictly blocked.
        </p>

        {advisoryState.hasStaleAlerts && (
          <div className="ufe-banner ufe-banner--warning" role="status" style={{ marginTop: '0.8rem' }}>
            <strong>
              <AlertTriangle size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} />{' '}
              Advisory freshness warning: {advisoryState.staleAdvisories.length} stale,{' '}
              {advisoryState.expiredAdvisories.length} expired
            </strong>
            <p>
              Verify directly on the issuing authority portal or call 112 / 101 / 1077 before
              relying on older notices.
            </p>
          </div>
        )}

        {advisoryState.duplicateCount > 0 && (
          <div className="ufe-banner ufe-banner--info" role="status" style={{ marginTop: '0.8rem' }}>
            <strong>
              Duplicate notice protection: {advisoryState.duplicateCount} duplicate notice
              {advisoryState.duplicateCount === 1 ? '' : 's'} collapsed
            </strong>
            <p>
              Matched by canonical notice ID or identical title, jurisdiction, source host, and
              issue date. Keeping only the newest verified record.
            </p>
          </div>
        )}

        {advisoryState.blockedCount > 0 && (
          <div className="ufe-banner ufe-banner--warning" role="status" style={{ marginTop: '0.8rem' }}>
            <strong>
              {advisoryState.blockedCount} unverified or unsafe candidate
              {advisoryState.blockedCount === 1 ? '' : 's'} blocked
            </strong>
            <p>
              Rejected because they lacked an allowlisted official source, were marked unverified,
              or contained operational responder / firefighting / personal data.
            </p>
          </div>
        )}

        <div style={{ marginTop: '0.85rem' }}>
          {advisoryState.advisories.length === 0 ? (
            <EmptyState
              compact
              title={copy.emptyAdvisoriesTitle}
              message={copy.emptyAdvisoriesMessage}
              provenanceNote="Check https://sachet.ndma.gov.in/ for live geo-targeted official CAP alerts."
            />
          ) : (
            <div className="ufe-grid">
              {advisoryState.advisories.map((adv) => (
                <article
                  key={adv.id || adv.noticeId}
                  className={`ufe-card${adv.freshness.isStale ? '' : ' ufe-card--emergency'}`}
                >
                  <FreshnessBadge freshness={adv.freshness} />
                  {adv.isIllustrativeSample && (
                    <span className="ufe-scope-tag ufe-scope-tag--preparedness" style={{ marginLeft: '0.4rem' }}>
                      Illustrative test sample (not live)
                    </span>
                  )}
                  <h3>{adv.title}</h3>
                  <p>{adv.summary}</p>
                  {adv.evacuationNote && (
                    <p>
                      <strong>Authority evacuation note:</strong> {adv.evacuationNote}
                    </p>
                  )}
                  <p className="ufe-meta">
                    Jurisdiction: {adv.jurisdiction} · Authority: {adv.issuingAuthority}
                  </p>
                  <p className="ufe-meta">
                    Issued: {adv.issuedAt} · Updated: {adv.updatedAt}
                    {adv.expiresAt ? ` · Expires: ${adv.expiresAt}` : ''} · Last verified:{' '}
                    {adv.lastVerifiedDate || 'Unverified'}
                  </p>
                  <p className="ufe-meta">{adv.freshness.reason}</p>
                  <OfficialSourceLink url={adv.sourceUrl} label={adv.sourceUrl} />
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <details className="ufe-card ufe-no-print">
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>
          Session-only advisory safety checker (never saved or published)
        </summary>
        <p className="ufe-meta">
          Test whether a candidate notice passes official-source, operational-security, and
          no-firefighting guardrails. Nothing entered here leaves your browser.
        </p>
        <form onSubmit={handleSafetyCheck} noValidate>
          <div className="ufe-form-grid">
            <label className="ufe-field">
              Notice title
              <input
                value={checkTitle}
                onChange={(e) => setCheckTitle(e.target.value)}
                maxLength={200}
                placeholder="Official notice heading"
              />
            </label>
            <label className="ufe-field">
              Official source HTTPS URL
              <input
                type="url"
                value={checkUrl}
                onChange={(e) => setCheckUrl(e.target.value)}
                placeholder="https://sachet.ndma.gov.in/"
              />
            </label>
          </div>
          <label className="ufe-field" style={{ marginTop: '0.75rem' }}>
            Notice summary text
            <textarea
              rows={3}
              maxLength={1200}
              value={checkText}
              onChange={(e) => setCheckText(e.target.value)}
              placeholder="Paste public advisory text to check for operational info, firefighting tactics, or personal data."
            />
          </label>
          <label className="ufe-checkbox-row">
            <input
              type="checkbox"
              checked={checkVerified}
              onChange={(e) => setCheckVerified(e.target.checked)}
            />
            <span>Confirmed from an official government authority bulletin</span>
          </label>
          <div className="ufe-btn-row">
            <button type="submit" className="ufe-btn ufe-btn--primary">
              Check safety rules
            </button>
            <button
              type="button"
              className="ufe-btn"
              onClick={() => {
                setCheckTitle('');
                setCheckText('');
                setCheckUrl('');
                setCheckVerified(false);
                setAuditResult(null);
              }}
            >
              Clear checker
            </button>
          </div>
        </form>
        {auditResult && (
          <div
            className={`ufe-banner ${auditResult.safeToPublish ? 'ufe-banner--ok' : 'ufe-banner--warning'}`}
            role="status"
            style={{ marginTop: '0.85rem' }}
          >
            <strong>
              {auditResult.safeToPublish
                ? 'Passes public advisory safety checks'
                : 'Blocked — does not meet public advisory safety rules'}
            </strong>
            {auditResult.issues.length > 0 && (
              <ul className="ufe-bullets">
                {auditResult.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            )}
            {auditResult.redactedPreview && (
              <p className="ufe-meta">Redacted preview: {auditResult.redactedPreview}</p>
            )}
          </div>
        )}
      </details>
    </div>
  );
}

export function AuthorityDirectoryPanel({
  language,
  copy,
  resolved,
  stateCode,
  districtId,
  onStateChange,
  onDistrictChange,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredNational = resolved.nationalContacts.filter((item) => {
    if (!normalizedQuery) return true;
    return [item.label, item.number, item.role, item.jurisdiction, item.issuingAuthority]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });

  return (
    <div className="ufe-panel" lang={language}>
      <section className="ufe-card" aria-labelledby="ufe-lookup-heading">
        <h2 id="ufe-lookup-heading">Jurisdiction-aware authority lookup</h2>
        <p>
          Choose a State/UT and District to check official fire and disaster relief portals. No
          personal location or GPS tracking is requested.
        </p>

        <div className="ufe-form-grid">
          <label className="ufe-field">
            State / Union Territory
            <select
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              <option value="ALL">All India (National helplines only)</option>
              {STATE_JURISDICTIONS.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name}
                </option>
              ))}
            </select>
          </label>

          <label className="ufe-field">
            District
            <select
              value={districtId}
              disabled={!resolved.selectedState}
              onChange={(e) => onDistrictChange(e.target.value)}
            >
              <option value="">
                {resolved.selectedState ? 'Select a district (optional)' : 'Choose State/UT first'}
              </option>
              {resolved.districts.map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {dist.name}
                </option>
              ))}
            </select>
          </label>

          <label className="ufe-field">
            Filter national contacts
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="112, 101, ambulance, DEOC..."
            />
          </label>
        </div>

        {resolved.selectionErrors.length > 0 && (
          <div className="ufe-banner ufe-banner--warning" role="alert" style={{ marginTop: '0.8rem' }}>
            <strong>Jurisdiction input notice</strong>
            <p>{resolved.selectionErrors.join(' ')}</p>
          </div>
        )}

        {resolved.missingDistrictContacts.anyMissing && (
          <div className="ufe-banner ufe-banner--warning" role="status" style={{ marginTop: '0.8rem' }}>
            <strong>{copy.missingDistrictTitle}</strong>
            <p>
              {copy.missingDistrictBody} ({resolved.missingDistrictContacts.statusNote})
            </p>
          </div>
        )}

        {resolved.hasUnavailableSources && (
          <div className="ufe-banner ufe-banner--warning" role="status" style={{ marginTop: '0.8rem' }}>
            <strong>{copy.unavailableSourceTitle}</strong>
            <p>{copy.unavailableSourceBody}</p>
            <p className="ufe-meta">
              Fallback directory:{' '}
              <OfficialSourceLink url="https://www.india.gov.in/" label="https://www.india.gov.in/" />
            </p>
          </div>
        )}
      </section>

      {resolved.selectedState && (
        <section className="ufe-grid" aria-label="Selected State or UT official portals">
          {resolved.stateFirePortal && (
            <article className="ufe-card">
              <FreshnessBadge
                freshness={resolved.stateFirePortal.freshness}
                isUnavailable={resolved.stateFirePortal.isUnavailable}
              />
              <h3>{resolved.stateFirePortal.title}</h3>
              <p>{resolved.stateFirePortal.uncertaintyNote}</p>
              <p className="ufe-meta">
                Jurisdiction: {resolved.stateFirePortal.jurisdiction} · Last verified:{' '}
                {resolved.stateFirePortal.lastVerifiedDate || 'Unavailable'}
              </p>
              <OfficialSourceLink
                url={resolved.stateFirePortal.clickableUrl}
                label={resolved.stateFirePortal.clickableUrl}
              />
            </article>
          )}
          {resolved.stateReliefPortal && (
            <article className="ufe-card">
              <FreshnessBadge
                freshness={resolved.stateReliefPortal.freshness}
                isUnavailable={resolved.stateReliefPortal.isUnavailable}
              />
              <h3>{resolved.stateReliefPortal.title}</h3>
              <p>{resolved.stateReliefPortal.uncertaintyNote}</p>
              <p className="ufe-meta">
                Jurisdiction: {resolved.stateReliefPortal.jurisdiction} · Last verified:{' '}
                {resolved.stateReliefPortal.lastVerifiedDate || 'Unavailable'}
              </p>
              <OfficialSourceLink
                url={resolved.stateReliefPortal.clickableUrl}
                label={resolved.stateReliefPortal.clickableUrl}
              />
            </article>
          )}
        </section>
      )}

      <section className="ufe-card" aria-labelledby="ufe-national-contacts-heading">
        <h2 id="ufe-national-contacts-heading">National verified emergency helplines (24×7)</h2>
        {filteredNational.length === 0 ? (
          <EmptyState
            compact
            title="No matching emergency helplines"
            message="Clear or broaden your search term to view all verified national numbers."
            actionLabel="Clear filter"
            onAction={() => setSearchQuery('')}
          />
        ) : (
          <div className="ufe-grid" style={{ marginTop: '0.75rem' }}>
            {filteredNational.map((contact) => (
              <article key={contact.id} className="ufe-card">
                <FreshnessBadge freshness={contact.freshness} />
                <h3>
                  {contact.number} — {contact.label}
                </h3>
                <p>{contact.role}</p>
                <p className="ufe-meta">{contact.uncertaintyNote}</p>
                <p className="ufe-meta">
                  Jurisdiction: {contact.jurisdiction} · Last verified: {contact.lastVerifiedDate}
                </p>
                <div className="ufe-btn-row">
                  {contact.telHref && (
                    <a className="ufe-btn ufe-btn--primary" href={contact.telHref}>
                      <PhoneCall size={15} aria-hidden="true" /> Call {contact.number}
                    </a>
                  )}
                  <OfficialSourceLink url={contact.clickableUrl} label="Official source" />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function HospitalsAndReliefPanel({ language, resolved }) {
  return (
    <div className="ufe-panel" lang={language}>
      <section className="ufe-banner ufe-banner--info" role="note">
        <strong>No live hospital bed counts or relief camp lists are invented here</strong>
        <p>
          In an active fire injury or smoke-inhalation emergency, call <strong>108</strong> or{' '}
          <strong>112</strong> immediately. Use the official government directories below to verify
          public health facilities and relief channels.
        </p>
      </section>

      <section className="ufe-card" aria-labelledby="ufe-hospitals-heading">
        <span className="ufe-scope-tag ufe-scope-tag--relief">Official Public Hospital Directories</span>
        <h2 id="ufe-hospitals-heading">
          <HeartPulse size={20} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Find
          nearby public hospitals via official registries
        </h2>
        <div className="ufe-grid" style={{ marginTop: '0.75rem' }}>
          {resolved.hospitalDirectories.map((dir) => (
            <article key={dir.id} className="ufe-card">
              <FreshnessBadge freshness={dir.freshness} isUnavailable={dir.isUnavailable} />
              <h3>{dir.title}</h3>
              <p>{dir.purpose}</p>
              <p className="ufe-meta">
                <strong>Uncertainty:</strong> {dir.uncertaintyNote}
              </p>
              <p className="ufe-meta">
                Jurisdiction: {dir.jurisdiction} · Last verified: {dir.lastVerifiedDate}
              </p>
              <OfficialSourceLink url={dir.clickableUrl} label={dir.clickableUrl} />
            </article>
          ))}
        </div>
      </section>

      <section className="ufe-card" aria-labelledby="ufe-relief-heading">
        <span className="ufe-scope-tag ufe-scope-tag--relief">Post-Incident Relief Support</span>
        <h2 id="ufe-relief-heading">
          <Building2 size={20} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Relief
          and official assistance pathway
        </h2>
        <ol className="ufe-steps">
          {resolved.reliefSupportSteps.map((step) => (
            <li key={step.id}>
              <strong>{step.title}:</strong> {step.detail}{' '}
              <OfficialSourceLink url={step.sourceUrl} label="Source" />
              <span className="ufe-meta"> (Verified: {step.lastVerifiedDate})</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function GeneralPreparednessPanel({ language, resolved }) {
  return (
    <div className="ufe-panel" lang={language}>
      <section className="ufe-banner ufe-banner--info" role="note">
        <strong>General Preparedness — NOT Active Emergency Instructions</strong>
        <p>
          Read these steps during normal times to prepare your household or workplace. If there is
          smoke or fire right now, switch to <strong>Emergency &amp; Advisories</strong> and leave
          immediately.
        </p>
      </section>

      <section className="ufe-card ufe-card--preparedness" aria-labelledby="ufe-prep-heading">
        <span className="ufe-scope-tag ufe-scope-tag--preparedness">General Preparedness</span>
        <h2 id="ufe-prep-heading">
          <ShieldCheck size={20} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Plan
          ahead safely
        </h2>
        <div className="ufe-grid" style={{ marginTop: '0.75rem' }}>
          {resolved.preparednessGuides.map((guide) => (
            <article key={guide.id} className="ufe-card">
              <h3>{guide.title}</h3>
              <p>{guide.detail}</p>
              <p className="ufe-meta">
                Last verified: {guide.lastVerifiedDate} ·{' '}
                <OfficialSourceLink url={guide.sourceUrl} label="Official source" />
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function OfflineContactCardPanel({
  language,
  copy,
  resolved,
  consentToStoreLocally,
  storageNotice,
  onToggleConsent,
  onClearLocalData,
}) {
  const [downloadStatus, setDownloadStatus] = useState('');

  const scopeLabel = resolved.selectedDistrict
    ? `${resolved.selectedDistrict.name}, ${resolved.selectedState?.name || ''}`
    : resolved.selectedState
      ? resolved.selectedState.name
      : 'National (All India)';

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadText = () => {
    try {
      const content = buildOfflineContactCardText(resolved, copy);
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `civic-help-setu-fire-card-${(resolved.selectedState?.code || 'IN').toLowerCase()}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDownloadStatus('Plain-text offline contact card downloaded (no personal data included).');
    } catch {
      setDownloadStatus('Download is unavailable in this browser. Use Print or copy the card directly.');
    }
  };

  return (
    <div className="ufe-panel" lang={language}>
      <section className="ufe-offline-card" aria-labelledby="ufe-offline-card-heading">
        <span className="ufe-scope-tag ufe-scope-tag--emergency">Offline Emergency Contact Card</span>
        <h2 id="ufe-offline-card-heading">{scopeLabel}</h2>
        <p className="ufe-meta">
          Catalog version: {resolved.catalogMeta.version} · Reference date:{' '}
          {resolved.referenceDate} · Contains zero personal data
        </p>

        <div className="ufe-btn-row ufe-no-print">
          <button type="button" className="ufe-btn ufe-btn--primary" onClick={handlePrint}>
            <Printer size={16} aria-hidden="true" /> {copy.printCard}
          </button>
          <button type="button" className="ufe-btn" onClick={handleDownloadText}>
            <Download size={16} aria-hidden="true" /> {copy.downloadCard}
          </button>
        </div>

        <label className="ufe-checkbox-row ufe-no-print">
          <input
            type="checkbox"
            checked={consentToStoreLocally}
            onChange={(e) => onToggleConsent(e.target.checked)}
          />
          <span>{copy.saveOfflineOptIn}</span>
        </label>
        <div className="ufe-btn-row ufe-no-print">
          <button type="button" className="ufe-btn" onClick={onClearLocalData}>
            {copy.clearLocalData}
          </button>
        </div>
        {(storageNotice || downloadStatus) && (
          <p className="ufe-meta" role="status" aria-live="polite">
            {downloadStatus || storageNotice}
          </p>
        )}

        <hr style={{ borderColor: 'var(--ufe-border)', margin: '1rem 0' }} />

        <h3>National Emergency Numbers (24×7)</h3>
        <ul className="ufe-bullets">
          {resolved.nationalContacts.map((c) => (
            <li key={c.id}>
              <strong>{c.number}</strong> — {c.label}{' '}
              <span className="ufe-meta">(Verified: {c.lastVerifiedDate})</span>
            </li>
          ))}
        </ul>

        {resolved.stateFirePortal && (
          <>
            <h3 style={{ marginTop: '0.9rem' }}>State / UT Portals</h3>
            <ul className="ufe-bullets">
              <li>
                <strong>Fire Service:</strong> {resolved.stateFirePortal.title} —{' '}
                {resolved.stateFirePortal.clickableUrl || 'URL unavailable (call 112 / 101)'}
              </li>
              {resolved.stateReliefPortal && (
                <li>
                  <strong>Disaster Relief:</strong> {resolved.stateReliefPortal.title} —{' '}
                  {resolved.stateReliefPortal.clickableUrl || 'URL unavailable (call 1077)'}
                </li>
              )}
            </ul>
          </>
        )}

        {resolved.missingDistrictContacts.anyMissing && (
          <div className="ufe-banner ufe-banner--warning" style={{ marginTop: '0.9rem' }}>
            <strong>{copy.missingDistrictTitle}</strong>
            <p>{resolved.missingDistrictContacts.statusNote}</p>
          </div>
        )}

        <h3 style={{ marginTop: '0.9rem' }}>{copy.summaryHeading}</h3>
        <ol className="ufe-steps">
          {copy.summaryBullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SourcesAndUncertaintyPanel({ language, resolved }) {
  return (
    <div className="ufe-panel" lang={language}>
      <section className="ufe-card" aria-labelledby="ufe-sources-heading">
        <h2 id="ufe-sources-heading">Official sources, ownership &amp; limitations</h2>
        <p>
          <strong>Source owner:</strong> {resolved.catalogMeta.sourceOwner} ·{' '}
          <strong>Catalog version:</strong> {resolved.catalogMeta.version} ·{' '}
          <strong>Last catalog review:</strong> {resolved.catalogMeta.lastVerifiedDate}
        </p>
        <p className="ufe-meta">
          Only credential-free HTTPS URLs on verified government/public health domains are enabled.
          Live dispatch telemetry, active fire locations, hospital bed counts, and unverified
          district phone numbers are intentionally excluded.
        </p>

        <div className="ufe-table-wrap">
          <table className="ufe-table">
            <thead>
              <tr>
                <th scope="col">Source / Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Official URL</th>
                <th scope="col">Last verified</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {resolved.allSources.map((src) => (
                <tr key={src.id}>
                  <td>{src.title || src.label}</td>
                  <td>{src.jurisdiction}</td>
                  <td>
                    <OfficialSourceLink url={src.clickableUrl} label={src.clickableUrl} />
                  </td>
                  <td>{src.lastVerifiedDate || 'Unverified'}</td>
                  <td>
                    <FreshnessBadge freshness={src.freshness} isUnavailable={src.isUnavailable} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
