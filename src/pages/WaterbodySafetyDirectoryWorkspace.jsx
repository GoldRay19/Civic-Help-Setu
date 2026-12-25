import { useContext, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  History,
  Lock,
  MessageSquareWarning,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Waves,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import { can } from '../services/accessControl';
import {
  ACTIVITY_TYPES,
  DEFAULT_REFERENCE_DATE,
  EMERGENCY_AUTHORITY_CONTACTS,
  GLOSSARY_TERMS,
  INITIAL_COMMUNITY_OBSERVATIONS,
  MANAGING_AUTHORITIES,
  NON_OFFICIAL_OBSERVATION_DISCLAIMER,
  OBSERVATION_CATEGORIES,
  OFFICIAL_NOTICES,
  REVIEW_STATES,
  SAFETY_PREPARATION_CHECKLIST,
  WATERBODY_SITES,
  WATERBODY_TYPES,
  buildWaterbodySafetyBrief,
  createDefaultFilters,
  createWaterbodySafetyGovernanceEngine,
  searchAndFilterWaterbodyDirectory,
} from '../services/waterbodySafetyService';
import {
  clearWaterbodySafetyState,
  loadWaterbodySafetyState,
  saveWaterbodySafetyState,
} from '../services/waterbodySafetyStorage';
import { safeHttpUrl, safeTelHref } from '../utils/safeContent';
import './WaterbodySafetyDirectoryWorkspace.css';

const TABS = Object.freeze([
  { id: 'directory', key: 'waterbodySafetyDirectory.tabs.directory', fallback: '1. Site & Activity Restrictions' },
  { id: 'notices', key: 'waterbodySafetyDirectory.tabs.notices', fallback: '2. Notices, Supersession & History' },
  { id: 'observations', key: 'waterbodySafetyDirectory.tabs.observations', fallback: '3. Community Observations (Non-Official)' },
  { id: 'watchlist', key: 'waterbodySafetyDirectory.tabs.watchlist', fallback: '4. Watchlist, Checklist & Moderation' },
]);

function statusBadgeClass(status) {
  if (status === 'immediate_danger') return 'chs-wbsd-status-danger';
  if (status === 'closed') return 'chs-wbsd-status-closed';
  if (status === 'restricted' || status === 'caution') return 'chs-wbsd-status-restricted';
  if (status === 'unconfirmed_stale') return 'chs-wbsd-status-stale';
  if (status === 'open') return 'chs-wbsd-status-open';
  return 'chs-wbsd-status-superseded';
}

function statusLabel(status) {
  if (status === 'immediate_danger') return 'IMMEDIATE DANGER';
  if (status === 'unconfirmed_stale') return 'STALE / UNCONFIRMED';
  return String(status || 'unknown').replace(/_/g, ' ').toUpperCase();
}

export default function WaterbodySafetyDirectoryWorkspace() {
  const langCtx = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const actor = auth?.user || null;
  const actorId = actor?.id || null;
  const isModerator = can('waterbodySafetyDirectory.review');

  const t = (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback);
  const isPlain = Boolean(langCtx?.isPlainLanguage);

  const [savedState, setSavedState] = useState(() => loadWaterbodySafetyState({ actorId }));
  const [activeTab, setActiveTab] = useState('directory');
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [filters, setFilters] = useState(() => createDefaultFilters());
  const [selectedActivityId, setSelectedActivityId] = useState(savedState.selectedActivityId || 'boating_kayaking');
  const [noticeLifecycleFilter, setNoticeLifecycleFilter] = useState('all');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [notices, setNotices] = useState(() => OFFICIAL_NOTICES.map((n) => ({ ...n })));
  const [observations, setObservations] = useState(() => INITIAL_COMMUNITY_OBSERVATIONS.map((o) => ({ ...o })));
  const [auditEntries, setAuditEntries] = useState([]);

  const [obsForm, setObsForm] = useState({
    category: OBSERVATION_CATEGORIES[0].id,
    coarseZone: '',
    observedDate: DEFAULT_REFERENCE_DATE,
    note: '',
    evidenceRef: '',
  });

  const [noticeForm, setNoticeForm] = useState({
    authorityId: MANAGING_AUTHORITIES[0].id,
    issuerName: MANAGING_AUTHORITIES[0].name,
    jurisdiction: MANAGING_AUTHORITIES[0].jurisdiction,
    noticeType: 'warning',
    severity: 'restricted',
    title: '',
    summary: '',
    activityId: 'boating_kayaking',
    effectiveFrom: DEFAULT_REFERENCE_DATE,
    effectiveUntil: '2027-01-31',
    sourceTitle: '',
    sourceRefNumber: '',
    sourceUrl: 'https://chandigarh.gov.in/',
    supersedesNoticeId: '',
  });

  const [modReason, setModReason] = useState('');

  const jurisdictions = useMemo(
    () => ['All', ...Array.from(new Set(WATERBODY_SITES.map((s) => s.jurisdiction)))],
    []
  );

  const directory = useMemo(() => {
    const approvedOrVerifiedNotices = notices.filter(
      (n) => !n.verificationStatus || n.verificationStatus === REVIEW_STATES.VERIFIED || n.verificationStatus === REVIEW_STATES.APPROVED
    );
    return searchAndFilterWaterbodyDirectory({
      sites: WATERBODY_SITES,
      notices: approvedOrVerifiedNotices,
      authorities: MANAGING_AUTHORITIES,
      observations,
      filters,
      referenceDate,
    });
  }, [notices, observations, filters, referenceDate]);

  const activeSite = useMemo(() => {
    return (
      directory.filteredSites.find((s) => s.id === savedState.selectedWaterbodyId) ||
      directory.filteredSites[0] ||
      null
    );
  }, [directory.filteredSites, savedState.selectedWaterbodyId]);

  const selectedActivityEvaluation = useMemo(() => {
    if (!activeSite) return null;
    return (
      activeSite.activityRestrictions[selectedActivityId] ||
      Object.values(activeSite.activityRestrictions)[0] ||
      null
    );
  }, [activeSite, selectedActivityId]);

  const siteAllObservations = useMemo(() => {
    if (!activeSite) return [];
    return observations.filter(
      (o) =>
        o.waterbodyId === activeSite.id &&
        o.moderationStatus !== REVIEW_STATES.REJECTED &&
        o.moderationStatus !== REVIEW_STATES.RETIRED
    );
  }, [observations, activeSite]);

  const filteredHistoryNotices = useMemo(() => {
    if (!activeSite) return [];
    return activeSite.noticeHistory.filter((n) => {
      if (noticeLifecycleFilter === 'current') return n.lifecycleState === 'current_active';
      if (noticeLifecycleFilter === 'stale') return n.lifecycleState === 'stale_flagged';
      if (noticeLifecycleFilter === 'superseded') return n.superseded;
      if (noticeLifecycleFilter === 'upcoming') return n.lifecycleState === 'upcoming';
      return true;
    });
  }, [activeSite, noticeLifecycleFilter]);

  function persistIfConsented(nextState) {
    setSavedState(nextState);
    if (nextState.consentGranted) {
      const res = saveWaterbodySafetyState(nextState, { actorId });
      if (!res.ok) {
        setErrorMessage(`Local save blocked (${res.reason}). Check that no personal identifiers or coordinates were entered.`);
      }
    }
  }

  function handleSelectSite(siteId) {
    const next = { ...savedState, selectedWaterbodyId: siteId };
    persistIfConsented(next);
    setStatusMessage('');
    setErrorMessage('');
  }

  function handleToggleConsent(granted) {
    setErrorMessage('');
    if (!granted) {
      clearWaterbodySafetyState({ actorId });
      setSavedState((prev) => ({
        ...prev,
        consentGranted: false,
        watchlistSiteIds: [],
        checkedItems: {},
        privateVisitNote: '',
      }));
      setStatusMessage('Consent withdrawn and saved watchlist/checklist cleared from browser storage.');
      return;
    }
    const next = { ...savedState, consentGranted: true };
    const res = saveWaterbodySafetyState(next, { actorId });
    if (res.ok) {
      setSavedState(res.state);
      setStatusMessage('Local consent granted. Watchlist and preparation checklist are saved to this browser only.');
    } else {
      setErrorMessage(`Unable to enable storage: ${res.reason}`);
    }
  }

  function handleToggleWatchlist(siteId) {
    const exists = savedState.watchlistSiteIds.includes(siteId);
    const watchlistSiteIds = exists
      ? savedState.watchlistSiteIds.filter((id) => id !== siteId)
      : [...savedState.watchlistSiteIds, siteId];
    persistIfConsented({ ...savedState, watchlistSiteIds });
    setStatusMessage(exists ? 'Removed waterbody from watchlist.' : 'Added waterbody to watchlist.');
  }

  function handleToggleChecklist(itemId) {
    const nextChecked = {
      ...savedState.checkedItems,
      [itemId]: !savedState.checkedItems[itemId],
    };
    persistIfConsented({ ...savedState, checkedItems: nextChecked });
  }

  function handleDownloadBrief() {
    if (!activeSite) return;
    const text = buildWaterbodySafetyBrief({
      site: activeSite,
      activityRestrictions: activeSite.activityRestrictions,
      noticeHistory: activeSite.noticeHistory,
      approvedObservations: activeSite.approvedObservations,
      immediateDanger: activeSite.immediateDanger,
      referenceDate,
    });
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeSite.id}-safety-brief.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatusMessage('Downloaded sanitized waterbody safety brief.');
  }

  function handleSubmitObservation(e) {
    e.preventDefault();
    if (!activeSite) return;
    setErrorMessage('');
    setStatusMessage('');
    const engine = createWaterbodySafetyGovernanceEngine({
      initialNotices: notices,
      initialObservations: observations,
      initialAudit: auditEntries,
    });
    const result = engine.submitCommunityObservation({
      waterbodyId: activeSite.id,
      ...obsForm,
    });
    if (!result.ok) {
      setErrorMessage(result.errors.join(' '));
      return;
    }
    setObservations(engine.listObservations());
    setObsForm((prev) => ({ ...prev, coarseZone: '', note: '', evidenceRef: '' }));
    setStatusMessage(
      'Community observation submitted for moderation (status: awaiting verification). It remains non-official and does not alter official restrictions.'
    );
  }

  function handleSubmitNoticeLead(e) {
    e.preventDefault();
    if (!activeSite) return;
    setErrorMessage('');
    setStatusMessage('');
    const engine = createWaterbodySafetyGovernanceEngine({
      initialNotices: notices,
      initialObservations: observations,
      initialAudit: auditEntries,
    });
    const result = engine.submitNoticeLead({
      waterbodyId: activeSite.id,
      authorityId: noticeForm.authorityId,
      issuerName: noticeForm.issuerName,
      jurisdiction: noticeForm.jurisdiction,
      noticeType: noticeForm.noticeType,
      severity: noticeForm.severity,
      title: noticeForm.title,
      summary: noticeForm.summary,
      affectedActivities: [noticeForm.activityId],
      effectiveFrom: noticeForm.effectiveFrom,
      effectiveUntil: noticeForm.effectiveUntil || undefined,
      sourceTitle: noticeForm.sourceTitle,
      sourceRefNumber: noticeForm.sourceRefNumber,
      sourceUrl: noticeForm.sourceUrl,
      supersedesNoticeId: noticeForm.supersedesNoticeId || undefined,
    });
    if (!result.ok) {
      setErrorMessage(result.errors.join(' '));
      return;
    }
    setNotices(engine.listNotices());
    setNoticeForm((prev) => ({ ...prev, title: '', summary: '', sourceTitle: '', sourceRefNumber: '', supersedesNoticeId: '' }));
    setStatusMessage('Official notice update queued for verification before publishing.');
  }

  function handleModerate(targetKind, targetId, decision) {
    setErrorMessage('');
    setStatusMessage('');
    try {
      const engine = createWaterbodySafetyGovernanceEngine({
        initialNotices: notices,
        initialObservations: observations,
        initialAudit: auditEntries,
        enforceClientPermission: true,
      });
      const res = engine.moderateItem(actor, {
        targetKind,
        targetId,
        decision,
        reason: modReason || `Moderator decision: ${decision}`,
      });
      if (!res.ok) {
        setErrorMessage(res.error);
        return;
      }
      setNotices(engine.listNotices());
      setObservations(engine.listObservations());
      setAuditEntries(engine.getAuditLog(actor));
      setModReason('');
      setStatusMessage(`Recorded moderation decision (${decision}) in audit trail.`);
    } catch (err) {
      setErrorMessage(err?.message || 'Moderation permission denied.');
    }
  }

  const pendingNotices = notices.filter((n) => n.verificationStatus && n.verificationStatus !== REVIEW_STATES.VERIFIED);
  const pendingObservations = observations.filter((o) => o.moderationStatus === REVIEW_STATES.AWAITING_VERIFICATION);

  return (
    <main className="chs-wbsd-workspace" id="waterbody-safety-main" aria-labelledby="wbsd-heading">
      <a className="chs-wbsd-skip-link" href="#wbsd-site-panel">
        Skip to waterbody restriction details
      </a>

      <StandardPageHeader
        eyebrow={t('waterbodySafetyDirectory.eyebrow', 'Multi-Authority Waterbody Safety Directory')}
        eyebrowIcon={<Waves size={16} />}
        badgeText={t('waterbodySafetyDirectory.badge', 'Official Provenance • Stale & Supersession Checks')}
        badgeType="accent"
        title={
          <span id="wbsd-heading">
            {isPlain
              ? t('waterbodySafetyDirectory.plainTitle', 'Check Public Lake, Ghat & Boating Safety Notices')
              : t('waterbodySafetyDirectory.title', 'Public Waterbody Recreation Safety Notice & Seasonal Access Restriction Directory')}
          </span>
        }
        subtitle={
          isPlain
            ? t(
                'waterbodySafetyDirectory.subtitlePlain',
                'Check whether swimming, boating, or lakeside entry is open or closed, see who issued the order, spot outdated notices, and find rescue numbers.'
              )
            : t(
                'waterbodySafetyDirectory.subtitle',
                'Multi-agency directory mapping public waterbodies, managing authorities, activity-specific restrictions, superseded notice histories, stale-notice alerts, verified facilities, and moderated non-official community observations.'
              )
        }
      />

      {langCtx && <UntranslatedBadge />}

      {activeSite?.immediateDanger?.active && (
        <section className="chs-wbsd-banner chs-wbsd-banner-danger" role="alert" aria-live="assertive">
          <div style={{ flex: '1 1 320px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, fontSize: '1.02rem' }}>
              <ShieldAlert size={20} aria-hidden="true" />
              <span>IMMEDIATE DANGER ALERT — {activeSite.name}</span>
            </div>
            <p style={{ margin: '0.4rem 0' }}>{activeSite.immediateDanger.guidance}</p>
            <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
              {activeSite.immediateDanger.dangerNotices.map((dn) => (
                <li key={dn.id}>
                  <strong>{dn.title}</strong> — Issued by {dn.issuerName} ({dn.effectivePeriodLabel})
                </li>
              ))}
            </ul>
            <div className="chs-wbsd-emergency-grid">
              {activeSite.immediateDanger.emergencyAuthorities.map((ec) => {
                const href = safeTelHref(ec.phone);
                return (
                  <div key={ec.id} className="chs-wbsd-emergency-card">
                    <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{ec.name || ec.label}</div>
                    <div className="chs-wbsd-muted">{ec.role || ec.availability}</div>
                    {href ? (
                      <a href={href} className="chs-wbsd-btn chs-wbsd-btn-danger" style={{ marginTop: '0.4rem' }}>
                        <PhoneCall size={14} aria-hidden="true" /> Call {ec.phone}
                      </a>
                    ) : (
                      <strong>{ec.phone}</strong>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {errorMessage && (
        <div className="chs-wbsd-banner chs-wbsd-banner-danger" role="alert">
          <span>{errorMessage}</span>
        </div>
      )}

      {statusMessage && (
        <div className="chs-wbsd-banner chs-wbsd-banner-success" role="status" aria-live="polite">
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="chs-wbsd-toolbar">
        <div className="chs-wbsd-badge-row">
          <span className="chs-wbsd-badge chs-wbsd-status-open">
            <ShieldCheck size={13} aria-hidden="true" /> {directory.totalSites} Public Waterbodies Mapped
          </span>
          <span className="chs-wbsd-badge chs-wbsd-status-stale">
            <Clock size={13} aria-hidden="true" /> Reference Date: {referenceDate}
          </span>
        </div>
        <div className="chs-wbsd-badge-row">
          <label className="chs-wbsd-field" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.45rem' }}>
            <span>Check as of date</span>
            <input
              type="date"
              className="chs-wbsd-input"
              style={{ width: 'auto' }}
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value || DEFAULT_REFERENCE_DATE)}
            />
          </label>
          <button type="button" className="chs-wbsd-btn" onClick={handleDownloadBrief} disabled={!activeSite}>
            <Download size={14} aria-hidden="true" /> Download Safety Brief
          </button>
        </div>
      </div>

      <div className="chs-wbsd-tabs" role="tablist" aria-label="Waterbody safety directory sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            className="chs-wbsd-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {t(tab.key, tab.fallback)}
          </button>
        ))}
      </div>

      {activeTab === 'directory' && (
        <section id="panel-directory" role="tabpanel" aria-labelledby="tab-directory">
          <div className="chs-wbsd-card">
            <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>Filter Waterbodies &amp; Recreation Activities</h2>
            <div className="chs-wbsd-filters">
              <label className="chs-wbsd-field">
                Search waterbody, agency, or circular
                <input
                  type="search"
                  className="chs-wbsd-input"
                  placeholder="e.g. Sukhna, Tehri, boating, crocodile"
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                />
              </label>
              <label className="chs-wbsd-field">
                Jurisdiction (State / UT)
                <select
                  className="chs-wbsd-select"
                  value={filters.jurisdiction}
                  onChange={(e) => setFilters((f) => ({ ...f, jurisdiction: e.target.value }))}
                >
                  {jurisdictions.map((j) => (
                    <option key={j} value={j}>{j}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field">
                Managing Authority
                <select
                  className="chs-wbsd-select"
                  value={filters.authorityId}
                  onChange={(e) => setFilters((f) => ({ ...f, authorityId: e.target.value }))}
                >
                  <option value="All">All Authorities</option>
                  {MANAGING_AUTHORITIES.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field">
                Recreation Activity
                <select
                  className="chs-wbsd-select"
                  value={filters.activityType}
                  onChange={(e) => setFilters((f) => ({ ...f, activityType: e.target.value }))}
                >
                  <option value="All">All Activities</option>
                  {ACTIVITY_TYPES.map((act) => (
                    <option key={act.id} value={act.id}>{act.label}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field">
                Waterbody Type
                <select
                  className="chs-wbsd-select"
                  value={filters.waterbodyType}
                  onChange={(e) => setFilters((f) => ({ ...f, waterbodyType: e.target.value }))}
                >
                  <option value="All">All Types</option>
                  {WATERBODY_TYPES.map((wt) => (
                    <option key={wt.id} value={wt.id}>{wt.label}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field">
                Notice / Safety Status
                <select
                  className="chs-wbsd-select"
                  value={filters.accessStatus}
                  onChange={(e) => setFilters((f) => ({ ...f, accessStatus: e.target.value }))}
                >
                  <option value="All">All Statuses</option>
                  <option value="immediate_danger">Immediate Danger</option>
                  <option value="closed">Closed</option>
                  <option value="restricted">Restricted</option>
                  <option value="caution">Caution</option>
                  <option value="open">Open</option>
                  <option value="stale_flagged">Contains Stale Notice</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              className="chs-wbsd-btn"
              onClick={() => setFilters(createDefaultFilters())}
            >
              <RefreshCw size={14} aria-hidden="true" /> Reset Filters
            </button>
          </div>

          {directory.filteredSites.length === 0 ? (
            <div className="chs-wbsd-card" role="status">
              <h3>No Matching Waterbodies Found</h3>
              <p className="chs-wbsd-muted">Try clearing one or more filters to view all mapped public waterbodies.</p>
            </div>
          ) : (
            <div className="chs-wbsd-site-list" role="region" aria-label="Select a waterbody site">
              {directory.filteredSites.map((site) => {
                const isSelected = activeSite?.id === site.id;
                return (
                  <button
                    key={site.id}
                    type="button"
                    className="chs-wbsd-site-pill"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectSite(site.id)}
                  >
                    <strong>{site.name}</strong>
                    <span className="chs-wbsd-muted">
                      {site.jurisdiction} · {site.district} · {site.managingAuthorities.length} authorities
                    </span>
                    <div className="chs-wbsd-badge-row">
                      {site.immediateDanger.active && (
                        <span className="chs-wbsd-badge chs-wbsd-status-danger">IMMEDIATE DANGER</span>
                      )}
                      {site.stats.staleNoticeCount > 0 && (
                        <span className="chs-wbsd-badge chs-wbsd-status-stale">
                          {site.stats.staleNoticeCount} Stale Notice(s)
                        </span>
                      )}
                      {site.coordinatesRedacted && (
                        <span className="chs-wbsd-badge chs-wbsd-status-superseded">
                          <Lock size={11} aria-hidden="true" /> Zone-Only Privacy
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeSite && (
            <div id="wbsd-site-panel">
              <article className="chs-wbsd-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <div>
                    <h2 style={{ margin: '0 0 0.3rem' }}>{activeSite.name}</h2>
                    <p className="chs-wbsd-muted" style={{ margin: 0 }}>
                      Jurisdiction: <strong>{activeSite.jurisdiction} ({activeSite.stateCode})</strong> · District: {activeSite.district} · Public Access Zone: <strong>{activeSite.publicAccessZone}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="chs-wbsd-btn"
                    onClick={() => handleToggleWatchlist(activeSite.id)}
                  >
                    <Bookmark size={14} aria-hidden="true" />
                    {savedState.watchlistSiteIds.includes(activeSite.id) ? 'Saved in Watchlist' : 'Save to Watchlist'}
                  </button>
                </div>

                {activeSite.coordinatesRedacted && (
                  <div className="chs-wbsd-banner chs-wbsd-banner-info" style={{ marginTop: '0.85rem' }} role="note">
                    <div>
                      <strong><Lock size={14} aria-hidden="true" /> Sensitive Ecological / Restricted Zone Protection:</strong>{' '}
                      {activeSite.withheldLocationNotice} (Geo precision: <code>{activeSite.geoPrecision}</code>)
                    </div>
                  </div>
                )}

                <h3>Check Activity-Specific Restrictions</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
                  <label className="chs-wbsd-field" style={{ minWidth: '250px' }}>
                    Select activity to inspect
                    <select
                      className="chs-wbsd-select"
                      aria-label="Check activity restriction"
                      value={selectedActivityEvaluation?.activityId || ''}
                      onChange={(e) => setSelectedActivityId(e.target.value)}
                    >
                      {Object.values(activeSite.activityRestrictions).map((r) => (
                        <option key={r.activityId} value={r.activityId}>
                          {r.label} — {statusLabel(r.status)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {selectedActivityEvaluation && (
                  <div className="chs-wbsd-notice-card" style={{ background: 'rgba(15, 23, 42, 0.03)' }}>
                    <div className="chs-wbsd-badge-row" style={{ marginBottom: '0.45rem' }}>
                      <strong>{selectedActivityEvaluation.label}</strong>
                      <span className={`chs-wbsd-badge ${statusBadgeClass(selectedActivityEvaluation.status)}`}>
                        {statusLabel(selectedActivityEvaluation.status)}
                      </span>
                      {selectedActivityEvaluation.staleFlagged && (
                        <span className="chs-wbsd-badge chs-wbsd-status-stale">
                          <AlertTriangle size={12} aria-hidden="true" /> Stale Notice Flagged — Not Silently Treated as Current
                        </span>
                      )}
                      {selectedActivityEvaluation.authorityConflict && (
                        <span className="chs-wbsd-badge chs-wbsd-status-closed">
                          Multi-Authority Override Applied
                        </span>
                      )}
                    </div>
                    <p style={{ margin: '0.35rem 0' }}>{selectedActivityEvaluation.summaryReason}</p>
                    {selectedActivityEvaluation.controllingNotice && (
                      <p className="chs-wbsd-muted" style={{ margin: 0 }}>
                        Issuer: <strong>{selectedActivityEvaluation.controllingNotice.issuerName}</strong> · Effective:{' '}
                        <strong>{selectedActivityEvaluation.controllingNotice.effectivePeriodLabel}</strong> · Source:{' '}
                        {safeHttpUrl(selectedActivityEvaluation.controllingNotice.sourceUrl) ? (
                          <a
                            href={safeHttpUrl(selectedActivityEvaluation.controllingNotice.sourceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {selectedActivityEvaluation.controllingNotice.sourceTitle}{' '}
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : (
                          <span>{selectedActivityEvaluation.controllingNotice.sourceTitle}</span>
                        )}
                      </p>
                    )}
                  </div>
                )}

                <div className="chs-wbsd-grid-3" style={{ marginTop: '0.85rem' }}>
                  {Object.values(activeSite.activityRestrictions).map((act) => (
                    <div key={act.activityId} className="chs-wbsd-notice-card">
                      <div className="chs-wbsd-badge-row" style={{ justifyContent: 'space-between' }}>
                        <strong>{act.label}</strong>
                        <span className={`chs-wbsd-badge ${statusBadgeClass(act.status)}`}>
                          {statusLabel(act.status)}
                        </span>
                      </div>
                      <p className="chs-wbsd-muted" style={{ margin: '0.4rem 0 0' }}>
                        {act.issuers.length > 0 ? `Issuer: ${act.issuers.join(', ')}` : 'No current verified issuer'}
                      </p>
                      {act.staleFlagged && (
                        <p style={{ margin: '0.35rem 0 0', fontSize: '0.8rem', color: '#92400e', fontWeight: 700 }}>
                          Warning: Stale notice flagged — verify with authority
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </article>

              <div className="chs-wbsd-grid-2">
                <section className="chs-wbsd-card">
                  <h3 style={{ marginTop: 0 }}>Managing Authorities ({activeSite.managingAuthorities.length})</h3>
                  {activeSite.managingAuthorities.map((authItem) => {
                    const url = safeHttpUrl(authItem.officialPortalUrl);
                    return (
                      <div key={authItem.id} className="chs-wbsd-notice-card">
                        <strong>{authItem.name}</strong>
                        <div className="chs-wbsd-muted">
                          Role: {authItem.authorityType.replace(/_/g, ' ')} · Jurisdiction: {authItem.jurisdiction} · Verified: {authItem.lastVerifiedAt}
                        </div>
                        {url && (
                          <a href={url} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.85rem' }}>
                            Official Authority Portal <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    );
                  })}
                </section>

                <section className="chs-wbsd-card">
                  <h3 style={{ marginTop: 0 }}>Verified Accessibility, Facilities &amp; Emergency Contacts</h3>
                  <p className="chs-wbsd-muted">
                    Accessibility verified: <strong>{activeSite.accessibility?.verified ? activeSite.accessibility.lastVerifiedAt : 'Unverified'}</strong>
                  </p>
                  <ul style={{ paddingLeft: '1.1rem', margin: '0.4rem 0 0.8rem' }}>
                    {(activeSite.accessibility?.features || []).map((f) => (
                      <li key={f.id}>
                        {f.label}: <strong>{f.status.replace(/_/g, ' ')}</strong>
                      </li>
                    ))}
                    {(activeSite.publicFacilities?.items || []).map((f) => (
                      <li key={f.id}>
                        {f.label}: <strong>{f.status.replace(/_/g, ' ')}</strong>
                      </li>
                    ))}
                  </ul>
                  <h4 style={{ margin: '0.6rem 0 0.4rem' }}>Verified Emergency Contacts</h4>
                  <ul style={{ paddingLeft: '1.1rem', margin: 0 }}>
                    {[...activeSite.emergencyContacts, ...EMERGENCY_AUTHORITY_CONTACTS].map((ec) => {
                      const href = safeTelHref(ec.phone);
                      return (
                        <li key={ec.id}>
                          <strong>{ec.name || ec.label}:</strong>{' '}
                          {href ? <a href={href}>{ec.phone}</a> : ec.phone} ({ec.availability} · {ec.verified ? 'Verified' : 'Unverified'})
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'notices' && activeSite && (
        <section id="panel-notices" role="tabpanel" aria-labelledby="tab-notices">
          <div className="chs-wbsd-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'center' }}>
              <div>
                <h2 style={{ margin: 0 }}>
                  <History size={18} aria-hidden="true" /> Official Notice Feed &amp; Preserved History — {activeSite.name}
                </h2>
                <p className="chs-wbsd-muted" style={{ margin: '0.25rem 0 0' }}>
                  Every notice displays issuer, effective period, and source. Superseded notices are preserved in history; stale notices are explicitly flagged.
                </p>
              </div>
              <label className="chs-wbsd-field" style={{ minWidth: '200px' }}>
                Filter notice lifecycle
                <select
                  className="chs-wbsd-select"
                  value={noticeLifecycleFilter}
                  onChange={(e) => setNoticeLifecycleFilter(e.target.value)}
                >
                  <option value="all">All Notices ({activeSite.noticeHistory.length})</option>
                  <option value="current">Current Active</option>
                  <option value="stale">Stale / Expired Flagged</option>
                  <option value="superseded">Superseded History</option>
                  <option value="upcoming">Upcoming Scheduled</option>
                </select>
              </label>
            </div>

            <div style={{ marginTop: '1rem' }}>
              {filteredHistoryNotices.length === 0 ? (
                <p className="chs-wbsd-muted">No notices match this lifecycle filter for {activeSite.name}.</p>
              ) : (
                filteredHistoryNotices.map((n) => {
                  const url = safeHttpUrl(n.sourceUrl);
                  return (
                    <article
                      key={n.id}
                      className={`chs-wbsd-notice-card ${n.superseded ? 'chs-wbsd-notice-superseded' : ''}`}
                    >
                      <div className="chs-wbsd-badge-row" style={{ marginBottom: '0.4rem' }}>
                        <strong>{n.title}</strong>
                        <span className={`chs-wbsd-badge ${statusBadgeClass(n.severity)}`}>
                          {n.noticeType.replace(/_/g, ' ').toUpperCase()} · {statusLabel(n.severity)}
                        </span>
                        {n.superseded && (
                          <span className="chs-wbsd-badge chs-wbsd-status-superseded">
                            SUPERSEDED by {n.supersededBy}
                          </span>
                        )}
                        {!n.superseded && n.freshness.stale && (
                          <span className="chs-wbsd-badge chs-wbsd-status-stale">
                            <AlertTriangle size={12} aria-hidden="true" /> STALE NOTICE — DO NOT TREAT AS CURRENT
                          </span>
                        )}
                        {!n.superseded && !n.freshness.stale && !n.freshness.upcoming && (
                          <span className="chs-wbsd-badge chs-wbsd-status-open">
                            <CheckCircle2 size={12} aria-hidden="true" /> Verified Current
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '0.3rem 0' }}>{n.summary}</p>
                      <div className="chs-wbsd-muted">
                        <strong>Issuer:</strong> {n.issuerName} ({n.jurisdiction}) ·{' '}
                        <strong>Effective Period:</strong> {n.effectivePeriodLabel} ·{' '}
                        <strong>Last Verified:</strong> {n.lastVerifiedAt}
                      </div>
                      <div className="chs-wbsd-muted" style={{ marginTop: '0.25rem' }}>
                        <strong>Source:</strong> {n.sourceTitle} ({n.sourceRefNumber || 'Ref N/A'}) —{' '}
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer">
                            {url} <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : (
                          'Unverified source link'
                        )}
                      </div>
                      {n.superseded && (
                        <div className="chs-wbsd-muted" style={{ marginTop: '0.3rem', fontStyle: 'italic' }}>
                          History note: {n.supersededReason} (Superseded on {n.supersededAt})
                        </div>
                      )}
                      {!n.superseded && n.freshness.stale && (
                        <div style={{ marginTop: '0.35rem', color: '#92400e', fontWeight: 700, fontSize: '0.84rem' }}>
                          Staleness warning: {n.freshness.reason}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>

          <form className="chs-wbsd-card" onSubmit={handleSubmitNoticeLead}>
            <h3 style={{ marginTop: 0 }}>Submit Official Closure, Warning, or Reopening Notice Lead</h3>
            <p className="chs-wbsd-muted">
              Submissions enter moderation (<code>awaiting_verification</code>) and require a valid HTTPS official source URL. Do not enter personal identifiers or sensitive coordinates.
            </p>
            <div className="chs-wbsd-grid-2">
              <label className="chs-wbsd-field">
                Issuing Authority
                <select
                  className="chs-wbsd-select"
                  value={noticeForm.authorityId}
                  onChange={(e) => {
                    const authObj = MANAGING_AUTHORITIES.find((a) => a.id === e.target.value) || MANAGING_AUTHORITIES[0];
                    setNoticeForm((f) => ({
                      ...f,
                      authorityId: authObj.id,
                      issuerName: authObj.name,
                      jurisdiction: authObj.jurisdiction,
                    }));
                  }}
                >
                  {MANAGING_AUTHORITIES.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field">
                Notice Type
                <select
                  className="chs-wbsd-select"
                  value={noticeForm.noticeType}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, noticeType: e.target.value }))}
                >
                  <option value="closure">Closure</option>
                  <option value="warning">Warning</option>
                  <option value="seasonal_restriction">Seasonal Restriction</option>
                  <option value="reopening">Reopening</option>
                  <option value="advisory">Advisory</option>
                </select>
              </label>
              <label className="chs-wbsd-field">
                Severity
                <select
                  className="chs-wbsd-select"
                  value={noticeForm.severity}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, severity: e.target.value }))}
                >
                  <option value="immediate_danger">Immediate Danger</option>
                  <option value="closed">Closed</option>
                  <option value="restricted">Restricted</option>
                  <option value="caution">Caution</option>
                  <option value="open">Open</option>
                </select>
              </label>
              <label className="chs-wbsd-field">
                Affected Activity
                <select
                  className="chs-wbsd-select"
                  value={noticeForm.activityId}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, activityId: e.target.value }))}
                >
                  {ACTIVITY_TYPES.map((a) => (
                    <option key={a.id} value={a.id}>{a.label}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field">
                Notice Title
                <input
                  className="chs-wbsd-input"
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Winter Fog Boating Hold"
                  required
                />
              </label>
              <label className="chs-wbsd-field">
                Official Source URL (HTTPS)
                <input
                  type="url"
                  className="chs-wbsd-input"
                  value={noticeForm.sourceUrl}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, sourceUrl: e.target.value }))}
                  required
                />
              </label>
              <label className="chs-wbsd-field">
                Effective From
                <input
                  type="date"
                  className="chs-wbsd-input"
                  value={noticeForm.effectiveFrom}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, effectiveFrom: e.target.value }))}
                  required
                />
              </label>
              <label className="chs-wbsd-field">
                Effective Until
                <input
                  type="date"
                  className="chs-wbsd-input"
                  value={noticeForm.effectiveUntil}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, effectiveUntil: e.target.value }))}
                />
              </label>
              <label className="chs-wbsd-field">
                Source Title &amp; Circular Reference
                <input
                  className="chs-wbsd-input"
                  value={noticeForm.sourceTitle}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, sourceTitle: e.target.value }))}
                  placeholder="Circular title & number"
                  required
                />
              </label>
              <label className="chs-wbsd-field">
                Supersedes Notice ID (Optional)
                <select
                  className="chs-wbsd-select"
                  value={noticeForm.supersedesNoticeId}
                  onChange={(e) => setNoticeForm((f) => ({ ...f, supersedesNoticeId: e.target.value }))}
                >
                  <option value="">None / Auto-detect</option>
                  {activeSite.noticeHistory.map((n) => (
                    <option key={n.id} value={n.id}>{n.id} — {n.title}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="chs-wbsd-field" style={{ marginTop: '0.75rem' }}>
              Notice Summary
              <textarea
                className="chs-wbsd-textarea"
                rows={2}
                value={noticeForm.summary}
                onChange={(e) => setNoticeForm((f) => ({ ...f, summary: e.target.value }))}
                placeholder="Describe official restriction or reopening terms..."
                required
              />
            </label>
            <button type="submit" className="chs-wbsd-btn chs-wbsd-btn-primary" style={{ marginTop: '0.75rem' }}>
              Submit Official Notice Lead for Verification
            </button>
          </form>
        </section>
      )}

      {activeTab === 'observations' && activeSite && (
        <section id="panel-observations" role="tabpanel" aria-labelledby="tab-observations">
          <div className="chs-wbsd-banner chs-wbsd-banner-warning" role="note">
            <div>
              <strong><MessageSquareWarning size={16} aria-hidden="true" /> Non-Official Community Observations Policy:</strong>{' '}
              {NON_OFFICIAL_OBSERVATION_DISCLAIMER}
            </div>
          </div>

          <div className="chs-wbsd-grid-2">
            <div className="chs-wbsd-card">
              <h2 style={{ marginTop: 0 }}>Community Observations for {activeSite.name}</h2>
              {siteAllObservations.length === 0 ? (
                <p className="chs-wbsd-muted">No community observations recorded for this site yet.</p>
              ) : (
                siteAllObservations.map((obs) => (
                  <article key={obs.id} className="chs-wbsd-notice-card">
                    <div className="chs-wbsd-badge-row" style={{ marginBottom: '0.35rem' }}>
                      <span className="chs-wbsd-badge chs-wbsd-status-nonofficial">
                        NON-OFFICIAL COMMUNITY OBSERVATION
                      </span>
                      <span className="chs-wbsd-badge chs-wbsd-status-stale">
                        Moderation: {obs.moderationStatus.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </div>
                    <p style={{ margin: '0.3rem 0' }}>{obs.note}</p>
                    <div className="chs-wbsd-muted">
                      Zone: <strong>{obs.coarseZone}</strong> · Date: {obs.observedDate} · Category: {obs.category.replace(/_/g, ' ')}
                    </div>
                  </article>
                ))
              )}
            </div>

            <form className="chs-wbsd-card" onSubmit={handleSubmitObservation}>
              <h3 style={{ marginTop: 0 }}>Submit Field Observation (Moderated, Non-Official)</h3>
              <p className="chs-wbsd-muted">
                Observations enter moderation before display and never alter official government restrictions. Exact GPS coordinates, nesting locations, and personal data are blocked.
              </p>
              <label className="chs-wbsd-field" style={{ marginBottom: '0.65rem' }}>
                Observation Category
                <select
                  className="chs-wbsd-select"
                  value={obsForm.category}
                  onChange={(e) => setObsForm((f) => ({ ...f, category: e.target.value }))}
                >
                  {OBSERVATION_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="chs-wbsd-field" style={{ marginBottom: '0.65rem' }}>
                Coarse Public Gate / Landmark (No GPS Coordinates)
                <input
                  className="chs-wbsd-input"
                  value={obsForm.coarseZone}
                  onChange={(e) => setObsForm((f) => ({ ...f, coarseZone: e.target.value }))}
                  placeholder="e.g. Main Pier West Steps"
                  required
                />
              </label>
              <label className="chs-wbsd-field" style={{ marginBottom: '0.65rem' }}>
                Observed Date
                <input
                  type="date"
                  className="chs-wbsd-input"
                  value={obsForm.observedDate}
                  onChange={(e) => setObsForm((f) => ({ ...f, observedDate: e.target.value }))}
                  required
                />
              </label>
              <label className="chs-wbsd-field" style={{ marginBottom: '0.65rem' }}>
                Observation Note (Zero PII)
                <textarea
                  className="chs-wbsd-textarea"
                  rows={3}
                  value={obsForm.note}
                  onChange={(e) => setObsForm((f) => ({ ...f, note: e.target.value }))}
                  placeholder="Describe signage, railing, water level, or safety condition..."
                  required
                />
              </label>
              <button type="submit" className="chs-wbsd-btn chs-wbsd-btn-primary">
                Submit Observation for Moderation
              </button>
            </form>
          </div>
        </section>
      )}

      {activeTab === 'watchlist' && (
        <section id="panel-watchlist" role="tabpanel" aria-labelledby="tab-watchlist">
          <div className="chs-wbsd-grid-2">
            <div className="chs-wbsd-card">
              <h2 style={{ marginTop: 0 }}>Consent-Gated Watchlist &amp; Safety Checklist</h2>
              <p className="chs-wbsd-muted">
                Local browser persistence is disabled by default until you explicitly opt in. Zero personal identifiers or exact coordinates are stored.
              </p>
              <div className="chs-wbsd-badge-row" style={{ marginBottom: '0.85rem' }}>
                <button
                  type="button"
                  className={`chs-wbsd-btn ${savedState.consentGranted ? '' : 'chs-wbsd-btn-primary'}`}
                  onClick={() => handleToggleConsent(!savedState.consentGranted)}
                >
                  {savedState.consentGranted ? 'Withdraw Consent & Purge Storage' : 'Grant Local Storage Consent'}
                </button>
                {savedState.consentGranted && (
                  <button
                    type="button"
                    className="chs-wbsd-btn"
                    onClick={() => handleToggleConsent(false)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Clear Saved State
                  </button>
                )}
              </div>

              <h3>Safety Preparation Checklist</h3>
              {SAFETY_PREPARATION_CHECKLIST.map((item) => (
                <label key={item.id} className="chs-wbsd-check-row">
                  <input
                    type="checkbox"
                    checked={Boolean(savedState.checkedItems[item.id])}
                    onChange={() => handleToggleChecklist(item.id)}
                  />
                  <span>
                    <strong>{item.title}</strong>
                    <br />
                    <span className="chs-wbsd-muted">{item.detail}</span>
                  </span>
                </label>
              ))}

              <h3 style={{ marginTop: '1rem' }}>Saved Watchlist Sites ({savedState.watchlistSiteIds.length})</h3>
              {savedState.watchlistSiteIds.length === 0 ? (
                <p className="chs-wbsd-muted">No sites pinned yet. Use &ldquo;Save to Watchlist&rdquo; on any waterbody.</p>
              ) : (
                <ul>
                  {savedState.watchlistSiteIds.map((id) => {
                    const s = WATERBODY_SITES.find((site) => site.id === id);
                    return <li key={id}>{s ? `${s.name} (${s.jurisdiction})` : id}</li>;
                  })}
                </ul>
              )}
            </div>

            <div className="chs-wbsd-card">
              <h2 style={{ marginTop: 0 }}>Safety Governance Glossary</h2>
              {GLOSSARY_TERMS.map((g) => (
                <div key={g.term} className="chs-wbsd-notice-card">
                  <strong>{g.term}</strong>
                  <p className="chs-wbsd-muted" style={{ margin: '0.3rem 0 0' }}>{g.meaning}</p>
                </div>
              ))}

              {isModerator && (
                <div style={{ marginTop: '1rem' }}>
                  <h3>Moderator / Admin Verification Queue</h3>
                  <label className="chs-wbsd-field" style={{ marginBottom: '0.5rem' }}>
                    Moderation Reason
                    <input
                      className="chs-wbsd-input"
                      value={modReason}
                      onChange={(e) => setModReason(e.target.value)}
                      placeholder="Enter verification rationale"
                    />
                  </label>
                  {pendingNotices.map((n) => (
                    <div key={n.id} className="chs-wbsd-notice-card">
                      <strong>Notice: {n.title}</strong> ({n.verificationStatus})
                      <div className="chs-wbsd-badge-row" style={{ marginTop: '0.4rem' }}>
                        <button type="button" className="chs-wbsd-btn chs-wbsd-btn-primary" onClick={() => handleModerate('notice', n.id, 'verified')}>
                          Verify Notice
                        </button>
                        <button type="button" className="chs-wbsd-btn" onClick={() => handleModerate('notice', n.id, 'rejected')}>
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                  {pendingObservations.map((o) => (
                    <div key={o.id} className="chs-wbsd-notice-card">
                      <strong>Observation: {o.coarseZone}</strong> — {o.note}
                      <div className="chs-wbsd-badge-row" style={{ marginTop: '0.4rem' }}>
                        <button type="button" className="chs-wbsd-btn chs-wbsd-btn-primary" onClick={() => handleModerate('observation', o.id, 'approved')}>
                          Approve (Non-Official)
                        </button>
                        <button type="button" className="chs-wbsd-btn" onClick={() => handleModerate('observation', o.id, 'rejected')}>
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
