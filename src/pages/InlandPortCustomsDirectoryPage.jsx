import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  CheckSquare,
  Download,
  ExternalLink,
  FileWarning,
  Globe,
  Info,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  UserX,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { useLanguage } from '../context/LanguageContext';
import {
  DATA_PROVENANCE_METADATA,
  DOCUMENT_CHECKLIST_BY_CATEGORY,
  DOCUMENTATION_STAGES,
  FACILITY_TYPES,
  INLAND_PORT_JURISDICTIONS,
  NOTICE_TYPES,
  PRIVATE_AGENT_SEPARATION_INFO,
  SERVICE_CATEGORIES,
  TRADE_TERMINOLOGY_GLOSSARY,
} from '../data/inlandPortCustomsData.js';
import {
  assessSourceFreshness,
  buildEnquiryPreparationTemplate,
  buildPrintableChecklistText,
  detectConfidentialTradeOrPII,
  filterFacilities,
  filterNotices,
  findOverlappingJurisdictions,
  loadInlandPortDirectorySnapshot,
  redactTradeAndPII,
  validateEnquiryDraft,
} from '../services/inlandPortCustomsService.js';
import './InlandPortCustomsDirectoryPage.css';

const LIFECYCLE_LABELS = Object.freeze({
  active: 'Current reference',
  amended: 'Amended',
  'staged-partial': 'Staged rollout (partial active)',
  upcoming: 'Upcoming effective date',
  superseded: 'Superseded — do not rely as current',
  expired: 'Expired',
  unknown: 'Effective date unavailable',
  'invalid-date': 'Date needs review',
  invalid: 'Record invalid',
});

const INITIAL_DRAFT = Object.freeze({
  jurisdictionId: '',
  serviceCategory: 'import-clearance',
  subject: '',
  noticeReference: '',
  question: '',
});

const GLOSSARY_LANGS = Object.freeze([
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
]);

export default function InlandPortCustomsDirectoryPage({
  sourceFetcher = null,
  initialAsOf = '2026-12-26',
} = {}) {
  const { t, language } = useLanguage();
  const copy = useCallback((key, fallback) => t(`inlandPortCustoms.${key}`, fallback), [t]);

  const [snapshot, setSnapshot] = useState({
    status: 'loading',
    errorMessage: null,
    recoveryGuidance: null,
    facilities: [],
    notices: [],
    sources: [],
    flags: { brokenLinks: [], unavailableSources: [], supersededNotices: [], staleNotices: [] },
  });

  // Directory filters
  const [facilityQuery, setFacilityQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [facilityTypeFilter, setFacilityTypeFilter] = useState('all');
  const [includeOverlapping, setIncludeOverlapping] = useState(true);

  // Notice tracker filters
  const [noticeQuery, setNoticeQuery] = useState('');
  const [noticeTypeFilter, setNoticeTypeFilter] = useState('all');
  const [noticeStatusFilter, setNoticeStatusFilter] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [asOfDate, setAsOfDate] = useState(initialAsOf);

  // Checklists & printable output
  const [checklistCategory, setChecklistCategory] = useState('import-clearance');
  const [checkedItems, setCheckedItems] = useState({});
  const [printPreviewText, setPrintPreviewText] = useState('');

  // Multilingual glossary
  const defaultGlossaryLang = ['en', 'hi', 'bn', 'ta'].includes(language) ? language : 'en';
  const [glossaryLang, setGlossaryLang] = useState(defaultGlossaryLang);
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Enquiry template
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [formErrors, setFormErrors] = useState([]);
  const [summaryText, setSummaryText] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadSnapshot = useCallback(async () => {
    setSnapshot((current) => ({ ...current, status: 'loading', errorMessage: null }));
    const next = await loadInlandPortDirectorySnapshot({ fetcher: sourceFetcher, asOf: asOfDate });
    setSnapshot(next);
  }, [sourceFetcher, asOfDate]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      const next = await loadInlandPortDirectorySnapshot({ fetcher: sourceFetcher, asOf: asOfDate });
      if (active) setSnapshot(next);
    };
    run();
    return () => {
      active = false;
    };
  }, [sourceFetcher, asOfDate]);

  const overlappingJurisdictions = useMemo(
    () => findOverlappingJurisdictions(jurisdictionFilter),
    [jurisdictionFilter]
  );

  const filteredFacilities = useMemo(
    () => filterFacilities({
      query: facilityQuery,
      jurisdictionId: jurisdictionFilter,
      facilityType: facilityTypeFilter,
      includeOverlapping,
      facilities: snapshot.facilities,
    }),
    [facilityQuery, jurisdictionFilter, facilityTypeFilter, includeOverlapping, snapshot.facilities]
  );

  const filteredNotices = useMemo(
    () => filterNotices({
      query: noticeQuery,
      jurisdictionId: jurisdictionFilter,
      noticeType: noticeTypeFilter,
      status: noticeStatusFilter,
      flaggedOnly,
      includeOverlapping,
      asOf: asOfDate,
      notices: snapshot.notices,
    }),
    [
      noticeQuery,
      jurisdictionFilter,
      noticeTypeFilter,
      noticeStatusFilter,
      flaggedOnly,
      includeOverlapping,
      asOfDate,
      snapshot.notices,
    ]
  );

  const filteredGlossary = useMemo(() => {
    const needle = glossaryQuery.trim().toLowerCase();
    if (!needle) return TRADE_TERMINOLOGY_GLOSSARY;
    return TRADE_TERMINOLOGY_GLOSSARY.filter((entry) => [
      entry.acronym,
      entry.en.term,
      entry.en.explanation,
      entry[glossaryLang]?.term,
      entry[glossaryLang]?.explanation,
    ].some((value) => String(value || '').toLowerCase().includes(needle)));
  }, [glossaryQuery, glossaryLang]);

  const checklistItems = DOCUMENT_CHECKLIST_BY_CATEGORY[checklistCategory] || [];

  const liveDraftCheck = useMemo(() => {
    if (!draft.subject && !draft.question && !draft.noticeReference) return { detected: false, matchedTypes: [] };
    return detectConfidentialTradeOrPII(`${draft.subject} ${draft.question} ${draft.noticeReference}`);
  }, [draft.subject, draft.question, draft.noticeReference]);

  const resetDirectoryFilters = () => {
    setFacilityQuery('');
    setJurisdictionFilter('all');
    setFacilityTypeFilter('all');
    setIncludeOverlapping(true);
    setNoticeQuery('');
    setNoticeTypeFilter('all');
    setNoticeStatusFilter('all');
    setFlaggedOnly(false);
  };

  const toggleChecklistItem = (id) => {
    setCheckedItems((prev) => ({ ...prev, [id]: !prev[id] }));
    setSummaryText('');
  };

  const handleGenerateChecklistText = () => {
    const text = buildPrintableChecklistText({
      serviceCategory: checklistCategory,
      jurisdictionId: jurisdictionFilter === 'all' ? 'india-central' : jurisdictionFilter,
      checkedMap: checkedItems,
      asOf: asOfDate,
    });
    setPrintPreviewText(text);
  };

  const handlePrint = () => {
    handleGenerateChecklistText();
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleUpdateDraft = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    setSummaryText('');
    setFeedback('');
  };

  const handlePrepareEnquiry = (event) => {
    event.preventDefault();
    const validation = validateEnquiryDraft(draft);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      setSummaryText('');
      setFeedback('');
      return;
    }
    const items = (DOCUMENT_CHECKLIST_BY_CATEGORY[draft.serviceCategory] || []).map((item) => ({
      ...item,
      checked: Boolean(checkedItems[item.id]),
    }));
    const result = buildEnquiryPreparationTemplate({ ...draft, checklist: items }, asOfDate);
    setFormErrors(result.errors);
    setSummaryText(result.ok ? result.text : '');
    setFeedback(result.ok ? copy('summaryReady', 'Draft enquiry template ready for your review. Nothing was sent.') : '');
  };

  const downloadTextFile = (content, filename) => {
    if (!content) return;
    const safe = redactTradeAndPII(content);
    const blob = new Blob([safe], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const renderStateBanner = () => {
    if (snapshot.status === 'loading') {
      return (
        <div className="ipcd__state-banner ipcd__state-banner--loading" role="status" aria-live="polite">
          <RefreshCw size={18} aria-hidden="true" className="ipcd__spin" />
          <p>{copy('loading', 'Loading inland port customs directory and notice status…')}</p>
        </div>
      );
    }

    if (snapshot.status === 'error') {
      return (
        <div className="ipcd__state-banner ipcd__state-banner--error" role="alert">
          <AlertTriangle size={20} aria-hidden="true" />
          <div>
            <strong>{copy('errorTitle', 'Unable to load directory data.')}</strong>
            <p>{snapshot.errorMessage}</p>
            <p>{snapshot.recoveryGuidance}</p>
            <button type="button" className="ipcd__btn" onClick={loadSnapshot}>
              <RefreshCw size={15} aria-hidden="true" /> Retry loading
            </button>
          </div>
        </div>
      );
    }

    if (snapshot.status === 'unavailable-source') {
      return (
        <div className="ipcd__state-banner ipcd__state-banner--warning" role="alert">
          <FileWarning size={20} aria-hidden="true" />
          <div>
            <strong>{copy('unavailableTitle', 'Official notice source feed is temporarily unavailable.')}</strong>
            <p>{snapshot.errorMessage} {snapshot.recoveryGuidance}</p>
            <div className="ipcd__inline-links">
              <a href="https://www.cbic.gov.in/" target="_blank" rel="noopener noreferrer">
                Open CBIC Portal <ExternalLink size={13} aria-hidden="true" />
              </a>
              <a href="https://www.icegate.gov.in/" target="_blank" rel="noopener noreferrer">
                Open ICEGATE Portal <ExternalLink size={13} aria-hidden="true" />
              </a>
              <button type="button" className="ipcd__btn" onClick={loadSnapshot}>
                <RefreshCw size={15} aria-hidden="true" /> Retry
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (snapshot.status === 'stale') {
      return (
        <div className="ipcd__state-banner ipcd__state-banner--warning" role="status" aria-live="polite">
          <Info size={20} aria-hidden="true" />
          <div>
            <strong>{copy('staleTitle', 'Stale-data warning: some sources are past their 90-day review window.')}</strong>
            <p>
              {snapshot.recoveryGuidance}{' '}
              ({snapshot.flags.brokenLinks.length} broken link flag(s), {snapshot.flags.unavailableSources.length} unavailable source flag(s), {snapshot.flags.supersededNotices.length} superseded notice(s), {snapshot.flags.staleNotices.length} review-due notice(s).)
            </p>
          </div>
        </div>
      );
    }

    if (snapshot.status === 'empty') {
      return (
        <div className="ipcd__state-banner ipcd__state-banner--loading" role="status" aria-live="polite">
          <Info size={18} aria-hidden="true" />
          <p>{snapshot.recoveryGuidance}</p>
        </div>
      );
    }

    return null;
  };

  return (
    <main className="ipcd" aria-label={copy('title', 'Inland Port Customs Facilitation Service Directory and Notice Tracker')}>
      <div className="ipcd__container">
        <StandardPageHeader
          eyebrow={copy('eyebrow', 'Customs facilitation & notice tracker')}
          eyebrowIcon={<Landmark size={15} aria-hidden="true" />}
          title={copy('title', 'Inland Port Customs Facilitation Service Directory and Notice Tracker')}
          subtitle={copy('subtitle', 'A public guide for small traders to locate official inland port facilitation desks, verify published customs notices and amendments, check terminology in multiple languages, and prepare non-confidential enquiries.')}
          badgeText={copy('badge', 'Official sources · No legal/tax advice · No shipment IDs')}
          badgeType="accent"
        />

        {/* Quick-jump navigation for keyboard and mobile users */}
        <nav className="ipcd__jump-nav" aria-label="Page sections">
          <a href="#ipcd-facilities">Ports &amp; TSKs</a>
          <a href="#ipcd-brokers">Authority vs. Agents</a>
          <a href="#ipcd-notices">Notice Tracker</a>
          <a href="#ipcd-stages">Documentation Stages</a>
          <a href="#ipcd-checklists">Checklists &amp; Print</a>
          <a href="#ipcd-glossary">Glossary</a>
          <a href="#ipcd-enquiry">Enquiry Template</a>
          <a href="#ipcd-provenance">Provenance</a>
        </nav>

        {/* Non-advice & privacy warning */}
        <div className="ipcd__alert-box" role="note">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>{copy('disclaimerHeading', 'Public guidance only — not legal or tax advice')}</strong>
            <p>{DATA_PROVENANCE_METADATA.nonAdviceNotice}</p>
            <p>{DATA_PROVENANCE_METADATA.privacyBoundary}</p>
          </div>
        </div>

        {/* Source freshness & editorial review status strip */}
        <section className="ipcd__meta-strip" aria-label="Guidance freshness and editorial review status">
          <div>
            <span className="ipcd__meta-label">Review status</span>
            <span className="ipcd__pill ipcd__pill--ok">{DATA_PROVENANCE_METADATA.reviewStatus}</span>
          </div>
          <div>
            <span className="ipcd__meta-label">Last verified</span>
            <strong>{DATA_PROVENANCE_METADATA.lastVerifiedAt}</strong>
          </div>
          <div>
            <span className="ipcd__meta-label">Review cadence</span>
            <span>Every {DATA_PROVENANCE_METADATA.reviewCadenceDays} days</span>
          </div>
          <div>
            <span className="ipcd__meta-label">Schema</span>
            <span>{DATA_PROVENANCE_METADATA.schemaVersion}</span>
          </div>
        </section>

        {renderStateBanner()}

        {/* Section 1: Inland Port & Facilitation Centre Directory */}
        <section id="ipcd-facilities" className="ipcd__section" aria-labelledby="ipcd-facilities-heading">
          <div className="ipcd__section-head">
            <div>
              <h2 id="ipcd-facilities-heading">
                <Building2 size={20} aria-hidden="true" /> {copy('facilitiesHeading', 'Official Inland Ports & Facilitation Centres')}
              </h2>
              <p>
                Indexed by customs jurisdiction. Local counter hours and phone numbers are never invented here — unverified fields explicitly direct you to the issuing portal.
              </p>
            </div>
            <button type="button" className="ipcd__btn ipcd__btn--ghost" onClick={resetDirectoryFilters}>
              <RotateCcw size={15} aria-hidden="true" /> Reset filters
            </button>
          </div>

          <div className="ipcd__filters">
            <label>
              <span>Search ports or service scope</span>
              <span className="ipcd__search-wrap">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={facilityQuery}
                  onChange={(e) => setFacilityQuery(e.target.value)}
                  placeholder="e.g. Tughlakabad, TSK, Whitefield, ICEGATE"
                />
              </span>
            </label>
            <label>
              <span>Jurisdiction</span>
              <select value={jurisdictionFilter} onChange={(e) => setJurisdictionFilter(e.target.value)}>
                <option value="all">All jurisdictions</option>
                {INLAND_PORT_JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>{j.name}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Facility type</span>
              <select value={facilityTypeFilter} onChange={(e) => setFacilityTypeFilter(e.target.value)}>
                <option value="all">All facility types</option>
                {FACILITY_TYPES.map((ft) => (
                  <option key={ft.id} value={ft.id}>{ft.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="ipcd__checkbox-inline">
            <input
              type="checkbox"
              checked={includeOverlapping}
              onChange={(e) => setIncludeOverlapping(e.target.checked)}
            />
            <span>Include overlapping jurisdictions (recommended for border corridors and central notices)</span>
          </label>

          {overlappingJurisdictions.length > 0 && (
            <div className="ipcd__overlap-note" role="note">
              <Info size={16} aria-hidden="true" />
              <span>
                <strong>Overlapping jurisdiction notice:</strong> Entries may interact with{' '}
                {overlappingJurisdictions.map((o) => o.name).join(', ')}. Confirm the exact ICEGATE location code on your published notice.
              </span>
            </div>
          )}

          {filteredFacilities.length === 0 ? (
            <div className="ipcd__empty" role="status">
              <p>No inland port or facilitation centres match the current filters.</p>
              <button type="button" className="ipcd__btn" onClick={resetDirectoryFilters}>
                Reset filters
              </button>
            </div>
          ) : (
            <div className="ipcd__card-grid">
              {filteredFacilities.map((facility) => {
                const freshness = assessSourceFreshness(facility.lastVerifiedAt, asOfDate);
                return (
                  <article key={facility.id} className="ipcd__card">
                    <div className="ipcd__card-top">
                      <span className="ipcd__pill ipcd__pill--authority">Official Authority / Portal</span>
                      <span className="ipcd__pill ipcd__pill--neutral">{facility.facilityType.toUpperCase()}</span>
                      <span className={`ipcd__pill ${freshness.needsReview ? 'ipcd__pill--warn' : 'ipcd__pill--ok'}`}>
                        {freshness.state === 'stale' ? 'Stale — review due' : freshness.state === 'due-soon' ? 'Review due soon' : 'Verified window'}
                      </span>
                    </div>
                    <h3>{facility.name}</h3>
                    <p className="ipcd__muted">
                      <strong>Jurisdiction:</strong> {facility.jurisdiction} · <strong>Zone:</strong> {facility.customsZone}
                    </p>
                    <ul className="ipcd__list">
                      {facility.serviceScope.map((scope) => (
                        <li key={scope}>{scope}</li>
                      ))}
                    </ul>
                    <dl className="ipcd__dl">
                      <div>
                        <dt>Operating hours</dt>
                        <dd>{facility.operatingHours || facility.operatingHoursNote}</dd>
                      </div>
                      <div>
                        <dt>Official contact</dt>
                        <dd>{facility.contactPhone || facility.contactEmail || facility.contactNote}</dd>
                      </div>
                      <div>
                        <dt>Last verified</dt>
                        <dd>{facility.lastVerifiedAt} ({facility.reviewStatus})</dd>
                      </div>
                    </dl>
                    {facility.overlappingJurisdictionIds?.length > 0 && (
                      <p className="ipcd__overlap-chip">
                        Overlaps with: {facility.overlappingJurisdictionIds.join(', ')}
                      </p>
                    )}
                    <a href={facility.officialSourceUrl} target="_blank" rel="noopener noreferrer" className="ipcd__link">
                      Open official portal <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Strict Separation of Private Clearing Agents */}
        <section id="ipcd-brokers" className="ipcd__section ipcd__section--separate" aria-labelledby="ipcd-brokers-heading">
          <h2 id="ipcd-brokers-heading">
            <UserX size={20} aria-hidden="true" /> {PRIVATE_AGENT_SEPARATION_INFO.heading}
          </h2>
          <p className="ipcd__boundary-statement">{PRIVATE_AGENT_SEPARATION_INFO.boundaryStatement}</p>
          <ul className="ipcd__list">
            {PRIVATE_AGENT_SEPARATION_INFO.warningItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="ipcd__inline-links">
            {PRIVATE_AGENT_SEPARATION_INFO.officialVerificationLinks.map((lnk) => (
              <a key={lnk.url} href={lnk.url} target="_blank" rel="noopener noreferrer" className="ipcd__link">
                {lnk.label} ({lnk.authority}) <ExternalLink size={14} aria-hidden="true" />
              </a>
            ))}
          </div>
        </section>

        {/* Section 3: Notice Tracker, Amendments, Staged Effective Dates & Broken Link Flags */}
        <section id="ipcd-notices" className="ipcd__section" aria-labelledby="ipcd-notices-heading">
          <h2 id="ipcd-notices-heading">
            <FileWarning size={20} aria-hidden="true" /> {copy('noticesHeading', 'Customs Circulars & Local Public Notice Tracker')}
          </h2>
          <p>
            Tracks publication dates, effective dates, staged rollout milestones, amendments, superseded records, broken circular links, and unavailable sources. Illustrative tracker entries are explicitly marked so no fake government rules are presented as active law.
          </p>

          <div className="ipcd__filters">
            <label>
              <span>Search notices</span>
              <input
                type="search"
                value={noticeQuery}
                onChange={(e) => setNoticeQuery(e.target.value)}
                placeholder="e.g. Turant, DGFT, staged, broken, superseded"
              />
            </label>
            <label>
              <span>Notice type</span>
              <select value={noticeTypeFilter} onChange={(e) => setNoticeTypeFilter(e.target.value)}>
                <option value="all">All notice types</option>
                {NOTICE_TYPES.map((nt) => (
                  <option key={nt.id} value={nt.id}>{nt.label}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Lifecycle status</span>
              <select value={noticeStatusFilter} onChange={(e) => setNoticeStatusFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="active">Current reference</option>
                <option value="amended">Amended</option>
                <option value="staged-partial">Staged rollout (partial)</option>
                <option value="upcoming">Upcoming</option>
                <option value="superseded">Superseded</option>
                <option value="unknown">Effective date unavailable</option>
              </select>
            </label>
            <label>
              <span>Evaluate dates as of</span>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value || initialAsOf)}
              />
            </label>
          </div>

          <label className="ipcd__checkbox-inline">
            <input
              type="checkbox"
              checked={flaggedOnly}
              onChange={(e) => setFlaggedOnly(e.target.checked)}
            />
            <span>Show flagged items only (broken links, unavailable sources, superseded, or stale)</span>
          </label>

          {filteredNotices.length === 0 ? (
            <div className="ipcd__empty" role="status">
              <p>No circulars or notices match these filters.</p>
              <button type="button" className="ipcd__btn" onClick={resetDirectoryFilters}>
                Reset filters
              </button>
            </div>
          ) : (
            <div className="ipcd__notice-list">
              {filteredNotices.map((notice) => (
                <article
                  key={notice.id}
                  className={`ipcd__notice-card ${notice.linkHealth.isFlagged || notice.lifecycle.status === 'superseded' ? 'ipcd__notice-card--flagged' : ''}`}
                >
                  <div className="ipcd__card-top">
                    <span className="ipcd__pill ipcd__pill--neutral">{notice.referenceCode}</span>
                    <span className={`ipcd__pill ${notice.lifecycle.status === 'superseded' ? 'ipcd__pill--danger' : notice.lifecycle.status === 'staged-partial' || notice.lifecycle.status === 'upcoming' ? 'ipcd__pill--warn' : 'ipcd__pill--ok'}`}>
                      {LIFECYCLE_LABELS[notice.lifecycle.status] || notice.lifecycle.status}
                    </span>
                    {notice.linkHealth.state === 'broken' && (
                      <span className="ipcd__pill ipcd__pill--danger">Broken link flagged</span>
                    )}
                    {notice.linkHealth.state === 'unavailable' && (
                      <span className="ipcd__pill ipcd__pill--warn">Source unavailable</span>
                    )}
                    {notice.freshness.needsReview && (
                      <span className="ipcd__pill ipcd__pill--warn">Review overdue</span>
                    )}
                    {notice.isIllustrativeTrackerEntry && (
                      <span className="ipcd__pill ipcd__pill--demo">Illustrative tracker entry</span>
                    )}
                  </div>

                  <h3>{notice.title}</h3>
                  <p>{notice.summary}</p>
                  <p className="ipcd__muted">
                    <strong>Issuing authority:</strong> {notice.issuingAuthority} · <strong>Jurisdiction:</strong> {notice.jurisdiction}
                  </p>
                  <dl className="ipcd__dl ipcd__dl--compact">
                    <div>
                      <dt>Published</dt>
                      <dd>{notice.publicationDate || 'Not stated'}</dd>
                    </div>
                    <div>
                      <dt>Effective</dt>
                      <dd>{notice.effectiveDate || 'Not stated'}</dd>
                    </div>
                    <div>
                      <dt>Amended</dt>
                      <dd>{notice.amendedAt || 'None recorded'}</dd>
                    </div>
                    <div>
                      <dt>Last verified</dt>
                      <dd>{notice.lastVerifiedAt}</dd>
                    </div>
                  </dl>

                  <p className="ipcd__status-line">
                    <strong>Lifecycle status:</strong> {notice.lifecycle.message}
                  </p>

                  {notice.stagedEffectiveDates?.length > 0 && (
                    <div className="ipcd__stage-box">
                      <strong>Staged effective dates (evaluated as of {asOfDate}):</strong>
                      <ul>
                        {notice.stagedEffectiveDates.map((stage) => {
                          const isActive = notice.lifecycle.activeStages.some((s) => s.stageId === stage.stageId);
                          return (
                            <li key={stage.stageId}>
                              <span className={`ipcd__pill ${isActive ? 'ipcd__pill--ok' : 'ipcd__pill--warn'}`}>
                                {isActive ? 'Effective' : 'Upcoming'}
                              </span>{' '}
                              <strong>{stage.effectiveDate}:</strong> {stage.label} — {stage.scope}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {notice.amendmentHistory?.length > 0 && (
                    <details className="ipcd__details">
                      <summary>Amendment &amp; verification history ({notice.amendmentHistory.length})</summary>
                      <ul>
                        {notice.amendmentHistory.map((item) => (
                          <li key={`${notice.id}-v${item.version}`}>
                            v{item.version} ({item.date}): {item.note}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="ipcd__inline-links">
                    {notice.linkHealth.isFlagged ? (
                      <>
                        <span className="ipcd__warning-inline">{notice.linkHealth.message}</span>
                        <a href={notice.linkHealth.recoveryUrl} target="_blank" rel="noopener noreferrer" className="ipcd__link">
                          Open issuing portal archive <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      </>
                    ) : (
                      <a href={notice.officialSourceUrl} target="_blank" rel="noopener noreferrer" className="ipcd__link">
                        Open official source <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Common Documentation Stages */}
        <section id="ipcd-stages" className="ipcd__section" aria-labelledby="ipcd-stages-heading">
          <h2 id="ipcd-stages-heading">
            <BookOpen size={20} aria-hidden="true" /> {copy('stagesHeading', 'Common Documentation Stages (Plain-Language Overview)')}
          </h2>
          <p>These stages describe general published workflows without providing legal, classification, valuation, or tax advice.</p>
          <ol className="ipcd__stages">
            {DOCUMENTATION_STAGES.map((stage) => (
              <li key={stage.id} className="ipcd__stage-item">
                <h3>{stage.title}</h3>
                <p>{stage.plainLanguage}</p>
                <p className="ipcd__muted">{stage.disclaimer}</p>
                <a href={stage.officialUrl} target="_blank" rel="noopener noreferrer" className="ipcd__link">
                  Verify on official portal <ExternalLink size={14} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
        </section>

        {/* Section 5: Checklists & Printable Contact/Document View */}
        <section id="ipcd-checklists" className="ipcd__section" aria-labelledby="ipcd-checklists-heading">
          <div className="ipcd__section-head">
            <div>
              <h2 id="ipcd-checklists-heading">
                <CheckSquare size={20} aria-hidden="true" /> {copy('checklistsHeading', 'Service Category & Document Preparation Checklists')}
              </h2>
              <p>Keep progress in your current browser session and print a clean contact &amp; document checklist without shipment identifiers.</p>
            </div>
            <div className="ipcd__inline-links">
              <button type="button" className="ipcd__btn" onClick={handlePrint}>
                <Printer size={15} aria-hidden="true" /> Print contact &amp; document checklist
              </button>
              <button type="button" className="ipcd__btn ipcd__btn--ghost" onClick={handleGenerateChecklistText}>
                Preview text checklist
              </button>
            </div>
          </div>

          <label className="ipcd__category-select">
            <span>Select published service category</span>
            <select value={checklistCategory} onChange={(e) => setChecklistCategory(e.target.value)}>
              {SERVICE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>{cat.label}</option>
              ))}
            </select>
          </label>

          <fieldset className="ipcd__checklist-box">
            <legend>Preparation items for {SERVICE_CATEGORIES.find((c) => c.id === checklistCategory)?.label}</legend>
            {checklistItems.map((item) => (
              <label key={item.id} className="ipcd__checklist-item">
                <input
                  type="checkbox"
                  checked={Boolean(checkedItems[item.id])}
                  onChange={() => toggleChecklistItem(item.id)}
                />
                <span>
                  {item.label} {item.required ? <strong>(Core step)</strong> : <em>(Optional)</em>}
                </span>
              </label>
            ))}
          </fieldset>

          {printPreviewText && (
            <div className="ipcd__preview-box">
              <label htmlFor="ipcd-print-preview">Printable checklist preview (redacted &amp; offline-friendly)</label>
              <textarea id="ipcd-print-preview" readOnly rows={8} value={printPreviewText} />
              <button
                type="button"
                className="ipcd__btn"
                onClick={() => downloadTextFile(printPreviewText, 'inland-port-customs-checklist.txt')}
              >
                <Download size={15} aria-hidden="true" /> Download checklist (.txt)
              </button>
            </div>
          )}
        </section>

        {/* Section 6: Accessible Multilingual Trade Terminology Glossary */}
        <section id="ipcd-glossary" className="ipcd__section" aria-labelledby="ipcd-glossary-heading">
          <h2 id="ipcd-glossary-heading">
            <Globe size={20} aria-hidden="true" /> {copy('glossaryHeading', 'Multilingual Trade Terminology Glossary')}
          </h2>
          <p>Plain-language explanations of common inland port and customs terms in English, Hindi, Bengali, and Tamil.</p>

          <div className="ipcd__filters">
            <label>
              <span>Search terms</span>
              <input
                type="search"
                value={glossaryQuery}
                onChange={(e) => setGlossaryQuery(e.target.value)}
                placeholder="e.g. ICD, TSK, BoE, IEC, HSN"
              />
            </label>
            <label>
              <span>Glossary language</span>
              <select value={glossaryLang} onChange={(e) => setGlossaryLang(e.target.value)}>
                {GLOSSARY_LANGS.map((lang) => (
                  <option key={lang.code} value={lang.code}>{lang.label}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="ipcd__card-grid">
            {filteredGlossary.map((entry) => {
              const localized = entry[glossaryLang] || entry.en;
              return (
                <article key={entry.id} className="ipcd__card">
                  <div className="ipcd__card-top">
                    <span className="ipcd__pill ipcd__pill--accent">{entry.acronym}</span>
                    {glossaryLang !== 'en' && <span className="ipcd__muted">{entry.en.term}</span>}
                  </div>
                  <h3>{localized.term}</h3>
                  <p>{localized.explanation}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 7: Structured Enquiry Preparation Template */}
        <section id="ipcd-enquiry" className="ipcd__section" aria-labelledby="ipcd-enquiry-heading">
          <h2 id="ipcd-enquiry-heading">{copy('enquiryHeading', 'Structured Enquiry Preparation Template')}</h2>
          <p>
            Draft a neutral, non-confidential procedural enquiry to carry to an official helpdesk or email channel. Nothing is submitted or stored on any server. Do <strong>not</strong> enter Bill of Entry, Shipping Bill, container IDs, GSTIN, IEC, invoices, or passwords.
          </p>

          {liveDraftCheck.detected && (
            <div className="ipcd__alert-box ipcd__alert-box--danger" role="alert">
              <ShieldAlert size={18} aria-hidden="true" />
              <p>
                Sensitive personal or shipment identifier detected ({liveDraftCheck.matchedTypes.join(', ')}). Remove it before preparing or downloading your draft.
              </p>
            </div>
          )}

          <form onSubmit={handlePrepareEnquiry} className="ipcd__form" noValidate>
            <div className="ipcd__form-grid">
              <label>
                <span>Jurisdiction *</span>
                <select
                  value={draft.jurisdictionId}
                  onChange={(e) => handleUpdateDraft('jurisdictionId', e.target.value)}
                >
                  <option value="">Select jurisdiction…</option>
                  {INLAND_PORT_JURISDICTIONS.map((j) => (
                    <option key={j.id} value={j.id}>{j.name}</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Service category *</span>
                <select
                  value={draft.serviceCategory}
                  onChange={(e) => handleUpdateDraft('serviceCategory', e.target.value)}
                >
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="ipcd__form-grid">
              <label>
                <span>Short factual subject *</span>
                <input
                  type="text"
                  value={draft.subject}
                  onChange={(e) => handleUpdateDraft('subject', e.target.value)}
                  placeholder="e.g. Confirm active TSK verification counter timings"
                />
              </label>
              <label>
                <span>Notice / Circular reference (optional)</span>
                <input
                  type="text"
                  value={draft.noticeReference}
                  onChange={(e) => handleUpdateDraft('noticeReference', e.target.value)}
                  placeholder="e.g. CBIC Turant Customs Reference"
                />
              </label>
            </div>

            <label>
              <span>General procedural question * (no shipment IDs or confidential documents)</span>
              <textarea
                rows={4}
                value={draft.question}
                onChange={(e) => handleUpdateDraft('question', e.target.value)}
                placeholder="Describe what published notice, counter timing, or document checklist detail you want to verify."
              />
            </label>

            {formErrors.length > 0 && (
              <div className="ipcd__alert-box ipcd__alert-box--danger" role="alert">
                <ul>
                  {formErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ipcd__inline-links">
              <button type="submit" className="ipcd__btn ipcd__btn--primary">
                Prepare enquiry draft
              </button>
              <button
                type="button"
                className="ipcd__btn ipcd__btn--ghost"
                onClick={() => {
                  setDraft(INITIAL_DRAFT);
                  setFormErrors([]);
                  setSummaryText('');
                  setFeedback('');
                }}
              >
                Clear draft
              </button>
            </div>
          </form>

          {feedback && <p className="ipcd__feedback" role="status" aria-live="polite">{feedback}</p>}

          {summaryText && (
            <div className="ipcd__preview-box">
              <label htmlFor="ipcd-enquiry-summary">Editable unsent enquiry draft (dated source citations included)</label>
              <textarea
                id="ipcd-enquiry-summary"
                rows={12}
                value={summaryText}
                onChange={(e) => setSummaryText(e.target.value)}
              />
              <div className="ipcd__inline-links">
                <button
                  type="button"
                  className="ipcd__btn"
                  onClick={() => downloadTextFile(summaryText, 'customs-enquiry-preparation-draft.txt')}
                >
                  <Download size={15} aria-hidden="true" /> Download redacted draft (.txt)
                </button>
                <button type="button" className="ipcd__btn ipcd__btn--ghost" onClick={handlePrint}>
                  <Printer size={15} aria-hidden="true" /> Print draft
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Section 8: Data Provenance, Editorial Review & Sources */}
        <section id="ipcd-provenance" className="ipcd__section" aria-labelledby="ipcd-provenance-heading">
          <h2 id="ipcd-provenance-heading">{copy('provenanceHeading', 'Data Provenance, Editorial Review & Maintenance')}</h2>
          <p>{DATA_PROVENANCE_METADATA.verificationPolicy}</p>
          <p className="ipcd__muted">
            <strong>Editorial owner:</strong> {DATA_PROVENANCE_METADATA.editorialOwner} · <strong>Last verified:</strong> {DATA_PROVENANCE_METADATA.lastVerifiedAt} · <strong>Review cycle:</strong> every {DATA_PROVENANCE_METADATA.reviewCadenceDays} days.
          </p>
          <div className="ipcd__card-grid">
            {snapshot.sources.map((src) => {
              const freshness = assessSourceFreshness(src.lastVerifiedAt, asOfDate);
              return (
                <article key={src.id} className="ipcd__card">
                  <div className="ipcd__card-top">
                    <span className={`ipcd__pill ${freshness.needsReview ? 'ipcd__pill--warn' : 'ipcd__pill--ok'}`}>
                      {freshness.state === 'stale' ? 'Stale' : 'Current review'}
                    </span>
                    <span className="ipcd__pill ipcd__pill--neutral">{src.reviewStatus}</span>
                  </div>
                  <h3>{src.title}</h3>
                  <p className="ipcd__muted">{src.issuingAuthority}</p>
                  <p>{src.summary}</p>
                  <p className="ipcd__muted">
                    Jurisdiction: {src.jurisdiction} · Published: {src.publicationDate || 'Not stated'} · Effective: {src.effectiveDate || 'Not stated'} · Verified: {src.lastVerifiedAt}
                  </p>
                  <a href={src.canonicalUrl} target="_blank" rel="noopener noreferrer" className="ipcd__link">
                    Open official source <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
