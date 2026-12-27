import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { SUPPORTED_LANGUAGES } from '../../utils/languagePreference';
import { getServiceFallbackStatus } from '../../utils/translationCoverage';
import { safeHttpUrl } from '../../utils/safeContent';
import { buildLetterPrintHtml } from '../../utils/printHtml';
import {
  BOARD_SERVICES,
  BOARD_NOTICES,
  BOARD_GAP_AGGREGATES,
  CONTEXTUAL_TERMINOLOGY,
  FIXTURE_REFERENCE_NOW,
} from './__fixtures__/waterTankerBoardFixtures.js';
import {
  JOURNEY_STAGES,
  PROGRESS_STATUSES,
  REPORT_CATEGORIES,
  buildAuditableCorrectionLedger,
  buildBoardSnapshot,
  buildPrintableSummaryText,
  buildServiceGapSummary,
  createInitialPrivateProgress,
  exportPrivateDraftJson,
  importPrivateDraftJson,
  maskLocationText,
  scanSensitiveWaterInput,
} from './waterTankerModel.js';
import { getBoardLocale } from './waterTankerBoardLocales.js';
import './WaterTankerTransparencyBoard.css';

const TAB_KEYS = ['notices', 'journey', 'progress', 'gaps'];

const STAGE_LABELS = {
  check_notice: { std: '1. Check Official Interruption Notice', plain: '1. Check if your ward has a water cut notice' },
  verify_rules: { std: '2. Verify Free Quota & Statutory Tariff', plain: '2. Check if tanker is free or what the fee cap is' },
  prepare_documents: { std: '3. Prepare Connection ID & Access Checklist', plain: '3. Keep your bill number ready (never share OTP/PIN)' },
  log_booking: { std: '4. Book via Official Board Channel (External)', plain: '4. Book only on the official portal or 1916 helpline' },
  track_delivery: { std: '5. Track Delivery Privately & Check Sump', plain: '5. Unlock tank and write down delivery status locally' },
  report_or_escalate: { std: '6. Report Gap or Prepare Printable Representation', plain: '6. Report missed tanker or print a grievance summary' },
};

const PROGRESS_LABELS = {
  not_started: 'Not started',
  in_progress: 'Checking official notice & rules',
  awaiting_tanker: 'Official booking logged externally',
  delivered: 'Water delivered & checked',
  missed_observed: 'Missed / short delivery observed',
  escalated_externally: 'Filed on external government portal',
};

const REPORT_CATEGORY_LABELS = {
  missed_delivery: 'Missed / undelivered scheduled tanker',
  short_quantity: 'Short quantity delivered',
  tariff_overcharge: 'Charged above statutory tariff cap',
  outage_notice_correction: 'Outage / restoration notice changed or inaccurate',
  stale_or_broken_link: 'Official source link stale or broken',
  conflicting_rule_discrepancy: 'Conflicting official circulars / rules',
  booking_channel_broken: 'Official booking portal / helpline unavailable',
  unnotified_service_denial: 'Unnotified supply disruption / denial',
  general_correction: 'Directory / jurisdiction correction',
};

function downloadFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function statusBadgeClass(status) {
  if (status === 'current' || status === 'supported') return 'wsb-badge wsb-badge--ok';
  if (status === 'stale' || status === 'conflicting' || status === 'unverified' || status === 'changed') {
    return 'wsb-badge wsb-badge--warn';
  }
  if (status === 'expired' || status === 'broken_link' || status === 'unavailable' || status === 'missing') {
    return 'wsb-badge wsb-badge--danger';
  }
  return 'wsb-badge wsb-badge--neutral';
}

export default function WaterTankerTransparencyBoard({
  services = BOARD_SERVICES,
  notices = BOARD_NOTICES,
  gapAggregates = BOARD_GAP_AGGREGATES,
  referenceNow = FIXTURE_REFERENCE_NOW,
  offlineOverride,
  authOverride,
  initialTab = 'notices',
}) {
  const boardId = useId();
  const langCtx = useContext(LanguageContext);
  const ctxAuth = useOptionalAuth();
  const auth = authOverride || ctxAuth;

  const [localLang, setLocalLang] = useState('en');
  const [localPlain, setLocalPlain] = useState(true);
  const language = langCtx?.language || localLang;
  const isPlain = langCtx ? Boolean(langCtx.isPlainLanguage) : localPlain;
  const language = langCtx?.language || localLang;
  const fallbackStatus = useMemo(() => getServiceFallbackStatus(language), [language]);

  const [browserOffline, setBrowserOffline] = useState(
    () => (typeof navigator !== 'undefined' ? navigator.onLine === false : false)
  );
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isOffline = offlineOverride !== undefined ? Boolean(offlineOverride) : browserOffline;
  const [lowBandwidth, setLowBandwidth] = useState(
    () => (typeof navigator !== 'undefined' && Boolean(navigator.connection?.saveData)) || false
  );
  const effectiveLowBandwidth = lowBandwidth || isOffline;

  const [activeTab, setActiveTab] = useState(TAB_KEYS.includes(initialTab) ? initialTab : 'notices');
  const tabRefs = useRef([]);

  const [selectedState, setSelectedState] = useState('All');
  const [selectedAuthority, setSelectedAuthority] = useState('All');
  const [selectedWard, setSelectedWard] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const snapshot = useMemo(
    () => buildBoardSnapshot({ services, notices }, { now: referenceNow }),
    [services, notices, referenceNow]
  );

  const states = useMemo(() => {
    const vals = new Set();
    snapshot.services.forEach((s) => (s.jurisdiction?.states || []).forEach((st) => vals.add(st)));
    snapshot.currentNotices.forEach((n) => (n.jurisdiction?.states || []).forEach((st) => vals.add(st)));
    return ['All', ...Array.from(vals).sort()];
  }, [snapshot]);

  const authorities = useMemo(() => {
    const vals = new Map();
    snapshot.services.forEach((s) => {
      if (selectedState === 'All' || (s.jurisdiction?.states || []).includes(selectedState)) {
        vals.set(s.authorityId, s.authorityName);
      }
    });
    return [{ id: 'All', name: locale.filters.all }, ...Array.from(vals.entries()).map(([id, name]) => ({ id, name }))];
  }, [snapshot, selectedState, locale.filters.all]);

  const wards = useMemo(() => {
    const vals = new Set();
    snapshot.services.forEach((s) => {
      if (selectedAuthority !== 'All' && s.authorityId !== selectedAuthority) return;
      if (selectedState !== 'All' && !(s.jurisdiction?.states || []).includes(selectedState)) return;
      (s.wards || []).forEach((w) => vals.add(w));
    });
    snapshot.currentNotices.forEach((n) => {
      if (selectedAuthority !== 'All' && n.authorityId !== selectedAuthority) return;
      if (selectedState !== 'All' && !(n.jurisdiction?.states || []).includes(selectedState)) return;
      (n.affectedWards || []).forEach((w) => vals.add(w));
    });
    return ['All', ...Array.from(vals).sort()];
  }, [snapshot, selectedState, selectedAuthority]);

  const years = useMemo(() => {
    const vals = new Set();
    snapshot.services.forEach((s) => s.tariffYear && vals.add(s.tariffYear));
    snapshot.currentNotices.forEach((n) => n.noticeYear && vals.add(n.noticeYear));
    return ['All', ...Array.from(vals).sort()];
  }, [snapshot]);

  const matchesRecord = useCallback(
    (item, isNotice) => {
      const statesList = item.jurisdiction?.states || [];
      if (selectedState !== 'All' && !statesList.includes(selectedState)) return false;
      if (selectedAuthority !== 'All' && item.authorityId !== selectedAuthority) return false;
      const wardList = isNotice ? item.affectedWards || [] : item.wards || [];
      if (selectedWard !== 'All' && !wardList.includes(selectedWard)) return false;
      const itemYear = isNotice ? item.noticeYear : item.tariffYear;
      if (selectedYear !== 'All' && itemYear !== selectedYear) return false;

      const evalStatus = item.sourceEvaluation?.status || 'current';
      if (selectedStatus !== 'All') {
        if (selectedStatus === 'unavailable' && item.dataStatus !== 'unavailable' && evalStatus !== 'broken_link') {
          return false;
        }
        if (selectedStatus === 'conflicting' && item.dataStatus !== 'conflicting') return false;
        if (selectedStatus === 'stale' && !item.stale && evalStatus !== 'stale') return false;
        if (selectedStatus === 'current' && (item.stale || evalStatus !== 'current' || item.dataStatus === 'unavailable')) {
          return false;
        }
      }

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      const haystack = [
        item.id,
        item.authorityId,
        item.authorityName,
        item.message,
        item.jurisdictionLabel,
        ...wardList,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    },
    [selectedState, selectedAuthority, selectedWard, selectedYear, selectedStatus, searchQuery]
  );

  const filteredServices = useMemo(
    () => snapshot.services.filter((s) => matchesRecord(s, false)),
    [snapshot.services, matchesRecord]
  );
  const filteredNotices = useMemo(
    () => snapshot.currentNotices.filter((n) => matchesRecord(n, true)),
    [snapshot.currentNotices, matchesRecord]
  );
  const filteredArchived = useMemo(
    () => snapshot.archivedNotices.filter((n) => matchesRecord(n, true)),
    [snapshot.archivedNotices, matchesRecord]
  );

  const activeService = filteredServices[0] || snapshot.services[0] || null;
  const activeNotice = filteredNotices[0] || null;

  // Private progress tracking — memory-only by default
  const [progress, setProgress] = useState(() => createInitialPrivateProgress(activeService, activeNotice));
  const [draftAlert, setDraftAlert] = useState('');
  const [reviewedSummary, setReviewedSummary] = useState(false);

  const sensitiveInputWarning = useMemo(() => {
    const check = scanSensitiveWaterInput(
      `${progress.bookingRef} ${progress.localityLandmark} ${progress.privateNotes}`
    );
    if (check.ok) return '';
    return `Sensitive details detected (${check.matches.map((m) => m.label).join(', ')}). Remove OTPs, passwords, Aadhaar, PAN, phones, emails, and flat/house numbers.`;
  }, [progress.bookingRef, progress.localityLandmark, progress.privateNotes]);

  const printableSummary = useMemo(
    () =>
      buildPrintableSummaryText({
        service: activeService,
        notice: activeNotice,
        progress,
        now: referenceNow,
      }),
    [activeService, activeNotice, progress, referenceNow]
  );

  // Live service gap aggregates (suppressed < 5); skipped in offline/low-bandwidth mode
  const [liveAggregates, setLiveAggregates] = useState(null);
  useEffect(() => {
    if (effectiveLowBandwidth || typeof fetch !== 'function') return undefined;
    let active = true;
    fetch('/api/water-tanker-reports')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.aggregates) || data.aggregates.length === 0) return;
        setLiveAggregates(
          data.aggregates.map((item) => ({
            authorityId: item.authorityId,
            ward: item.ward,
            category: item.reportType,
            count: item.suppressed ? 1 : Number.parseInt(item.countDisplay, 10) || 5,
            suppressed: item.suppressed,
            countDisplay: item.countDisplay,
          }))
        );
      })
      .catch(() => {
        // Embedded fixtures remain displayed cleanly without silent error fabrication
      });
    return () => {
      active = false;
    };
  }, [effectiveLowBandwidth]);

  const gapSummary = useMemo(
    () => buildServiceGapSummary(liveAggregates || gapAggregates),
    [liveAggregates, gapAggregates]
  );

  // Citizen observation / correction report state
  const [reportCategory, setReportCategory] = useState('missed_delivery');
  const [reportWard, setReportWard] = useState(() => activeService?.wards?.[0] || 'Ward 78 - Karol Bagh');
  const [reportDetails, setReportDetails] = useState('');
  const [reportUrl, setReportUrl] = useState('');
  const [reportConsent, setReportConsent] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportStatus, setReportStatus] = useState('');
  const [reportError, setReportError] = useState('');

  // Admin human verification queue state
  const isAdmin = Boolean(auth?.user?.isClerk && auth?.user?.role === 'admin');
  const [queueItems, setQueueItems] = useState([]);
  const [queueReasons, setQueueReasons] = useState({});
  const [queueBusy, setQueueBusy] = useState(false);
  const [queueMessage, setQueueMessage] = useState('');
  const baseCorrectionLedger = useMemo(
    () => buildAuditableCorrectionLedger({ services, notices }),
    [services, notices]
  );
  const [extraCorrections, setExtraCorrections] = useState([]);
  const correctionLedger = useMemo(
    () => [...extraCorrections, ...baseCorrectionLedger],
    [extraCorrections, baseCorrectionLedger]
  );

  const handleLanguageChange = (nextLang) => {
    if (langCtx?.setLanguage) langCtx.setLanguage(nextLang);
    else setLocalLang(nextLang);
    setAnnouncement(`Language changed to ${nextLang}. Official source notices remain in English.`);
  };

  const handlePlainToggle = () => {
    const next = !isPlain;
    if (langCtx?.togglePlainLanguage) langCtx.togglePlainLanguage();
    else setLocalPlain(next);
    setAnnouncement(next ? 'Plain language explanations enabled.' : 'Standard terminology view enabled.');
  };

  const handleLowBandwidthToggle = () => {
    setLowBandwidth((prev) => {
      const next = !prev;
      setAnnouncement(next ? 'Low-bandwidth text-lite mode enabled.' : 'Standard visual layout enabled.');
      return next;
    });
  };

  const handleResetFilters = () => {
    setSelectedState('All');
    setSelectedAuthority('All');
    setSelectedWard('All');
    setSelectedYear('All');
    setSelectedStatus('All');
    setSearchQuery('');
    setAnnouncement('All jurisdiction and status filters reset.');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIdx];
    setActiveTab(nextKey);
    tabRefs.current[nextIdx]?.focus();
  };

  const toggleChecklistDoc = (docId) => {
    setProgress((prev) => {
      const exists = prev.checkedDocs.includes(docId);
      const checkedDocs = exists
        ? prev.checkedDocs.filter((id) => id !== docId)
        : [...prev.checkedDocs, docId];
      return { ...prev, checkedDocs, updatedAt: new Date().toISOString() };
    });
  };

  const handleImportDraft = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setDraftAlert('');
    try {
      if (file.size > 16384 || !/\.json$/i.test(file.name)) {
        throw new Error('Only private JSON drafts up to 16 KB can be restored.');
      }
      const raw = await file.text();
      const restored = importPrivateDraftJson(raw, activeService, activeNotice);
      setProgress(restored.progress);
      setReviewedSummary(false);
      setDraftAlert(
        restored.sourceChanged
          ? 'Official notice or tariff rules changed since this draft was saved. Checklist progress and stage were reset so you can re-verify.'
          : 'Private progress draft restored into local memory.'
      );
    } catch (err) {
      setDraftAlert(err?.message || 'Unable to restore draft for this water service.');
    }
  };

  const handlePrintSummary = () => {
    if (!reviewedSummary || sensitiveInputWarning) return;
    try {
      const html = buildLetterPrintHtml(
        `Water Supply Evidence Summary - ${activeService?.authorityId || 'board'}`,
        printableSummary
      );
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank');
      if (win) {
        setTimeout(() => {
          try {
            win.focus();
            win.print();
          } catch {
            // Print dialog handled by browser
          }
          URL.revokeObjectURL(url);
        }, 300);
      } else {
        URL.revokeObjectURL(url);
        window.print?.();
      }
    } catch {
      window.print?.();
    }
  };

  const handleReportSubmit = async (event) => {
    event.preventDefault();
    setReportError('');
    setReportStatus '';

    if (isOffline) {
      setReportError('You are offline. Export a printable summary privately or retry when connected.');
      return;
    }
    if (!reportConsent) {
      setReportError('Confirm that your report contains zero personal identifiers, OTPs, or passwords.');
      return;
    }
    const trimmed = reportDetails.trim();
    if (trimmed.length < 10) {
      setReportError('Describe the observation in at least 10 characters.');
      return;
    }
    const piiCheck = scanSensitiveWaterInput(trimmed);
    if (!piiCheck.ok) {
      setReportError(
        `Blocked for privacy: remove ${piiCheck.matches.map((m) => m.label).join(', ')} before submitting.`
      );
      return;
    }

    setReportBusy(true);
    try {
      const payload = {
        authorityId: activeService?.authorityId || 'delhi-djb-central',
        ward: reportWard || activeService?.wards?.[0] || 'General Ward',
        reportType: reportCategory,
        noticeId: activeNotice?.id || undefined,
        revision: activeNotice?.revision || undefined,
        details: trimmed,
        officialSourceUrl: reportUrl.trim() || undefined,
      };
      const res = await fetch('/api/water-tanker-reports', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReportError(data?.details?.[0] || data?.error || `Request rejected (HTTP ${res.status}).`);
        return;
      }
      setReportStatus(
        `Queued as unverified citizen observation (Ref: ${data.seal || 'RECORDED'}). This does NOT file a government complaint.`
      );
      setReportDetails('');
      setReportConsent(false);
    } catch {
      setReportError('Submission failed due to network unavailability. Nothing was sent.');
    } finally {
      setReportBusy(false);
    }
  };

  const loadModerationQueue = async () => {
    if (!isAdmin || typeof auth?.getSessionToken !== 'function') return;
    setQueueBusy(true);
    setQueueMessage('');
    try {
      const token = await auth.getSessionToken();
      const res = await fetch('/api/water-tanker-reports?view=queue', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.items)) {
        setQueueMessage(data.error || 'Unable to load human verification queue.');
        return;
      }
      setQueueItems(data.items);
      setQueueMessage(`${data.items.length} observation(s) loaded for verification.`);
    } catch {
      setQueueMessage('Verification queue unreachable.');
    } finally {
      setQueueBusy(false);
    }
  };

  const moderateItem = async (id, status) => {
    if (!isAdmin || typeof auth?.getSessionToken !== 'function') return;
    const reason = (queueReasons[id] || '').trim();
    if (reason.length < 5) {
      setQueueMessage('Enter a verification reason of at least 5 characters.');
      return;
    }
    setQueueBusy(true);
    try {
      const token = await auth.getSessionToken();
      const res = await fetch('/api/water-tanker-reports', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, status, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setQueueMessage(data.error || `Review decision rejected (HTTP ${res.status}).`);
        return;
      }
      setQueueItems((prev) => prev.map((item) => (item.id === id ? data.item || { ...item, status } : item)));
      setQueueReasons((prev) => ({ ...prev, [id]: '' }));
      setExtraCorrections((prev) => [
        {
          revision: prev.length + baseCorrectionLedger.length + 1,
          timestamp: data.auditEntry?.timestamp || new Date().toISOString(),
          actor: data.auditEntry?.reviewerId || auth.user?.id || 'admin',
          action: `review_${status}`,
          recordType: 'citizen_observation',
          recordId: id,
          jurisdictionLabel: activeService?.jurisdictionLabel || 'Municipal Ward',
          year: activeService?.tariffYear || '2026-27',
          previousSummary: data.auditEntry?.previousStatus || 'pending_review',
          newSummary: status,
          reason,
          sourceUrl: null,
        },
        ...prev,
      ]);
      setQueueMessage(`Decision "${status}" recorded in audit trail.`);
    } catch {
      setQueueMessage('Could not record verification decision.');
    } finally {
      setQueueBusy(false);
    }
  };

  return (
    <section
      aria-labelledby={`${boardId}-title`}
      className={`wsb-shell ${effectiveLowBandwidth ? 'wsb-low-bandwidth' : ''}`}
    >
      <header className="wsb-header">
        <div style={{ flex: '1 1 320px' }}>
          <h2 id={`${boardId}-title`} style={{ margin: '0 0 0.35rem 0', fontSize: '1.25rem' }}>
            {locale.title}
          </h2>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary, #475569)' }}>
            {locale.subtitle}
          </p>
        </div>

        <div className="wsb-controls" role="group" aria-label="Board accessibility and language controls">
          <label className="wsb-field" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.35rem' }}>
            <span>Language</span>
            <select
              aria-label="Board display language"
              className="wsb-select"
              style={{ width: 'auto' }}
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.native} ({lang.code.toUpperCase()})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className={`wsb-btn ${isPlain ? 'wsb-btn--primary' : ''}`}
            aria-pressed={isPlain}
            onClick={handlePlainToggle}
          >
            {locale.plainToggle}: {isPlain ? 'ON' : locale.standardLabel}
          </button>

          <button
            type="button"
            className={`wsb-btn ${effectiveLowBandwidth ? 'wsb-btn--primary' : ''}`}
            aria-pressed={effectiveLowBandwidth}
            onClick={handleLowBandwidthToggle}
          >
            {effectiveLowBandwidth ? locale.standardView : locale.lowBandwidth}
          </button>
        </div>
      </header>

      {fallbackStatus.usesEnglishServiceFallback && (
        <div className="wsb-banner wsb-banner--info" role="note">
          <strong>Official Source Language Notice:</strong> Interface labels are shown in{' '}
          {language.toUpperCase()} ({fallbackStatus.interfaceCoverage.percent}% global UI coverage).
          Official outage notices, statutory tariffs, and circulars stay in authoritative English.
        </div>
      )}

      {effectiveLowBandwidth && (
        <div className="wsb-banner wsb-banner--info" role="status">
          {locale.offlineBanner}
        </div>
      )}

      <div className="wsb-banner wsb-banner--warn" role="note">
        <strong>Non-Guarantee &amp; Privacy Boundary:</strong> {locale.disclaimer} {locale.privacyNote}
      </div>

      {/* Jurisdiction & Year Filters */}
      <div className="wsb-filter-grid" role="search" aria-label="Filter water notices and tanker rules">
        <label className="wsb-field">
          <span>{locale.filters.state}</span>
          <select
            className="wsb-select"
            value={selectedState}
            onChange={(e) => {
              setSelectedState(e.target.value);
              setSelectedAuthority('All');
              setSelectedWard('All');
            }}
          >
            {states.map((st) => (
              <option key={st} value={st}>
                {st === 'All' ? locale.filters.all : st}
              </option>
            ))}
          </select>
        </label>

        <label className="wsb-field">
          <span>{locale.filters.authority}</span>
          <select
            className="wsb-select"
            value={selectedAuthority}
            onChange={(e) => {
              setSelectedAuthority(e.target.value);
              setSelectedWard('All');
            }}
          >
            {authorities.map((authItem) => (
              <option key={authItem.id} value={authItem.id}>
                {authItem.name}
              </option>
            ))}
          </select>
        </label>

        <label className="wsb-field">
          <span>{locale.filters.ward}</span>
          <select
            className="wsb-select"
            value={selectedWard}
            onChange={(e) => setSelectedWard(e.target.value)}
          >
            {wards.map((w) => (
              <option key={w} value={w}>
                {w === 'All' ? locale.filters.all : w}
              </option>
            ))}
          </select>
        </label>

        <label className="wsb-field">
          <span>{locale.filters.year}</span>
          <select
            className="wsb-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y === 'All' ? locale.filters.all : y}
              </option>
            ))}
          </select>
        </label>

        <label className="wsb-field">
          <span>{locale.filters.status}</span>
          <select
            className="wsb-select"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="All">{locale.filters.all}</option>
            <option value="current">Current verified</option>
            <option value="stale">Stale / needs check</option>
            <option value="conflicting">Conflicting sources</option>
            <option value="unavailable">Missing / unavailable</option>
          </select>
        </label>

        <label className="wsb-field">
          <span>{locale.filters.search}</span>
          <input
            type="search"
            className="wsb-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="DJB, Karol Bagh, 2026-27"
          />
        </label>

        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button type="button" className="wsb-btn" onClick={handleResetFilters}>
            {locale.filters.reset}
          </button>
        </div>
      </div>

      <p role="status" aria-live="polite" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600 }}>
        Showing {filteredNotices.length} active notice(s) and {filteredServices.length} authority rule(s).
        {announcement ? ` ${announcement}` : ''}
      </p>

      {/* Keyboard-Accessible Tablist */}
      <div className="wsb-tablist" role="tablist" aria-label="Water supply board sections">
        {TAB_KEYS.map((key, idx) => {
          const selected = activeTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`${boardId}-tab-${key}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${boardId}-panel-${key}`}
              tabIndex={selected ? 0 : -1}
              className="wsb-tab"
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {locale.tabs[key]}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Official Interruption Notices & Tanker Rules */}
      {activeTab === 'notices' && (
        <div id={`${boardId}-panel-notices`} role="tabpanel" aria-labelledby={`${boardId}-tab-notices`} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {snapshot.conflicts.length > 0 && (
            <div className="wsb-banner wsb-banner--danger" role="alert">
              <strong>{locale.sections.conflicts}:</strong>
              <ul style={{ margin: '0.35rem 0 0 1.2rem', padding: 0 }}>
                {snapshot.conflicts.map((conflict) => (
                  <li key={conflict.recordIds.join('|')}>
                    <strong>{conflict.jurisdictionLabel}</strong>: {conflict.summary}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{locale.sections.officialNotices}</h3>

          {filteredNotices.length === 0 ? (
            <div className="wsb-banner" role="status">
              No active interruption notice matches the selected jurisdiction, year, or filter.{' '}
              <strong>Missing data does not mean piped supply is normal or water is safe.</strong>
            </div>
          ) : effectiveLowBandwidth ? (
            <div className="wsb-table-wrap">
              <table className="wsb-table">
                <caption>Official water supply interruption notices (text-lite table)</caption>
                <thead>
                  <tr>
                    <th scope="col">Jurisdiction &amp; Year</th>
                    <th scope="col">Wards &amp; Effective Window</th>
                    <th scope="col">Official Notice &amp; Tanker Note</th>
                    <th scope="col">Source &amp; Verified At</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNotices.map((notice) => (
                    <tr key={notice.id}>
                      <td>
                        <strong>{notice.jurisdictionLabel}</strong>
                        <br />
                        Year: {notice.noticeYear} (Rev {notice.revision})
                      </td>
                      <td>
                        {(notice.affectedWards || []).join(', ')}
                        <br />
                        {notice.effectiveFrom} → {notice.effectiveTo}
                      </td>
                      <td>
                        {notice.isChangedNotice && (
                          <div>
                            <strong>[{locale.badges.changed}]</strong>
                          </div>
                        )}
                        {notice.message}
                        {notice.changeSummary && (
                          <div>
                            <strong>Change:</strong> {notice.changeSummary}
                          </div>
                        )}
                      </td>
                      <td>
                        {safeHttpUrl(notice.source?.sourceUrl) ? (
                          <a className="wsb-link" href={safeHttpUrl(notice.source.sourceUrl)} target="_blank" rel="noopener noreferrer">
                            {notice.source.sourceTitle}
                          </a>
                        ) : (
                          <span>{notice.source?.sourceTitle}</span>
                        )}
                        <br />
                        Verified: {notice.source?.verifiedAt}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="wsb-grid">
              {filteredNotices.map((notice) => {
                const safeUrl = safeHttpUrl(notice.source?.sourceUrl);
                return (
                  <section key={notice.id} aria-label={`Official notice ${notice.id}`} className="wsb-card wsb-card--official">
                    <div className="wsb-badge-row">
                      <span className={statusBadgeClass(notice.sourceEvaluation?.status)}>
                        {locale.badges[notice.sourceEvaluation?.status] || notice.sourceEvaluation?.label}
                      </span>
                      {notice.isChangedNotice && (
                        <span className="wsb-badge wsb-badge--warn">{locale.badges.changed}</span>
                      )}
                      {notice.dataStatus === 'conflicting' && (
                        <span className="wsb-badge wsb-badge--danger">{locale.badges.conflicting}</span>
                      )}
                      <span className="wsb-badge wsb-badge--neutral">
                        Year: {notice.noticeYear} · Rev {notice.revision}
                      </span>
                    </div>

                    <div>
                      <strong>{notice.jurisdictionLabel}</strong>
                      <div className="wsb-meta">
                        Affected Wards: {(notice.affectedWards || []).join(', ')}
                      </div>
                      <div className="wsb-meta">
                        Effective Window: {notice.effectiveFrom} to {notice.effectiveTo}
                      </div>
                    </div>

                    <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5 }}>{notice.message}</p>

                    {notice.changeSummary && (
                      <div className="wsb-banner wsb-banner--warn" role="note">
                        <strong>What Changed (Supersedes {notice.corrects}):</strong> {notice.changeSummary}
                      </div>
                    )}

                    <div className="wsb-meta">
                      <strong>Tanker Allocation Note:</strong> {notice.tankerAllocationNote || 'Check official board booking channel.'}
                    </div>

                    <div className="wsb-meta">
                      <strong>Official Source:</strong>{' '}
                      {safeUrl ? (
                        <a className="wsb-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {notice.source.sourceTitle} (external)
                        </a>
                      ) : (
                        notice.source?.sourceTitle
                      )}
                      <br />
                      Issuing Office: {notice.source?.issuingAuthority} · Verified Timestamp: {notice.source?.verifiedAt}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          <h3 style={{ margin: '0.25rem 0 0 0', fontSize: '1.05rem' }}>{locale.sections.tankerRules}</h3>
          <div className="wsb-grid">
            {filteredServices.map((svc) => {
              const safeMain = safeHttpUrl(svc.source?.sourceUrl);
              const safeFee = safeHttpUrl(svc.feeRule?.source?.sourceUrl);
              const safeBook = safeHttpUrl(svc.bookingRule?.source?.sourceUrl);
              return (
                <section key={svc.id} aria-label={`Tanker rule ${svc.authorityName}`} className="wsb-card wsb-card--official">
                  <div className="wsb-badge-row">
                    <span className={statusBadgeClass(svc.dataStatus === 'unavailable' ? 'unavailable' : svc.sourceEvaluation?.status)}>
                      {svc.dataStatus === 'unavailable'
                        ? locale.badges.unavailable
                        : locale.badges[svc.sourceEvaluation?.status] || svc.sourceEvaluation?.label}
                    </span>
                    <span className="wsb-badge wsb-badge--neutral">
                      Tariff Year: {svc.tariffYear}
                    </span>
                  </div>

                  <div>
                    <strong>{svc.authorityName}</strong>
                    <div className="wsb-meta">
                      Jurisdiction: {svc.jurisdictionLabel} · Level: {svc.authorityLevel}
                    </div>
                    <div className="wsb-meta">
                      Effective Dates: {svc.effectiveFrom} to {svc.effectiveTo || 'Check official board'}
                    </div>
                  </div>

                  {svc.sourceEvaluation?.warning && (
                    <div className="wsb-banner wsb-banner--danger" role="alert">
                      {svc.sourceEvaluation.warning}
                    </div>
                  )}

                  <div style={{ fontSize: '0.86rem' }}>
                    <strong>Statutory Fee Ceiling:</strong>{' '}
                    {svc.dataStatus === 'unavailable'
                      ? 'Unavailable online — verify at local office before paying.'
                      : `₹${svc.feeRule.rateInr} per ${svc.feeRule.capacityLitres.toLocaleString('en-IN')} L`}
                    <div className="wsb-meta">
                      Free Quota Rule: {svc.feeRule.freeQuotaRule}
                    </div>
                    <div className="wsb-meta">
                      Fee Source:{' '}
                      {safeFee ? (
                        <a className="wsb-link" href={safeFee} target="_blank" rel="noopener noreferrer">
                          {svc.feeRule.source.sourceTitle}
                        </a>
                      ) : (
                        svc.feeRule.source.sourceTitle
                      )}{' '}
                      · Verified: {svc.feeRule.source.verifiedAt} ({svc.feeRule.source.linkStatus})
                    </div>
                  </div>

                  <div style={{ fontSize: '0.86rem' }}>
                    <strong>Booking Rule &amp; Helpline:</strong> {svc.bookingRule.summary} (Helpline: {svc.bookingRule.helpline})
                    <div className="wsb-meta">
                      Rule Source:{' '}
                      {safeBook ? (
                        <a className="wsb-link" href={safeBook} target="_blank" rel="noopener noreferrer">
                          {svc.bookingRule.source.sourceTitle}
                        </a>
                      ) : (
                        svc.bookingRule.source.sourceTitle
                      )}{' '}
                      · Verified: {svc.bookingRule.source.verifiedAt} ({svc.bookingRule.source.linkStatus})
                    </div>
                  </div>

                  <div className="wsb-meta">
                    Charter Source:{' '}
                    {safeMain ? (
                      <a className="wsb-link" href={safeMain} target="_blank" rel="noopener noreferrer">
                        {svc.source.sourceTitle}
                      </a>
                    ) : (
                      svc.source.sourceTitle
                    )}{' '}
                    · Verified: {svc.source.verifiedAt}
                  </div>
                </section>
              );
            })}
          </div>

          {filteredArchived.length > 0 && (
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                {locale.sections.archivedNotices} ({filteredArchived.length})
              </summary>
              <div className="wsb-grid" style={{ marginTop: '0.75rem' }}>
                {filteredArchived.map((arch) => (
                  <section key={arch.id} aria-label={`Archived notice ${arch.id}`} className="wsb-card">
                    <div className="wsb-badge-row">
                      <span className={statusBadgeClass(arch.archivedBecause === 'expired' ? 'expired' : 'changed')}>
                        Archived: {arch.archivedBecause}
                      </span>
                      <span className="wsb-badge wsb-badge--neutral">Year: {arch.noticeYear}</span>
                    </div>
                    <strong>{arch.jurisdictionLabel}</strong>
                    <p style={{ margin: 0, fontSize: '0.84rem' }}>{arch.message}</p>
                    <div className="wsb-meta">
                      Window: {arch.effectiveFrom} → {arch.effectiveTo} · Verified: {arch.source?.verifiedAt}
                    </div>
                  </section>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {/* TAB 2: Plain-Language User Journey, Document Checklists & Contextual Terminology */}
      {activeTab === 'journey' && (
        <div id={`${boardId}-panel-journey`} role="tabpanel" aria-labelledby={`${boardId}-tab-journey`} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.05rem' }}>{locale.sections.plainJourney}</h3>
            <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.45rem', fontSize: '0.87rem' }}>
              {JOURNEY_STAGES.map((stageKey) => (
                <li key={stageKey}>
                  {isPlain ? STAGE_LABELS[stageKey].plain : STAGE_LABELS[stageKey].std}
                </li>
              ))}
            </ol>
          </div>

          {activeService && (
            <div className="wsb-card wsb-card--official">
              <div className="wsb-badge-row">
                <span className="wsb-badge wsb-badge--neutral">{activeService.jurisdictionLabel}</span>
                <span className="wsb-badge wsb-badge--neutral">Tariff Year: {activeService.tariffYear}</span>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{locale.sections.checklists}</h3>
              <p className="wsb-meta" style={{ margin: 0 }}>
                <strong>Privacy Warning:</strong> Never enter OTPs, passwords, Aadhaar, PAN, or bank PINs into any checklist or note.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {activeService.procedures.map((step) => {
                  const checked = progress.checkedDocs.includes(step.id);
                  const stepUrl = safeHttpUrl(step.source?.sourceUrl);
                  return (
                    <label
                      key={step.id}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '0.55rem',
                        padding: '0.55rem',
                        borderRadius: '0.5rem',
                        border: '1px solid var(--border-color, #cbd5e1)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistDoc(step.id)}
                      />
                      <span style={{ fontSize: '0.86rem' }}>
                        <strong>{isPlain ? step.plainTitle : step.title}</strong>
                        <br />
                        <span className="wsb-meta">
                          Source:{' '}
                          {stepUrl ? (
                            <a className="wsb-link" href={stepUrl} target="_blank" rel="noopener noreferrer">
                              {step.source.sourceTitle}
                            </a>
                          ) : (
                            step.source?.sourceTitle
                          )}{' '}
                          · Verified: {step.source?.verifiedAt}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.05rem' }}>{locale.sections.terminology}</h3>
            <div className="wsb-grid">
              {CONTEXTUAL_TERMINOLOGY.map((entry) => (
                <section key={entry.id} aria-label={entry.term.en} className="wsb-card">
                  <strong>{entry.term[language] || entry.term.en}</strong>
                  <p style={{ margin: 0, fontSize: '0.85rem', lineHeight: 1.45 }}>
                    {isPlain ? entry.plain : entry.standard}
                  </p>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Private Progress Tracking & Printable Evidence / Request Summary */}
      {activeTab === 'progress' && (
        <div id={`${boardId}-panel-progress`} role="tabpanel" aria-labelledby={`${boardId}-tab-progress`} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="wsb-card">
            <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{locale.sections.privateTracking}</h3>
            <p className="wsb-meta" style={{ margin: 0 }}>
              Kept in browser memory only by default. Nothing is saved to a server or sent over the network.
            </p>

            {draftAlert && (
              <div className="wsb-banner wsb-banner--warn" role="alert">
                {draftAlert}
              </div>
            )}

            {sensitiveInputWarning && (
              <div className="wsb-banner wsb-banner--danger" role="alert">
                {sensitiveInputWarning}
              </div>
            )}

            <div className="wsb-filter-grid" style={{ background: 'transparent', padding: 0, border: 'none' }}>
              <label className="wsb-field">
                <span>Journey Stage</span>
                <select
                  className="wsb-select"
                  value={progress.stage}
                  onChange={(e) => setProgress((prev) => ({ ...prev, stage: e.target.value }))}
                >
                  {JOURNEY_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {isPlain ? STAGE_LABELS[st].plain : STAGE_LABELS[st].std}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wsb-field">
                <span>Self-Reported Delivery Status</span>
                <select
                  className="wsb-select"
                  value={progress.progressStatus}
                  onChange={(e) => setProgress((prev) => ({ ...prev, progressStatus: e.target.value }))}
                >
                  {PROGRESS_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {PROGRESS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wsb-field">
                <span>Ward / Locality</span>
                <select
                  className="wsb-select"
                  value={progress.selectedWard}
                  onChange={(e) => setProgress((prev) => ({ ...prev, selectedWard: e.target.value }))}
                >
                  {(activeService?.wards || ['Ward 78 - Karol Bagh']).map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wsb-field">
                <span>Optional Booking Token (never passwords/OTPs)</span>
                <input
                  type="text"
                  className="wsb-input"
                  value={progress.bookingRef}
                  onChange={(e) => {
                    setReviewedSummary(false);
                    setProgress((prev) => ({ ...prev, bookingRef: e.target.value }));
                  }}
                  placeholder="e.g. DJB-TK-2026"
                />
              </label>

              <label className="wsb-field">
                <span>Public Landmark Only (no flat/door no.)</span>
                <input
                  type="text"
                  className="wsb-input"
                  value={progress.localityLandmark}
                  onChange={(e) => {
                    setReviewedSummary(false);
                    setProgress((prev) => ({ ...prev, localityLandmark: e.target.value }));
                  }}
                  placeholder="e.g. Near Community Overhead Tank"
                />
              </label>
            </div>

            <div className="wsb-meta">
              Masked Location Preview: {maskLocationText(progress.localityLandmark, progress.selectedWard, activeService?.authorityName)}
            </div>

            <label className="wsb-field">
              <span>Private Scratch Notes (excluded from shareable summary)</span>
              <textarea
                rows={3}
                maxLength={800}
                className="wsb-textarea"
                value={progress.privateNotes}
                onChange={(e) => setProgress((prev) => ({ ...prev, privateNotes: e.target.value }))}
                placeholder="Keep private observations here; never write Aadhaar, phone numbers, OTPs, or passwords."
              />
            </div>

            <div className="wsb-controls">
              <button
                type="button"
                className="wsb-btn"
                disabled={Boolean(sensitiveInputWarning)}
                onClick={() =>
                  downloadFile(
                    `water-board-draft-${activeService?.authorityId || 'local'}.json`,
                    exportPrivateDraftJson(progress, activeService, activeNotice),
                    'application/json'
                  )
                }
              >
                Export Private Draft (.json)
              </button>

              <label className="wsb-btn" style={{ cursor: 'pointer' }}>
                <span>Restore Draft (.json)</span>
                <input
                  type="file"
                  onChange={handleImportDraft}
                />
              </label>
            </div>
          </div>

          {/* TAB 4: Gaps & Aggregates */}
        </div>
      )}

      {/* TAB 4: Service Gaps & Aggregates */}
      {activeTab === 'gaps' && (
        <div id={`${boardId}-panel-gaps`} role="tabpanel" aria-labelledby={`${boardId}-tab-gaps`} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="wsb-card">
            <h3 style={{ margin: 0, fontSize: '1.02rem' }}>{locale.sections.serviceGaps}</h3>
            <p className="wsb-meta" style={{ margin: 0 }}>
              {gapSummary.disclaimer}
            </p>

            {effectiveLowBandwidth ? (
              <div className="wsb-table-wrap">
                <table className="wsb-table">
                  <caption>Service gap aggregates (text-lite table)</caption>
                  <thead>
                    <tr>
                      <th scope="col">Authority</th>
                      <th scope="col">Ward</th>
                      <th scope="col">Category</th>
                      <th scope="col">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gapSummary.rows.map((row) => (
                      <tr key={row.authorityId}>
                        <td>{row.authorityId}</td>
                        <td>{row.ward}</td>
                        <td>{row.category}</td>
                        <td>{row.countDisplay}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="wsb-grid">
                {gapSummary.rows.map((row) => (
                  <section key={row.authorityId} aria-label={`Gap ${row.authorityId}`} className="wsb-card wsb-card--official">
                    <div>
                      <strong>{row.jurisdictionLabel || row.authorityId}</strong>
                    </div>
                    <div className="wsb-meta">
                      Ward: {row.ward}
                    </div>
                    <div className="wsb-meta">
                      Category: {row.category}
                    </div>
                    <div className="wsb-meta">
                      Count: {row.countDisplay}
                    </div>
                  </section>
                ))}
              </div>
            )}

            <Details>
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>View full gap summary</summary>
              <div className="wsb-grid" style={{ marginTop: '0.75rem' }}>
                {gapSummary.rows.map((row) => (
                  <div key={row.authorityId} className="wsb-meta">
                    <strong>{row.jurisdictionLabel || row.authorityId}:</strong> {row.countDisplay}
                  </div>
                ))}
              </div>
            </Details>
          </div>
        </div>
      )}
    </section>
  );
}