/**
 * @file SchoolFeeReceiptDisputeWorkspace.jsx
 * @description Accessible, jurisdiction-isolated, version-aware workspace to compare
 * school fee receipts against published fee orders and organize evidence (#6094).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_PROFILES,
  DEFAULT_AUDIT_LOG,
  DEFAULT_REFERENCE_DATE,
  INITIAL_FEE_ORDERS,
  PLAIN_LANGUAGE_GLOSSARY,
  SAMPLE_SCENARIOS,
  STANDARD_FEE_HEAD_OPTIONS,
} from './catalog.js';
import { getMessages, SUPPORTED_LOCALES } from './locales.js';
import { isSafeHttpUrl, redactSensitiveText, sanitizePlainText } from './privacy.js';
import {
  clearWorkspaceDraft,
  loadWorkspaceDraft,
  saveWorkspaceDraft,
} from './storage.js';
import {
  REVIEW_STATUS_OPTIONS,
  applyReviewAction,
  buildCsvComparisonExport,
  buildJsonSummaryExport,
  buildRedactedClarificationMemo,
  buildTextSummaryExport,
  canReviewRecord,
  compareReceiptAgainstOrder,
  detectDuplicateReceipt,
  evaluateOrderHealth,
  getAuthorityProfile,
  getChecklistForJurisdiction,
  getChecklistProgress,
  getOrdersForJurisdiction,
  validateFeeOrderRecord,
} from './workspaceEngine.js';
import './workspace.css';

const TAB_KEYS = ['overview', 'orders', 'compare', 'evidence', 'review', 'export'];

function getDefaultReceipt(jurisdiction = 'IN-UP') {
  const sample =
    SAMPLE_SCENARIOS.find((s) => s.jurisdiction === jurisdiction) ||
    SAMPLE_SCENARIOS[0];
  return {
    receiptRef: sample.receiptRef,
    receiptDate: sample.receiptDate,
    academicYear: sample.academicYear,
    schoolLabel: sample.schoolLabel,
    campusLabel: sample.campusLabel,
    gradeLabel: sample.gradeLabel,
    paymentMode: sample.paymentMode,
    partialPaymentINR: sample.partialPaymentINR,
    receiptItems: sample.receiptItems.map((i) => ({ ...i })),
    evidenceNotes: sample.evidenceNotes,
  };
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function formatInr(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export default function SchoolFeeReceiptDisputeWorkspace({
  initialJurisdiction = 'IN-UP',
  initialTab = 'overview',
  initialOrders = null,
  initialReceipt = null,
  initialTimeline = null,
  initialActorRole = 'citizen',
  initialOffline = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const savedDraft = useMemo(() => {
    if (initialOrders || initialReceipt || initialTimeline) return null;
    return loadWorkspaceDraft();
  }, [initialOrders, initialReceipt, initialTimeline]);

  const [locale, setLocale] = useState(savedDraft?.locale || 'en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : savedDraft?.activeTab || 'overview',
  );
  const [jurisdiction, setJurisdiction] = useState(
    savedDraft?.jurisdiction || initialJurisdiction,
  );
  const [orders, setOrders] = useState(
    () => initialOrders || savedDraft?.orders || INITIAL_FEE_ORDERS.map((o) => ({ ...o })),
  );
  const [selectedOrderId, setSelectedOrderId] = useState(() => {
    const candidate = savedDraft?.selectedOrderId;
    if (candidate) return candidate;
    const pool = initialOrders || INITIAL_FEE_ORDERS;
    const match =
      pool.find((o) => o.jurisdiction === (savedDraft?.jurisdiction || initialJurisdiction) && o.verificationStatus !== 'superseded') ||
      pool.find((o) => o.jurisdiction === (savedDraft?.jurisdiction || initialJurisdiction));
    return match?.id || '';
  });

  const [receipt, setReceipt] = useState(
    () => initialReceipt || savedDraft?.receipt || getDefaultReceipt(initialJurisdiction),
  );
  const [savedReceipts, setSavedReceipts] = useState(() => savedDraft?.savedReceipts || []);
  const [checkedIds, setCheckedIds] = useState(() => savedDraft?.checkedIds || {});
  const [timeline, setTimeline] = useState(
    () =>
      initialTimeline ||
      savedDraft?.timeline || [
        {
          id: 'tl-seed-1',
          date: referenceDate,
          origin: 'official_source_reference',
          text: 'Selected illustrative state regulatory framework reference. Confirm active rules on official portal.',
        },
      ],
  );
  const [auditLog, setAuditLog] = useState(() => savedDraft?.auditLog || [...DEFAULT_AUDIT_LOG]);
  const [draftRestoredNotice, setDraftRestoredNotice] = useState(Boolean(savedDraft));
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Form state: add new public fee order record
  const [newOrder, setNewOrder] = useState({
    orderNumber: '',
    title: '',
    issuingAuthority: '',
    jurisdiction: initialJurisdiction,
    academicYear: '2026-27',
    sourceUrl: '',
    publishedDate: referenceDate,
    effectiveFrom: '2026-04-01',
    effectiveTo: '2027-03-31',
    headName: 'Tuition Fee',
    amountINR: '',
    notes: '',
  });

  // Form state: receipt line item entry
  const [newHeadName, setNewHeadName] = useState('Tuition Fee');
  const [newHeadAmount, setNewHeadAmount] = useState('');

  // Form state: evidence chronology entry
  const [newEntryDate, setNewEntryDate] = useState(referenceDate);
  const [newEntryOrigin, setNewEntryOrigin] = useState('user_entered');
  const [newEntryText, setNewEntryText] = useState('');

  // Form state: reviewer moderation
  const [actorRole, setActorRole] = useState(initialActorRole);
  const [actorJurisdiction, setActorJurisdiction] = useState(initialJurisdiction);
  const [reviewRecordId, setReviewRecordId] = useState('');
  const [reviewNewStatus, setReviewNewStatus] = useState('verified_official');
  const [reviewNote, setReviewNote] = useState('');

  const tabRefs = useRef([]);
  const t = getMessages(locale);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    saveWorkspaceDraft({
      locale,
      activeTab,
      jurisdiction,
      orders,
      selectedOrderId,
      receipt,
      savedReceipts,
      checkedIds,
      timeline,
      auditLog,
    });
  }, [
    locale,
    activeTab,
    jurisdiction,
    orders,
    selectedOrderId,
    receipt,
    savedReceipts,
    checkedIds,
    timeline,
    auditLog,
  ]);

  const authorityProfile = useMemo(
    () => getAuthorityProfile(jurisdiction),
    [jurisdiction],
  );
  const authorityOrders = useMemo(
    () => getOrdersForJurisdiction(orders, jurisdiction),
    [orders, jurisdiction],
  );
  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId],
  );
  const conflictingPair = useMemo(() => {
    if (!selectedOrder?.conflictingWithId) return null;
    return orders.find((o) => o.id === selectedOrder.conflictingWithId) || null;
  }, [orders, selectedOrder]);

  const checklist = useMemo(
    () => getChecklistForJurisdiction(jurisdiction),
    [jurisdiction],
  );
  const progress = useMemo(
    () => getChecklistProgress(checklist, checkedIds),
    [checklist, checkedIds],
  );

  const comparison = useMemo(
    () =>
      compareReceiptAgainstOrder({
        activeJurisdiction: jurisdiction,
        order: selectedOrder,
        receiptItems: receipt.receiptItems,
        partialPaymentINR: receipt.partialPaymentINR,
        referenceDate,
      }),
    [jurisdiction, selectedOrder, receipt, referenceDate],
  );

  const activeReviewRecord = useMemo(() => {
    if (reviewRecordId) {
      const found = orders.find((o) => o.id === reviewRecordId);
      if (found) return found;
    }
    return authorityOrders[0] || orders[0] || null;
  }, [orders, authorityOrders, reviewRecordId]);

  const clarificationMemo = useMemo(
    () =>
      buildRedactedClarificationMemo({
        jurisdictionProfile: authorityProfile,
        order: selectedOrder,
        receiptMeta: receipt,
        comparison,
        referenceDate,
      }),
    [authorityProfile, selectedOrder, receipt, comparison, referenceDate],
  );

  const textExport = useMemo(
    () =>
      buildTextSummaryExport({
        jurisdictionProfile: authorityProfile,
        order: selectedOrder,
        receiptMeta: receipt,
        comparison,
        checklist,
        checkedIds,
        timeline,
        referenceDate,
      }),
    [authorityProfile, selectedOrder, receipt, comparison, checklist, checkedIds, timeline, referenceDate],
  );

  const jsonExport = useMemo(
    () =>
      buildJsonSummaryExport({
        jurisdictionProfile: authorityProfile,
        order: selectedOrder,
        receiptMeta: receipt,
        comparison,
        checklist,
        checkedIds,
        timeline,
        auditLog,
        referenceDate,
      }),
    [authorityProfile, selectedOrder, receipt, comparison, checklist, checkedIds, timeline, auditLog, referenceDate],
  );

  const csvExport = useMemo(
    () => buildCsvComparisonExport(comparison, selectedOrder),
    [comparison, selectedOrder],
  );

  function notify(msg) {
    setErrorMessage('');
    setStatusMessage(msg);
  }

  function fail(msg) {
    setStatusMessage('');
    setErrorMessage(msg);
  }

  function handleJurisdictionChange(nextCode) {
    setJurisdiction(nextCode);
    setActorJurisdiction(nextCode);
    setNewOrder((prev) => ({ ...prev, jurisdiction: nextCode }));
    const nextOrders = getOrdersForJurisdiction(orders, nextCode);
    const activeDefault =
      nextOrders.find((o) => o.verificationStatus !== 'superseded') || nextOrders[0];
    setSelectedOrderId(activeDefault?.id || '');
    setReviewRecordId(activeDefault?.id || '');
    notify(
      `Switched to ${nextCode}. Rules, fee orders, and evidence checklist are strictly isolated to this jurisdiction.`,
    );
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleLoadScenario(scenarioId) {
    const scenario = SAMPLE_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    setJurisdiction(scenario.jurisdiction);
    setSelectedOrderId(scenario.orderId);
    setReceipt({
      receiptRef: scenario.receiptRef,
      receiptDate: scenario.receiptDate,
      academicYear: scenario.academicYear,
      schoolLabel: scenario.schoolLabel,
      campusLabel: scenario.campusLabel,
      gradeLabel: scenario.gradeLabel,
      paymentMode: scenario.paymentMode,
      partialPaymentINR: scenario.partialPaymentINR,
      receiptItems: scenario.receiptItems.map((i) => ({ ...i })),
      evidenceNotes: scenario.evidenceNotes,
    });
    notify(`Loaded fictional sample scenario: ${scenario.label}.`);
  }

  function handleAddReceiptItem(event) {
    event.preventDefault();
    const cleanHead = sanitizePlainText(newHeadName, 120);
    const parsedAmount = Number(newHeadAmount);
    if (!cleanHead) return fail('Enter a fee head name before adding.');
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      return fail('Receipt line-item amount must be a valid non-negative number.');
    }
    setReceipt((prev) => ({
      ...prev,
      receiptItems: [
        ...prev.receiptItems,
        {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          headName: cleanHead,
          amountINR: parsedAmount,
        },
      ],
    }));
    setNewHeadAmount('');
    notify(`Added receipt line item "${cleanHead}" (${formatInr(parsedAmount)}).`);
  }

  function handleRemoveReceiptItem(id) {
    setReceipt((prev) => ({
      ...prev,
      receiptItems: prev.receiptItems.filter((item) => item.id !== id),
    }));
  }

  function handleSaveReceiptSnapshot() {
    const dupes = detectDuplicateReceipt(savedReceipts, receipt);
    if (dupes.length > 0) {
      return fail(
        `Possible duplicate receipt detected: matches saved entry "${dupes[0].receiptRef}" dated ${dupes[0].receiptDate}.`,
      );
    }
    const snapshot = {
      id: `rcpt-${Date.now()}`,
      receiptRef: sanitizePlainText(receipt.receiptRef, 80) || 'UNREF',
      receiptDate: receipt.receiptDate,
      schoolLabel: sanitizePlainText(receipt.schoolLabel, 120),
      totalChargedINR: comparison.totalChargedINR,
      orderId: selectedOrderId,
      origin: 'user_entered',
    };
    setSavedReceipts((prev) => [snapshot, ...prev]);
    notify('Saved receipt comparison snapshot locally (marked as user-entered, not official status).');
  }

  function handleAddPublicOrder(event) {
    event.preventDefault();
    const candidate = {
      orderNumber: newOrder.orderNumber,
      title: newOrder.title,
      issuingAuthority: newOrder.issuingAuthority,
      jurisdiction: newOrder.jurisdiction,
      academicYear: newOrder.academicYear,
      sourceUrl: newOrder.sourceUrl,
      publishedDate: newOrder.publishedDate,
      effectiveFrom: newOrder.effectiveFrom,
      effectiveTo: newOrder.effectiveTo,
      notes: newOrder.notes,
      lineItems: [
        {
          headName: newOrder.headName || 'Tuition Fee',
          amountINR: newOrder.amountINR === '' ? NaN : Number(newOrder.amountINR),
          billingCycle: 'quarterly',
          mandatory: true,
        },
      ],
    };

    const validation = validateFeeOrderRecord(candidate, orders);
    if (!validation.isValid) {
      return fail(validation.errors.join(' '));
    }

    const created = {
      id: `ord-user-${Date.now()}`,
      orderNumber: sanitizePlainText(candidate.orderNumber, 120),
      title: sanitizePlainText(candidate.title, 200),
      issuingAuthority: sanitizePlainText(candidate.issuingAuthority, 200),
      jurisdiction: candidate.jurisdiction,
      jurisdictionLevel: getAuthorityProfile(candidate.jurisdiction)?.level || 'state',
      academicYear: candidate.academicYear,
      schoolCategory: 'Pending reviewer classification',
      sourceUrl: candidate.sourceUrl.trim(),
      publishedDate: candidate.publishedDate,
      effectiveFrom: candidate.effectiveFrom,
      effectiveTo: candidate.effectiveTo,
      lastVerified: referenceDate,
      verificationStatus: 'unverified',
      version: '1.0-submitted',
      supersedesId: null,
      conflictingWithId: null,
      missingPages: [],
      isSyntheticExample: false,
      origin: 'user_entered',
      notes: redactSensitiveText(sanitizePlainText(candidate.notes, 400)).text,
      lineItems: candidate.lineItems,
      amendmentHistory: [
        {
          date: referenceDate,
          version: '1.0-submitted',
          summary: 'Submitted as unverified public order record; pending reviewer check.',
          actorRole: 'citizen',
        },
      ],
    };

    setOrders((prev) => [created, ...prev]);
    setAuditLog((prev) => [
      {
        id: `aud-${Date.now()}`,
        timestamp: `${referenceDate}T12:00:00Z`,
        actorRole: 'citizen',
        jurisdiction: created.jurisdiction,
        recordId: created.id,
        action: 'ORDER_SUBMITTED',
        previousStatus: 'none',
        newStatus: 'unverified',
        note: `Submitted "${created.orderNumber}" for review.`,
      },
      ...prev,
    ]);
    setNewOrder((prev) => ({
      ...prev,
      orderNumber: '',
      title: '',
      issuingAuthority: '',
      sourceUrl: '',
      amountINR: '',
      notes: '',
    }));
    notify(
      `Submitted "${created.orderNumber}" as unverified. A reviewer must verify it against an official source.${validation.warnings.length ? ` Note: ${validation.warnings.join(' ')}` : ''}`,
    );
  }

  function handleAddTimelineEntry(event) {
    event.preventDefault();
    const cleanText = redactSensitiveText(sanitizePlainText(newEntryText, 300)).text;
    if (cleanText.length < 5) {
      return fail('Enter a short non-sensitive note (at least 5 characters) for the chronology.');
    }
    setTimeline((prev) =>
      [
        {
          id: `tl-${Date.now()}`,
          date: newEntryDate || referenceDate,
          origin: newEntryOrigin,
          text: cleanText,
        },
        ...prev,
      ].sort((a, b) => b.date.localeCompare(a.date)),
    );
    setNewEntryText('');
    notify('Added dated chronology entry (sensitive patterns redacted if present).');
  }

  function handleRemoveTimelineEntry(id) {
    setTimeline((prev) => prev.filter((item) => item.id !== id));
  }

  function handleReviewSubmit(event) {
    event.preventDefault();
    if (!activeReviewRecord) return fail('Select a record to review.');
    const outcome = applyReviewAction({
      actor: { role: actorRole, jurisdiction: actorJurisdiction },
      record: activeReviewRecord,
      newStatus: reviewNewStatus,
      note: reviewNote,
      timestamp: `${referenceDate}T12:00:00Z`,
    });
    if (!outcome.ok) return fail(outcome.error);
    setOrders((prev) =>
      prev.map((item) => (item.id === outcome.record.id ? outcome.record : item)),
    );
    setAuditLog((prev) => [outcome.auditEntry, ...prev]);
    setReviewNote('');
    notify(
      `Updated "${outcome.record.orderNumber}" status to ${outcome.record.verificationStatus} and recorded audit entry.`,
    );
  }

  async function handleCopy(text, label) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        notify(`${label} copied to clipboard.`);
      } else {
        notify(`${label} ready — select and copy from the preview box.`);
      }
    } catch {
      fail('Clipboard copy was blocked by the browser. Select and copy the preview manually.');
    }
  }

  function handleClearDraft() {
    clearWorkspaceDraft();
    setDraftRestoredNotice(false);
    setCheckedIds({});
    setSavedReceipts([]);
    setOrders(INITIAL_FEE_ORDERS.map((o) => ({ ...o })));
    setReceipt(getDefaultReceipt(jurisdiction));
    setTimeline([
      {
        id: 'tl-reset',
        date: referenceDate,
        origin: 'official_source_reference',
        text: 'Workspace draft cleared locally.',
      },
    ]);
    setAuditLog([...DEFAULT_AUDIT_LOG]);
    notify('Cleared local workspace draft and restored default fictional samples.');
  }

  function handleRetryConnectionCheck() {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      const offlineNow = !navigator.onLine;
      setIsOffline(offlineNow);
      notify(
        offlineNow
          ? 'Still offline. Local workspace features continue to work.'
          : 'Connection restored. External official portal links are reachable.',
      );
    }
  }

  const authorityHealth = authorityProfile
    ? evaluateOrderHealth(
        {
          ...authorityProfile,
          sourceUrl: authorityProfile.complaintPortalUrl,
          effectiveTo: '2027-12-31',
          missingPages: [],
        },
        referenceDate,
      )
    : null;

  return (
    <div className="sfdr-root">
      <a className="sfdr-skip-link" href="#sfdr-main-content">
        {t.skipLink}
      </a>

      <div className="sfdr-top-row sfdr-no-print">
        <Link className="sfdr-back-link" to="/learn">
          ← {t.backLink}
        </Link>
        <div className="sfdr-field" style={{ minWidth: '11rem' }}>
          <label htmlFor="sfdr-locale-select">Language / भाषा</label>
          <select
            id="sfdr-locale-select"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc.code} value={loc.code}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <header className="sfdr-header">
        <p className="sfdr-kicker">{t.kicker}</p>
        <h1>{t.title}</h1>
        <p className="sfdr-lead">{t.lead}</p>

        <div className="sfdr-banner sfdr-banner--warn" role="note">
          <strong>{t.nonOfficialBannerTitle}</strong>
          <p>{t.nonOfficialBannerBody}</p>
        </div>

        <div className="sfdr-banner sfdr-banner--ok" role="note">
          <p>{t.privacyBanner}</p>
        </div>

        {isOffline && (
          <div className="sfdr-banner sfdr-banner--danger" role="alert">
            <strong>Offline mode</strong>
            <p>{t.offlineBanner}</p>
            <div className="sfdr-actions sfdr-no-print">
              <button
                type="button"
                className="sfdr-btn sfdr-btn--secondary"
                onClick={handleRetryConnectionCheck}
              >
                Retry connection check
              </button>
            </div>
          </div>
        )}

        {draftRestoredNotice && (
          <div className="sfdr-banner sfdr-no-print" role="status">
            <p>
              Recovered your previous local browser draft. Clear it anytime from Summary &amp; Export.
            </p>
          </div>
        )}
      </header>

      <section className="sfdr-controls-bar sfdr-no-print" aria-label="Workspace controls">
        <div className="sfdr-field">
          <label htmlFor="sfdr-jurisdiction-select">{t.jurisdictionLabel}</label>
          <select
            id="sfdr-jurisdiction-select"
            value={jurisdiction}
            onChange={(e) => handleJurisdictionChange(e.target.value)}
          >
            {AUTHORITY_PROFILES.map((profile) => (
              <option key={profile.state} value={profile.state}>
                {profile.stateName} ({profile.state}) — {profile.committeeName}
              </option>
            ))}
          </select>
        </div>

        <div className="sfdr-field">
          <label htmlFor="sfdr-scenario-select">Load fictional demo scenario</label>
          <select
            id="sfdr-scenario-select"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleLoadScenario(e.target.value);
            }}
          >
            <option value="">Choose an illustrative sample...</option>
            {SAMPLE_SCENARIOS.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
            <span>{t.progressLabel}</span>
            <strong>
              {progress.percent}% ({progress.requiredCompleted}/{progress.requiredTotal} req.)
            </strong>
          </div>
          <div
            className="sfdr-progress-track"
            role="progressbar"
            aria-label={t.progressLabel}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
          >
            <span className="sfdr-progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      </section>

      <div
        className="sfdr-tablist sfdr-no-print"
        role="tablist"
        aria-label="Fee receipt dispute workflow steps"
      >
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`sfdr-tab-${key}`}
            type="button"
            role="tab"
            className="sfdr-tab"
            aria-selected={activeTab === key}
            aria-controls={`sfdr-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {t.tabs[key]}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="sfdr-banner sfdr-banner--danger" role="alert">
          <p>{errorMessage}</p>
        </div>
      )}
      <div className="sfdr-status-msg" role="status" aria-live="polite">
        {statusMessage}
      </div>

      <main id="sfdr-main-content">
        {/* TAB 1: AUTHORITY & TERMS */}
        {activeTab === 'overview' && (
          <section
            id="sfdr-panel-overview"
            role="tabpanel"
            aria-labelledby="sfdr-tab-overview"
            className="sfdr-panel"
          >
            <h2>Competent Authority Profile — {authorityProfile?.stateName || jurisdiction}</h2>
            <p className="sfdr-muted">
              Each state/UT follows its own law and committee structure. Rules from different jurisdictions are never merged into one checklist.
            </p>

            {authorityProfile && (
              <div className="sfdr-card" style={{ marginTop: '0.8rem' }}>
                <div className="sfdr-badges">
                  <span className="sfdr-badge sfdr-badge--muted">
                    Jurisdiction: {authorityProfile.state}
                  </span>
                  <span className={`sfdr-badge sfdr-badge--${authorityHealth?.meta.tone || 'muted'}`}>
                    {authorityHealth?.meta.label}
                  </span>
                  <span className="sfdr-badge sfdr-badge--muted">
                    Last verified: {authorityProfile.lastVerified}
                  </span>
                </div>
                <p><strong>Governing Act:</strong> {authorityProfile.actName}</p>
                <p><strong>Committee / Body:</strong> {authorityProfile.committeeName}</p>
                <p><strong>Chairperson Reference:</strong> {authorityProfile.chairperson}</p>
                <p><strong>Appeal Authority:</strong> {authorityProfile.appealAuthority}</p>
                <p>
                  <strong>Official Portal:</strong>{' '}
                  {isSafeHttpUrl(authorityProfile.complaintPortalUrl) ? (
                    <a
                      href={authorityProfile.complaintPortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {authorityProfile.complaintPortalUrl}
                    </a>
                  ) : (
                    <span>Unverified / Not published</span>
                  )}
                </p>
                <h3>Published Statutory Highlights (Reference Guidance)</h3>
                <ul className="sfdr-list">
                  {authorityProfile.keyRules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
                {authorityHealth?.warnings?.length > 0 && (
                  <div className="sfdr-banner sfdr-banner--warn" style={{ marginTop: '0.75rem' }}>
                    <strong>Freshness Alert</strong>
                    <p>{authorityHealth.warnings.join(' ')}</p>
                  </div>
                )}
              </div>
            )}

            <h3>Plain-Language Glossary</h3>
            <div className="sfdr-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                <article className="sfdr-card" key={entry.term}>
                  <strong>{entry.term}</strong>
                  <p className="sfdr-muted" style={{ margin: '0.35rem 0 0' }}>
                    {entry.plain}
                  </p>
                </article>
              ))}
            </div>

            <div className="sfdr-banner" style={{ marginTop: '1rem' }}>
              <strong>Related Tools on Civic Help Setu</strong>
              <p>
                {t.relatedNote}{' '}
                <Link to="/learn/public-school-scholarship-fee-waiver-comparison">
                  Scholarship &amp; Fee Waiver Comparison
                </Link>{' '}
                •{' '}
                <Link to="/fee-receipt-directory">
                  Fee &amp; Receipt Verification Directory
                </Link>
              </p>
            </div>
          </section>
        )}

        {/* TAB 2: PUBLISHED FEE ORDERS */}
        {activeTab === 'orders' && (
          <section
            id="sfdr-panel-orders"
            role="tabpanel"
            aria-labelledby="sfdr-tab-orders"
            className="sfdr-panel"
          >
            <h2>Published Fee Order Versions — {authorityProfile?.stateName}</h2>
            <p className="sfdr-muted">
              Superseded, conflicting, incomplete, unavailable, and stale orders remain visible for version history rather than being silently overwritten.
            </p>

            {authorityOrders.length === 0 ? (
              <div className="sfdr-empty">
                No published fee order records loaded for {jurisdiction}. Submit a public reference record below for review.
              </div>
            ) : (
              <div className="sfdr-grid" style={{ marginTop: '0.75rem' }}>
                {authorityOrders.map((order) => {
                  const health = evaluateOrderHealth(order, referenceDate);
                  const isActive = order.id === selectedOrderId;
                  return (
                    <article
                      key={order.id}
                      className={`sfdr-card ${isActive ? 'sfdr-card--active' : ''}`}
                    >
                      <div className="sfdr-badges">
                        <span className={`sfdr-badge sfdr-badge--${health.meta.tone}`}>
                          {health.meta.label}
                        </span>
                        <span className="sfdr-badge sfdr-badge--muted">v{order.version}</span>
                        <span className="sfdr-badge sfdr-badge--muted">{order.academicYear}</span>
                        {order.isSyntheticExample && (
                          <span className="sfdr-badge sfdr-badge--muted">Illustrative sample</span>
                        )}
                      </div>
                      <h3 style={{ marginTop: '0.2rem' }}>{order.title}</h3>
                      <p className="sfdr-muted">
                        <strong>Order Ref:</strong> {order.orderNumber}
                        <br />
                        <strong>Issuing Authority:</strong> {order.issuingAuthority}
                        <br />
                        <strong>Effective:</strong> {order.effectiveFrom} to {order.effectiveTo || 'Open'}
                        <br />
                        <strong>Last Verified:</strong> {order.lastVerified}
                      </p>
                      {isSafeHttpUrl(order.sourceUrl) && (
                        <p style={{ fontSize: '0.86rem' }}>
                          <a href={order.sourceUrl} target="_blank" rel="noopener noreferrer">
                            Open source portal ↗
                          </a>
                        </p>
                      )}
                      {health.warnings.length > 0 && (
                        <ul className="sfdr-list" style={{ color: '#fbbf24', fontSize: '0.84rem' }}>
                          {health.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      )}
                      <details style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
                        <summary>Version &amp; amendment history ({order.amendmentHistory?.length || 0})</summary>
                        <ul className="sfdr-list">
                          {(order.amendmentHistory || []).map((h, i) => (
                            <li key={`${order.id}-hist-${i}`}>
                              {h.date} (v{h.version}, {h.actorRole}): {h.summary}
                            </li>
                          ))}
                        </ul>
                      </details>
                      <div className="sfdr-actions sfdr-no-print">
                        <button
                          type="button"
                          className="sfdr-btn"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setActiveTab('compare');
                            notify(`Selected "${order.orderNumber}" for receipt comparison.`);
                          }}
                        >
                          {isActive ? 'Selected — Compare Receipt' : 'Use for Comparison'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <h3>Submit Public Fee Order Record (Validated, Duplicate-Checked)</h3>
            <p className="sfdr-muted">
              New submissions are always saved as <strong>Unverified</strong> until a reviewer confirms them against an official HTTPS source. Do not enter personal data.
            </p>
            <form onSubmit={handleAddPublicOrder} noValidate>
              <div className="sfdr-grid">
                <div className="sfdr-field">
                  <label htmlFor="ord-number">Order number / circular reference *</label>
                  <input
                    id="ord-number"
                    required
                    value={newOrder.orderNumber}
                    onChange={(e) => setNewOrder((p) => ({ ...p, orderNumber: e.target.value }))}
                    placeholder="e.g. UP-DFRC/2026-27/12"
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-title">Order title *</label>
                  <input
                    id="ord-title"
                    required
                    value={newOrder.title}
                    onChange={(e) => setNewOrder((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Annual Fee Cap Circular AY 2026-27"
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-authority">Issuing authority *</label>
                  <input
                    id="ord-authority"
                    required
                    value={newOrder.issuingAuthority}
                    onChange={(e) => setNewOrder((p) => ({ ...p, issuingAuthority: e.target.value }))}
                    placeholder="e.g. District Fee Regulatory Committee"
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-jurisdiction">Jurisdiction *</label>
                  <select
                    id="ord-jurisdiction"
                    value={newOrder.jurisdiction}
                    onChange={(e) => setNewOrder((p) => ({ ...p, jurisdiction: e.target.value }))}
                  >
                    {AUTHORITY_PROFILES.map((p) => (
                      <option key={p.state} value={p.state}>
                        {p.stateName} ({p.state})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-year">Academic year (YYYY-YY) *</label>
                  <input
                    id="ord-year"
                    value={newOrder.academicYear}
                    onChange={(e) => setNewOrder((p) => ({ ...p, academicYear: e.target.value }))}
                    placeholder="2026-27"
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-url">Official HTTPS source URL *</label>
                  <input
                    id="ord-url"
                    type="url"
                    value={newOrder.sourceUrl}
                    onChange={(e) => setNewOrder((p) => ({ ...p, sourceUrl: e.target.value }))}
                    placeholder="https://example.gov.in/order.pdf"
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-pub">Published date *</label>
                  <input
                    id="ord-pub"
                    type="date"
                    value={newOrder.publishedDate}
                    onChange={(e) => setNewOrder((p) => ({ ...p, publishedDate: e.target.value }))}
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-eff-from">Effective from *</label>
                  <input
                    id="ord-eff-from"
                    type="date"
                    value={newOrder.effectiveFrom}
                    onChange={(e) => setNewOrder((p) => ({ ...p, effectiveFrom: e.target.value }))}
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-eff-to">Effective to</label>
                  <input
                    id="ord-eff-to"
                    type="date"
                    value={newOrder.effectiveTo}
                    onChange={(e) => setNewOrder((p) => ({ ...p, effectiveTo: e.target.value }))}
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-head">Primary fee head *</label>
                  <input
                    id="ord-head"
                    list="sfdr-head-options"
                    value={newOrder.headName}
                    onChange={(e) => setNewOrder((p) => ({ ...p, headName: e.target.value }))}
                  />
                  <datalist id="sfdr-head-options">
                    {STANDARD_FEE_HEAD_OPTIONS.map((h) => (
                      <option key={h} value={h} />
                    ))}
                  </datalist>
                </div>
                <div className="sfdr-field">
                  <label htmlFor="ord-amount">Amount (INR) *</label>
                  <input
                    id="ord-amount"
                    type="number"
                    min="0"
                    value={newOrder.amountINR}
                    onChange={(e) => setNewOrder((p) => ({ ...p, amountINR: e.target.value }))}
                    placeholder="15000"
                  />
                </div>
              </div>
              <div className="sfdr-field" style={{ marginTop: '0.6rem' }}>
                <label htmlFor="ord-notes">Public notes (no personal identifiers)</label>
                <textarea
                  id="ord-notes"
                  rows={2}
                  maxLength={400}
                  value={newOrder.notes}
                  onChange={(e) => setNewOrder((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>
              <div className="sfdr-actions">
                <button type="submit" className="sfdr-btn">
                  Validate &amp; Submit Order Record
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 3: COMPARE RECEIPT */}
        {activeTab === 'compare' && (
          <section
            id="sfdr-panel-compare"
            role="tabpanel"
            aria-labelledby="sfdr-tab-compare"
            className="sfdr-panel"
          >
            <h2>Compare Receipt Against Published Fee Order</h2>
            <p className="sfdr-muted">
              Arithmetic comparison only — identifies differences and unlisted heads. Never a legal finding of illegality.
            </p>

            <div className="sfdr-field" style={{ maxWidth: '34rem', marginTop: '0.6rem' }}>
              <label htmlFor="cmp-order-select">Selected published fee order</label>
              <select
                id="cmp-order-select"
                value={selectedOrderId}
                onChange={(e) => setSelectedOrderId(e.target.value)}
              >
                <option value="">-- Select an order --</option>
                {orders.map((order) => (
                  <option key={order.id} value={order.id}>
                    [{order.jurisdiction}] {order.orderNumber} — {order.title}
                  </option>
                ))}
              </select>
            </div>

            {comparison.isComparisonBlocked && (
              <div className="sfdr-banner sfdr-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
                <strong>Jurisdiction Boundary Warning</strong>
                <p>{comparison.boundary.message}</p>
              </div>
            )}

            {comparison.orderHealth.warnings.length > 0 && (
              <div className="sfdr-banner sfdr-banner--warn" style={{ marginTop: '0.75rem' }}>
                <strong>Order Source Caution ({comparison.orderHealth.meta.label})</strong>
                <p>{comparison.orderHealth.warnings.join(' ')}</p>
              </div>
            )}

            {conflictingPair && (
              <div className="sfdr-banner sfdr-banner--danger" style={{ marginTop: '0.75rem' }}>
                <strong>Side-by-Side Conflict Notice</strong>
                <p>
                  {selectedOrder.orderNumber} conflicts with {conflictingPair.orderNumber}. Compare both circulars carefully and ask the issuing office to confirm in writing.
                </p>
              </div>
            )}

            <h3>Non-Identifying Receipt Metadata</h3>
            <div className="sfdr-grid">
              <div className="sfdr-field">
                <label htmlFor="rcpt-ref">Receipt reference (masked in exports)</label>
                <input
                  id="rcpt-ref"
                  value={receipt.receiptRef}
                  onChange={(e) => setReceipt((p) => ({ ...p, receiptRef: e.target.value }))}
                />
              </div>
              <div className="sfdr-field">
                <label htmlFor="rcpt-date">Receipt date</label>
                <input
                  id="rcpt-date"
                  type="date"
                  value={receipt.receiptDate}
                  onChange={(e) => setReceipt((p) => ({ ...p, receiptDate: e.target.value }))}
                />
              </div>
              <div className="sfdr-field">
                <label htmlFor="rcpt-school">School label (no student ID)</label>
                <input
                  id="rcpt-school"
                  value={receipt.schoolLabel}
                  onChange={(e) => setReceipt((p) => ({ ...p, schoolLabel: e.target.value }))}
                />
              </div>
              <div className="sfdr-field">
                <label htmlFor="rcpt-partial">Partial payment / credit already paid (INR)</label>
                <input
                  id="rcpt-partial"
                  type="number"
                  min="0"
                  value={receipt.partialPaymentINR}
                  onChange={(e) =>
                    setReceipt((p) => ({ ...p, partialPaymentINR: Number(e.target.value) || 0 }))
                  }
                />
              </div>
            </div>

            <h3>Receipt Line Items</h3>
            {receipt.receiptItems.map((item) => (
              <div className="sfdr-line-item-row" key={item.id}>
                <div className="sfdr-field">
                  <label htmlFor={`head-${item.id}`}>Fee head</label>
                  <input
                    id={`head-${item.id}`}
                    value={item.headName}
                    onChange={(e) =>
                      setReceipt((p) => ({
                        ...p,
                        receiptItems: p.receiptItems.map((ri) =>
                          ri.id === item.id ? { ...ri, headName: e.target.value } : ri,
                        ),
                      }))
                    }
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor={`amt-${item.id}`}>Amount (INR)</label>
                  <input
                    id={`amt-${item.id}`}
                    type="number"
                    min="0"
                    value={item.amountINR}
                    onChange={(e) =>
                      setReceipt((p) => ({
                        ...p,
                        receiptItems: p.receiptItems.map((ri) =>
                          ri.id === item.id
                            ? { ...ri, amountINR: Number(e.target.value) || 0 }
                            : ri,
                        ),
                      }))
                    }
                  />
                </div>
                <button
                  type="button"
                  className="sfdr-btn sfdr-btn--secondary sfdr-no-print"
                  onClick={() => handleRemoveReceiptItem(item.id)}
                >
                  Remove
                </button>
              </div>
            ))}

            <form onSubmit={handleAddReceiptItem} className="sfdr-line-item-row sfdr-no-print">
              <div className="sfdr-field">
                <label htmlFor="new-rcpt-head">Add fee head</label>
                <input
                  id="new-rcpt-head"
                  list="sfdr-rcpt-head-options"
                  value={newHeadName}
                  onChange={(e) => setNewHeadName(e.target.value)}
                />
                <datalist id="sfdr-rcpt-head-options">
                  {STANDARD_FEE_HEAD_OPTIONS.map((h) => (
                    <option key={h} value={h} />
                  ))}
                </datalist>
              </div>
              <div className="sfdr-field">
                <label htmlFor="new-rcpt-amt">Amount (INR)</label>
                <input
                  id="new-rcpt-amt"
                  type="number"
                  min="0"
                  value={newHeadAmount}
                  onChange={(e) => setNewHeadAmount(e.target.value)}
                  placeholder="2400"
                />
              </div>
              <button type="submit" className="sfdr-btn">
                Add Item
              </button>
            </form>

            <div className="sfdr-stat-row">
              <div className="sfdr-stat">
                <span>Selected Order Total</span>
                <strong>{formatInr(comparison.totalSanctionedINR)}</strong>
              </div>
              <div className="sfdr-stat">
                <span>Receipt Total Charged</span>
                <strong>{formatInr(comparison.totalChargedINR)}</strong>
              </div>
              <div className="sfdr-stat">
                <span>Net Arithmetic Variance</span>
                <strong>{formatInr(comparison.netVarianceINR)}</strong>
              </div>
              <div className="sfdr-stat">
                <span>After Partial Payment</span>
                <strong>{formatInr(comparison.netBalanceAfterPartialINR)}</strong>
              </div>
            </div>

            <div className="sfdr-table-wrap">
              <table className="sfdr-table">
                <thead>
                  <tr>
                    <th>Fee Head</th>
                    <th>Observation</th>
                    <th>Order Amount</th>
                    <th>Receipt Amount</th>
                    <th>Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.discrepancies.map((d) => (
                    <tr key={`disc-${d.headName}`}>
                      <td>{d.headName}</td>
                      <td>{d.nature === 'SURCHARGE_OR_HIKE' ? 'Higher than selected order' : 'Lower than selected order'}</td>
                      <td>{formatInr(d.sanctionedAmountINR)}</td>
                      <td>{formatInr(d.chargedAmountINR)}</td>
                      <td>{formatInr(d.differenceINR)}</td>
                    </tr>
                  ))}
                  {comparison.unexplainedCharges.map((u) => (
                    <tr key={`unex-${u.headName}`}>
                      <td>{u.headName}</td>
                      <td>Not listed in selected published order</td>
                      <td>₹0</td>
                      <td>{formatInr(u.amountChargedINR)}</td>
                      <td>{formatInr(u.amountChargedINR)}</td>
                    </tr>
                  ))}
                  {comparison.notBilledOnReceipt.map((n) => (
                    <tr key={`nb-${n.headName}`}>
                      <td>{n.headName}</td>
                      <td>{n.mandatory ? 'On order, not billed on this receipt' : 'Optional head, not billed'}</td>
                      <td>{formatInr(n.orderAmountINR)}</td>
                      <td>₹0</td>
                      <td>{formatInr(-n.orderAmountINR)}</td>
                    </tr>
                  ))}
                  {comparison.discrepancies.length === 0 &&
                    comparison.unexplainedCharges.length === 0 &&
                    comparison.notBilledOnReceipt.length === 0 && (
                      <tr>
                        <td colSpan={5}>All listed heads match the selected order amount.</td>
                      </tr>
                    )}
                </tbody>
              </table>
            </div>

            <div className="sfdr-actions sfdr-no-print">
              <button type="button" className="sfdr-btn" onClick={handleSaveReceiptSnapshot}>
                Save Snapshot (Duplicate-Checked)
              </button>
              <span className="sfdr-muted" style={{ alignSelf: 'center' }}>
                Saved snapshots: {savedReceipts.length} (local browser only)
              </span>
            </div>
          </section>
        )}

        {/* TAB 4: EVIDENCE & LOG */}
        {activeTab === 'evidence' && (
          <section
            id="sfdr-panel-evidence"
            role="tabpanel"
            aria-labelledby="sfdr-tab-evidence"
            className="sfdr-panel"
          >
            <h2>Evidence Checklist — {authorityProfile?.stateName}</h2>
            <p className="sfdr-muted">
              Distinguishes required versus optional preparation items for this specific jurisdiction. Checking an item does not confirm official acceptance.
            </p>

            <ul className="sfdr-checklist">
              {checklist.map((item) => (
                <li key={item.id}>
                  <label className="sfdr-check-item">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedIds[item.id])}
                      onChange={(e) =>
                        setCheckedIds((prev) => ({
                          ...prev,
                          [item.id]: e.target.checked,
                        }))
                      }
                    />
                    <div>
                      <strong>{item.label}</strong>{' '}
                      <span className={`sfdr-badge ${item.required ? 'sfdr-badge--warn' : 'sfdr-badge--muted'}`}>
                        {item.required ? 'Required' : 'Optional'}
                      </span>
                      <div className="sfdr-muted">
                        {item.guidance} <em>({item.sourceTag})</em>
                      </div>
                    </div>
                  </label>
                </li>
              ))}
            </ul>

            <h3>Dated Evidence Chronology (User-Entered vs. Official Reference)</h3>
            <form onSubmit={handleAddTimelineEntry} className="sfdr-no-print">
              <div className="sfdr-grid">
                <div className="sfdr-field">
                  <label htmlFor="tl-date">Date</label>
                  <input
                    id="tl-date"
                    type="date"
                    value={newEntryDate}
                    onChange={(e) => setNewEntryDate(e.target.value)}
                  />
                </div>
                <div className="sfdr-field">
                  <label htmlFor="tl-origin">Entry origin label</label>
                  <select
                    id="tl-origin"
                    value={newEntryOrigin}
                    onChange={(e) => setNewEntryOrigin(e.target.value)}
                  >
                    <option value="user_entered">User-entered note (NOT official status)</option>
                    <option value="official_source_reference">Official source reference link/notice</option>
                  </select>
                </div>
              </div>
              <div className="sfdr-field" style={{ marginTop: '0.55rem' }}>
                <label htmlFor="tl-text">Summary (do not include Aadhaar, OTP, phone, or bank numbers)</label>
                <textarea
                  id="tl-text"
                  rows={2}
                  maxLength={300}
                  value={newEntryText}
                  onChange={(e) => setNewEntryText(e.target.value)}
                  placeholder="Example: Sent written clarification request to school office; awaiting circular citation."
                />
              </div>
              <div className="sfdr-actions">
                <button type="submit" className="sfdr-btn">
                  Add Chronology Entry
                </button>
              </div>
            </form>

            {timeline.length === 0 ? (
              <div className="sfdr-empty">No chronology entries yet.</div>
            ) : (
              <ul className="sfdr-checklist">
                {timeline.map((entry) => (
                  <li className="sfdr-card" key={entry.id}>
                    <div className="sfdr-badges">
                      <span className="sfdr-badge sfdr-badge--muted">{entry.date}</span>
                      <span
                        className={`sfdr-badge ${entry.origin === 'official_source_reference' ? 'sfdr-badge--ok' : 'sfdr-badge--warn'}`}
                      >
                        {entry.origin === 'official_source_reference'
                          ? 'Official source reference'
                          : 'User-entered note (not official status)'}
                      </span>
                    </div>
                    <p style={{ margin: '0.2rem 0 0.5rem' }}>{entry.text}</p>
                    <button
                      type="button"
                      className="sfdr-btn sfdr-btn--secondary sfdr-no-print"
                      onClick={() => handleRemoveTimelineEntry(entry.id)}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* TAB 5: REVIEW & AUDIT */}
        {activeTab === 'review' && (
          <section
            id="sfdr-panel-review"
            role="tabpanel"
            aria-labelledby="sfdr-tab-review"
            className="sfdr-panel"
          >
            <h2>Review Controls &amp; Auditable Change History</h2>
            <p className="sfdr-muted">
              Role-gated local simulation demonstrating permission checks: citizen roles cannot approve or alter verification status; reviewers must match the record jurisdiction.
            </p>

            <form onSubmit={handleReviewSubmit} className="sfdr-card" noValidate>
              <div className="sfdr-grid">
                <div className="sfdr-field">
                  <label htmlFor="rev-role">Simulated actor role</label>
                  <select
                    id="rev-role"
                    value={actorRole}
                    onChange={(e) => setActorRole(e.target.value)}
                  >
                    <option value="citizen">Citizen (read-only on review status)</option>
                    <option value="reviewer">Reviewer (jurisdiction-scoped)</option>
                    <option value="moderator">Moderator (jurisdiction-scoped)</option>
                    <option value="admin">Admin (all jurisdictions)</option>
                  </select>
                </div>
                <div className="sfdr-field">
                  <label htmlFor="rev-actor-jur">Reviewer assigned jurisdiction</label>
                  <select
                    id="rev-actor-jur"
                    value={actorJurisdiction}
                    onChange={(e) => setActorJurisdiction(e.target.value)}
                  >
                    {AUTHORITY_PROFILES.map((p) => (
                      <option key={p.state} value={p.state}>
                        {p.stateName} ({p.state})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sfdr-field">
                  <label htmlFor="rev-record">Order record to review</label>
                  <select
                    id="rev-record"
                    value={activeReviewRecord?.id || ''}
                    onChange={(e) => setReviewRecordId(e.target.value)}
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        [{o.jurisdiction}] {o.orderNumber} ({o.verificationStatus})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sfdr-field">
                  <label htmlFor="rev-status">New verification status</label>
                  <select
                    id="rev-status"
                    value={reviewNewStatus}
                    onChange={(e) => setReviewNewStatus(e.target.value)}
                  >
                    {REVIEW_STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeReviewRecord && !canReviewRecord({ role: actorRole, jurisdiction: actorJurisdiction }, activeReviewRecord).allowed && (
                <div className="sfdr-banner sfdr-banner--warn" style={{ marginTop: '0.7rem' }}>
                  <p>
                    {canReviewRecord({ role: actorRole, jurisdiction: actorJurisdiction }, activeReviewRecord).reason}
                  </p>
                </div>
              )}

              <div className="sfdr-field" style={{ marginTop: '0.6rem' }}>
                <label htmlFor="rev-note">Reviewer note (redacted before audit logging)</label>
                <textarea
                  id="rev-note"
                  rows={2}
                  maxLength={400}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Document source check, missing page note, or reason for flagging."
                />
              </div>
              <div className="sfdr-actions">
                <button type="submit" className="sfdr-btn">
                  Apply Review Decision
                </button>
              </div>
            </form>

            <h3>Audit Trail (Append-Only Local Log)</h3>
            <div className="sfdr-table-wrap">
              <table className="sfdr-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Role</th>
                    <th>Jurisdiction</th>
                    <th>Action</th>
                    <th>Transition</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLog.map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.timestamp.slice(0, 10)}</td>
                      <td>{entry.actorRole}</td>
                      <td>{entry.jurisdiction}</td>
                      <td>{entry.action}</td>
                      <td>{entry.previousStatus} → {entry.newStatus}</td>
                      <td>{entry.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 6: SUMMARY & EXPORT */}
        {activeTab === 'export' && (
          <section
            id="sfdr-panel-export"
            role="tabpanel"
            aria-labelledby="sfdr-tab-export"
            className="sfdr-panel"
          >
            <h2>Privacy-Redacted Printable Summary &amp; Clarification Memo</h2>
            <p className="sfdr-muted">
              Every export strips/masks receipt references and redacts Aadhaar, PAN, phone, email, OTP, password, UPI, bank account, and labeled personal identifiers.
            </p>

            <div className="sfdr-field" style={{ marginTop: '0.6rem' }}>
              <label htmlFor="exp-notes">Additional preparation notes (redacted in exports)</label>
              <textarea
                id="exp-notes"
                rows={2}
                maxLength={600}
                value={receipt.evidenceNotes}
                onChange={(e) => setReceipt((p) => ({ ...p, evidenceNotes: e.target.value }))}
              />
            </div>

            <h3>Export Preview (Redacted Text Summary)</h3>
            <pre className="sfdr-pre" data-testid="export-preview">
              {textExport}
            </pre>

            <div className="sfdr-actions sfdr-no-print">
              <button
                type="button"
                className="sfdr-btn"
                onClick={() => triggerDownload('school-fee-comparison-summary.txt', textExport, 'text/plain')}
              >
                Download .txt
              </button>
              <button
                type="button"
                className="sfdr-btn sfdr-btn--secondary"
                onClick={() => triggerDownload('school-fee-comparison-summary.json', jsonExport, 'application/json')}
              >
                Download .json
              </button>
              <button
                type="button"
                className="sfdr-btn sfdr-btn--secondary"
                onClick={() => triggerDownload('school-fee-comparison-lines.csv', csvExport, 'text/csv')}
              >
                Download .csv
              </button>
              <button
                type="button"
                className="sfdr-btn sfdr-btn--secondary"
                onClick={() => handleCopy(textExport, 'Redacted summary')}
              >
                Copy Summary
              </button>
              <button
                type="button"
                className="sfdr-btn sfdr-btn--secondary"
                onClick={() => typeof window !== 'undefined' && window.print?.()}
              >
                Print Summary
              </button>
              <button
                type="button"
                className="sfdr-btn sfdr-btn--danger"
                onClick={handleClearDraft}
              >
                Clear Local Draft
              </button>
            </div>

            <h3>Neutral Principal Clarification Memo Draft</h3>
            <pre className="sfdr-pre">{clarificationMemo}</pre>
            <div className="sfdr-actions sfdr-no-print">
              <button
                type="button"
                className="sfdr-btn sfdr-btn--secondary"
                onClick={() => handleCopy(clarificationMemo, 'Clarification memo')}
              >
                Copy Clarification Memo
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
