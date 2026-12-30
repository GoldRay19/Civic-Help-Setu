import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ACCESSIBILITY_FIELD_LABELS,
  DISRUPTION_TYPES,
  ESCALATION_LADDER,
  GUIDE_META,
  JURISDICTION_LABELS,
  NATIONAL_CHANNELS,
  OFFICIAL_SOURCES,
  PASSENGER_GROUPS,
} from './catalog.js';
import {
  buildEmergencyCardText,
  buildGapReportDraft,
  evaluateSourceFreshness,
  exportStationsToCsv,
  getDisruptionActionPlan,
} from './engine.js';
import {
  detectSensitiveSignals,
  sanitizeOfficialUrl,
  sanitizePublicHelplineHref,
} from './privacy.js';
import {
  ALLOWED_GAP_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  validateGapReportInput,
} from './schema.js';
import { GLOSSARY_TERMS } from './translations.js';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../../utils/printHtml.js';

function getStatusBadgeClass(status) {
  if (status === 'verified') return 'ersa-badge ersa-badge--verified';
  if (status === 'unavailable' || status === 'outdated' || status === 'future_date') {
    return 'ersa-badge ersa-badge--error';
  }
  if (status === 'stale' || status === 'missing_date' || status === 'incomplete' || status === 'review_due') {
    return 'ersa-badge ersa-badge--warning';
  }
  return 'ersa-badge ersa-badge--neutral';
}

export function StationLookupPanel({
  filteredStations,
  filters,
  onFilterChange,
  onResetFilters,
  selectedStationId,
  onSelectStation,
  copy,
  language,
  onExportCsv,
}) {
  const isHi = language === 'hi';
  const staleCount = filteredStations.filter(
    (item) =>
      item.freshness.isStale ||
      item.freshness.isOutdatedContact ||
      item.freshness.isMissingDate ||
      item.freshness.isFutureDate,
  ).length;
  const unavailableCount = filteredStations.filter((item) => item.freshness.isUnavailable).length;

  return (
    <section className="ersa-panel" aria-labelledby="ersa-lookup-heading">
      <div>
        <h2 id="ersa-lookup-heading" className="ersa-section-title">
          {isHi ? 'स्टेशन निर्देशिका खोजें' : 'Look up a railway station'}
        </h2>
        <p className="ersa-muted">
          {isHi
            ? 'नाम, स्टेशन कोड (जैसे NDLS, CSMT, MAS), शहर, ज़ोन या डेटा स्थिति से खोजें।'
            : 'Search by station name, code (e.g., NDLS, CSMT, MAS), city, zone, or verification status. QA edge-case fixtures demonstrate outdated contacts, missing accessibility details, unavailable sources, and out-of-scope operators.'}
        </p>
      </div>

      <div className="ersa-card" role="search" aria-label="Station lookup filters">
        <div className="ersa-filters">
          <div className="ersa-field">
            <label htmlFor="ersa-search-input">
              {isHi ? 'स्टेशन नाम, कोड या शहर' : 'Station name, code, or city'}
            </label>
            <input
              id="ersa-search-input"
              type="search"
              value={filters.query}
              onChange={(e) => onFilterChange({ query: e.target.value })}
              placeholder={isHi ? 'जैसे NDLS, Mumbai, Howrah' : 'e.g., NDLS, Mumbai, EX-OUT'}
            />
          </div>

          <div className="ersa-field">
            <label htmlFor="ersa-zone-select">{isHi ? 'रेलवे ज़ोन' : 'Railway zone'}</label>
            <select
              id="ersa-zone-select"
              value={filters.zoneCode}
              onChange={(e) => onFilterChange({ zoneCode: e.target.value })}
            >
              <option value="ALL">{isHi ? 'सभी ज़ोन' : 'All zones'}</option>
              <option value="NR">NR — Northern</option>
              <option value="CR">CR — Central</option>
              <option value="WR">WR — Western</option>
              <option value="SR">SR — Southern</option>
              <option value="ER">ER — Eastern</option>
              <option value="SCR">SCR — South Central</option>
            </select>
          </div>

          <div className="ersa-field">
            <label htmlFor="ersa-group-select">{isHi ? 'यात्री समूह' : 'Passenger group'}</label>
            <select
              id="ersa-group-select"
              value={filters.passengerGroup}
              onChange={(e) => onFilterChange({ passengerGroup: e.target.value })}
            >
              <option value="all">{isHi ? 'सभी समूह' : 'All passenger groups'}</option>
              {PASSENGER_GROUPS.map((group) => (
                <option key={group.id} value={group.id}>
                  {isHi ? group.labelHi : group.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div className="ersa-field">
            <label htmlFor="ersa-status-select">{isHi ? 'डेटा स्थिति' : 'Verification status'}</label>
            <select
              id="ersa-status-select"
              value={filters.statusFilter}
              onChange={(e) => onFilterChange({ statusFilter: e.target.value })}
            >
              <option value="all">{isHi ? 'सभी रिकॉर्ड' : 'All records'}</option>
              <option value="verified">{isHi ? 'सत्यापित पोर्टल' : 'Verified portal'}</option>
              <option value="stale_or_outdated">
                {isHi ? 'पुराने / बिना तिथि' : 'Outdated / stale / missing date'}
              </option>
              <option value="missing_accessibility">
                {isHi ? 'अधूरे सुलभता विवरण' : 'Missing accessibility details'}
              </option>
              <option value="unavailable">{isHi ? 'स्रोत अनुपलब्ध' : 'Unavailable source'}</option>
              <option value="out_of_scope">{isHi ? 'क्षेत्राधिकार बाहर' : 'Out of scope (Metro)'}</option>
            </select>
          </div>
        </div>

        <div className="ersa-actions">
          <label className="ersa-check">
            <input
              type="checkbox"
              checked={filters.includeExamples}
              onChange={(e) => onFilterChange({ includeExamples: e.target.checked })}
            />
            <span>
              {isHi
                ? 'QA परीक्षण उदाहरण दिखाएं (पुराने संपर्क / अधूरे विवरण / अनुपलब्ध स्रोत)'
                : 'Include QA edge-case fixtures (outdated, missing, unavailable, metro)'}
            </span>
          </label>
          <button type="button" className="ersa-btn" onClick={onResetFilters}>
            {isHi ? 'फ़िल्टर रीसेट करें' : 'Reset filters'}
          </button>
          <button
            type="button"
            className="ersa-btn ersa-no-print"
            onClick={() => onExportCsv(exportStationsToCsv(filteredStations))}
          >
            {isHi ? 'सुरक्षित CSV डाउनलोड' : 'Download safe CSV'}
          </button>
        </div>
      </div>

      {staleCount > 0 && (
        <div className="ersa-banner ersa-banner--warning" role="status">
          <strong>{copy.staleBannerTitle} ({staleCount}):</strong> {copy.staleBannerBody}
        </div>
      )}

      {unavailableCount > 0 && (
        <div className="ersa-banner ersa-banner--error" role="status">
          <strong>{copy.unavailableTitle} ({unavailableCount}):</strong> {copy.unavailableBody}
        </div>
      )}

      {filteredStations.length === 0 ? (
        <EmptyState
          title={isHi ? 'कोई स्टेशन नहीं मिला' : 'No matching stations found'}
          message={
            isHi
              ? 'कृपया खोज शब्द बदलें या फ़िल्टर रीसेट करें। लाइव आपात सहायता के लिए 139 या 112 पर कॉल करें।'
              : 'No stations in this curated directory match your filters. Try resetting filters. For urgent assistance, call 139 or 112.'
          }
          provenanceNote="This directory does not query live station databases."
          actionLabel={isHi ? 'फ़िल्टर रीसेट करें' : 'Reset filters'}
          onAction={onResetFilters}
        />
      ) : (
        <div className="ersa-grid">
          {filteredStations.map((item) => {
            const { station, freshness, accessibility, warnings, safeSourceUrl, jurisdictionLabel } = item;
            const isSelected = station.id === selectedStationId;
            const cardClass = [
              'ersa-card',
              isSelected ? 'ersa-card--selected' : '',
              freshness.isUnavailable ? 'ersa-card--unavailable' : freshness.isStale ? 'ersa-card--stale' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <article key={station.id} className={cardClass} aria-labelledby={`stn-title-${station.id}`}>
                <div className="ersa-card__header">
                  <div>
                    <h3 id={`stn-title-${station.id}`} className="ersa-card__title">
                      {station.name} ({station.code})
                    </h3>
                    <p className="ersa-muted">
                      {station.city}, {station.state} · {station.zoneName} ({station.zoneCode}) · {station.division}
                    </p>
                  </div>
                  <div className="ersa-badges">
                    <span className={getStatusBadgeClass(freshness.status)}>
                      Status: {freshness.label}
                    </span>
                    {station.dataKind === 'illustrative_edge_case' && (
                      <span className="ersa-badge ersa-badge--warning">QA Edge-Case Fixture</span>
                    )}
                    {!station.covered && (
                      <span className="ersa-badge ersa-badge--error">Out of Scope</span>
                    )}
                  </div>
                </div>

                <ul className="ersa-meta-list">
                  <li>
                    <strong>{isHi ? 'क्षेत्राधिकार:' : 'Jurisdiction:'}</strong> {jurisdictionLabel}
                  </li>
                  <li>
                    <strong>{isHi ? 'अंतिम सत्यापन तिथि:' : 'Last verified date:'}</strong>{' '}
                    {station.lastVerifiedDate || (isHi ? 'तिथि उपलब्ध नहीं' : 'Missing date')}
                  </li>
                  <li>
                    <strong>{isHi ? 'आधिकारिक स्रोत:' : 'Official source:'}</strong>{' '}
                    {safeSourceUrl ? (
                      <a
                        className="ersa-link"
                        href={safeSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {safeSourceUrl}
                      </a>
                    ) : (
                      <span>{isHi ? 'स्रोत अनुपलब्ध (कोई HTTPS लिंक नहीं)' : 'Unavailable — no valid HTTPS source URL'}</span>
                    )}
                  </li>
                </ul>

                <p className="ersa-muted">
                  <strong>{isHi ? 'उपलब्धता सूचना:' : 'Availability:'}</strong> {copy.noStaffClaim}
                </p>

                {freshness.isUnavailable && (
                  <div className="ersa-banner ersa-banner--error" role="alert">
                    <strong>{copy.unavailableTitle}:</strong> {copy.unavailableBody}{' '}
                    <a className="ersa-link" href="tel:139">139</a> ·{' '}
                    <a className="ersa-link" href="tel:112">112</a> ·{' '}
                    <a className="ersa-link" href="https://railmadad.indianrailways.gov.in/" target="_blank" rel="noopener noreferrer">
                      RailMadad
                    </a> ·{' '}
                    <a className="ersa-link" href="https://enquiry.indianrail.gov.in/" target="_blank" rel="noopener noreferrer">
                      NTES
                    </a>
                  </div>
                )}

                {warnings
                  .filter((w) => w.code !== 'SOURCE_UNAVAILABLE')
                  .map((warning) => (
                    <div key={warning.code} className="ersa-banner ersa-banner--warning" role="note">
                      <strong>{warning.code.replaceAll('_', ' ')}:</strong> {warning.message}
                    </div>
                  ))}

                <p className="ersa-muted">{station.localDeskNote}</p>
                <p className="ersa-muted">{station.welfareGuidanceNote}</p>

                <div>
                  <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.94rem' }}>
                    {isHi ? 'सुलभता एवं सहायता बिंदु स्थिति' : 'Accessibility & help-point verification status'}
                  </h4>
                  <ul className="ersa-access-grid">
                    {Object.entries(station.accessibilityDetails || {}).map(([key, detail]) => {
                      const labelObj = ACCESSIBILITY_FIELD_LABELS[key];
                      const fieldLabel = isHi ? labelObj?.hi || key : labelObj?.en || key;
                      return (
                        <li key={key} className="ersa-access-item">
                          <strong>{fieldLabel}</strong> — <span>[{detail.status}]</span>
                          <div className="ersa-muted">{detail.note}</div>
                        </li>
                      );
                    })}
                  </ul>
                  {accessibility.hasMissingDetails && (
                    <p className="ersa-muted" style={{ marginTop: '0.4rem' }}>
                      <strong>{isHi ? 'अधूरी जानकारी:' : 'Missing details:'}</strong> {accessibility.summary}
                    </p>
                  )}
                </div>

                <div className="ersa-actions">
                  <button
                    type="button"
                    className={`ersa-btn${isSelected ? ' ersa-btn--primary' : ''}`}
                    aria-pressed={isSelected}
                    onClick={() => onSelectStation(station.id)}
                  >
                    {isSelected
                      ? isHi ? 'योजना व कार्ड हेतु चयनित' : 'Selected for plan & card'
                      : isHi ? 'इस स्टेशन को चुनें' : 'Select for plan & card'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function DisruptionGuidancePanel({
  selectedStation,
  passengerGroup,
  onChangePassengerGroup,
  disruptionType,
  onChangeDisruptionType,
  language,
}) {
  const isHi = language === 'hi';
  const plan = useMemo(
    () =>
      getDisruptionActionPlan({
        disruptionType,
        passengerGroup,
        stationEvaluation: selectedStation,
        language,
      }),
    [disruptionType, passengerGroup, selectedStation, language],
  );

  return (
    <section className="ersa-panel" aria-labelledby="ersa-guidance-heading">
      <div>
        <h2 id="ersa-guidance-heading" className="ersa-section-title">
          {isHi ? 'यात्री समूह अनुसार सहायता मार्गदर्शन' : 'Assistance guidance by passenger group'}
        </h2>
        <p className="ersa-muted">
          {selectedStation
            ? `${isHi ? 'चयनित स्टेशन:' : 'Selected station:'} ${selectedStation.station.name} (${selectedStation.station.code})`
            : isHi ? 'सामान्य राष्ट्रीय भारतीय रेल मार्गदर्शन' : 'General Indian Railways national guidance'}
        </p>
      </div>

      <div className="ersa-card">
        <div className="ersa-group-pills" role="group" aria-label={isHi ? 'यात्री समूह चुनें' : 'Choose passenger group'}>
          {PASSENGER_GROUPS.map((group) => {
            const active = group.id === passengerGroup;
            return (
              <button
                key={group.id}
                type="button"
                aria-pressed={active}
                className={`ersa-pill-btn${active ? ' ersa-pill-btn--active' : ''}`}
                onClick={() => onChangePassengerGroup(group.id)}
              >
                {isHi ? group.labelHi : group.labelEn}
              </button>
            );
          })}
        </div>

        <div className="ersa-field" style={{ maxWidth: 360 }}>
          <label htmlFor="ersa-disruption-select">
            {isHi ? 'बाधा का प्रकार' : 'Disruption type'}
          </label>
          <select
            id="ersa-disruption-select"
            value={disruptionType}
            onChange={(e) => onChangeDisruptionType(e.target.value)}
          >
            {DISRUPTION_TYPES.map((item) => (
              <option key={item.id} value={item.id}>
                {isHi ? item.labelHi : item.labelEn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {plan.caveats.map((caveat, idx) => (
        <div key={idx} className="ersa-banner ersa-banner--warning" role="note">
          {caveat}
        </div>
      ))}

      <div className="ersa-card">
        <h3 className="ersa-card__title">
          {plan.groupLabel} — {plan.disruptionLabel}
        </h3>
        <p className="ersa-muted">{plan.summary}</p>
        <ol className="ersa-steps">
          {plan.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      <div className="ersa-grid">
        {NATIONAL_CHANNELS.map((ch) => {
          const safeUrl = sanitizeOfficialUrl(ch.url);
          const telHref = sanitizePublicHelplineHref(ch.telHref);
          return (
            <article key={ch.id} className="ersa-card">
              <div className="ersa-card__header">
                <h3 className="ersa-card__title">
                  {ch.name} — {ch.number}
                </h3>
                <span className="ersa-badge ersa-badge--verified">
                  Verified {ch.lastVerifiedDate}
                </span>
              </div>
              <p className="ersa-muted">{ch.summary}</p>
              <ul className="ersa-meta-list">
                <li><strong>Jurisdiction:</strong> {JURISDICTION_LABELS[ch.jurisdiction]}</li>
                <li><strong>Languages:</strong> {ch.languages}</li>
                <li><strong>Hours:</strong> {ch.hoursNote}</li>
              </ul>
              <div className="ersa-actions">
                {telHref && (
                  <a className="ersa-btn ersa-btn--primary" href={telHref}>
                    Call {ch.number}
                  </a>
                )}
                {safeUrl && (
                  <a className="ersa-btn" href={safeUrl} target="_blank" rel="noopener noreferrer">
                    Official portal
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="ersa-card">
        <h3 className="ersa-card__title">
          {isHi ? 'संबंधित Civic Help Setu रेलवे गाइड' : 'Related Civic Help Setu railway guides'}
        </h3>
        <div className="ersa-actions">
          <Link className="ersa-btn" to="/railway-divyangjan-assistance">
            Railway Divyangjan Assistance Enquiry
          </Link>
          <Link className="ersa-btn" to="/learn/railway-passenger-disability-assistance-refund-rights-guide">
            Disability Assistance &amp; Refund Rights Guide
          </Link>
          <Link className="ersa-btn" to="/learn/railway-station-facility-tracker">
            Station Facility Complaint Tracker
          </Link>
        </div>
      </div>
    </section>
  );
}

export function EscalationLinksPanel({ language }) {
  const isHi = language === 'hi';
  return (
    <section className="ersa-panel" aria-labelledby="ersa-escalation-heading">
      <div>
        <h2 id="ersa-escalation-heading" className="ersa-section-title">
          {isHi ? 'आधिकारिक एस्केलेशन सीढ़ी' : 'Official escalation ladder'}
        </h2>
        <p className="ersa-muted">
          {isHi
            ? 'सभी लिंक केवल HTTPS आधिकारिक सरकारी पोर्टलों पर जाते हैं। कोई भी आवेदन इस साइट से जमा नहीं होता।'
            : 'All links point to verified public HTTPS official portals. Civic Help Setu does not submit requests or guarantee response times.'}
        </p>
      </div>

      <div className="ersa-grid">
        {ESCALATION_LADDER.map((item) => {
          const safeUrl = sanitizeOfficialUrl(item.url);
          const source = OFFICIAL_SOURCES.find((src) => src.id === item.sourceId);
          return (
            <article key={item.step} className="ersa-card">
              <div className="ersa-card__header">
                <h3 className="ersa-card__title">
                  {item.step}. {isHi ? item.titleHi : item.titleEn}
                </h3>
                <span className="ersa-badge ersa-badge--neutral">
                  {JURISDICTION_LABELS[item.jurisdiction]}
                </span>
              </div>
              <p className="ersa-muted"><strong>Channel:</strong> {item.channel}</p>
              <p className="ersa-muted">{isHi ? item.noteHi : item.noteEn}</p>
              <p className="ersa-muted">
                <strong>Last verified:</strong> {source?.lastVerifiedDate || 'Unverified'}
              </p>
              {safeUrl && (
                <div>
                  <a className="ersa-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                    {safeUrl}
                  </a>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function EmergencyCardPanel({
  selectedStation,
  passengerGroup,
  disruptionType,
  meetingPointNote,
  onChangeMeetingPointNote,
  language,
  referenceDate = DEFAULT_REFERENCE_DATE,
  onDownloadText,
  onAnnounce,
}) {
  const isHi = language === 'hi';
  const [copied, setCopied] = useState(false);
  const sensitiveSignals = useMemo(
    () => detectSensitiveSignals(meetingPointNote),
    [meetingPointNote],
  );

  const cardText = useMemo(
    () =>
      buildEmergencyCardText({
        stationEvaluation: selectedStation,
        passengerGroup,
        disruptionType,
        meetingPointNote,
        language,
        referenceDate,
      }),
    [selectedStation, passengerGroup, disruptionType, meetingPointNote, language, referenceDate],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cardText);
      setCopied(true);
      onAnnounce('Emergency card copied to clipboard.');
    } catch {
      setCopied(false);
      onAnnounce('Could not copy automatically. Select the preview text to copy manually.');
    }
  };

  const handleOpenTextPrint = () => {
    if (typeof window === 'undefined') return;
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (printWin) {
      fillTextPrintWindow(
        printWin,
        'Emergency Railway Station Assistance Card',
        cardText,
        PETITION_PRINT_BODY_STYLE,
      );
      printWin.focus();
      printWin.print();
    } else {
      window.print();
    }
  };

  return (
    <section className="ersa-panel" aria-labelledby="ersa-card-heading">
      <div>
        <h2 id="ersa-card-heading" className="ersa-section-title">
          {isHi ? 'ऑफलाइन आपातकालीन सहायता कार्ड' : 'Offline emergency assistance card'}
        </h2>
        <p className="ersa-muted">
          {isHi
            ? 'बिना किसी निजी डेटा के सुरक्षित नोट बनाएं और प्रिंट या डाउनलोड करें।'
            : 'Prepare a plain-text emergency summary for low-bandwidth or offline use. Sensitive values are automatically redacted before preview or download.'}
        </p>
      </div>

      <div className="ersa-card">
        <div className="ersa-field">
          <label htmlFor="ersa-meeting-note">
            {isHi
              ? 'गैर-संवेदनशील मिलन बिंदु नोट (वैकल्पिक)'
              : 'Non-sensitive landmark / meeting-point note (optional)'}
          </label>
          <textarea
            id="ersa-meeting-note"
            maxLength={240}
            value={meetingPointNote}
            onChange={(e) => onChangeMeetingPointNote(e.target.value)}
            placeholder={
              isHi
                ? 'उदाहरण: मुख्य प्रवेश द्वार के पास रोशनी वाले क्षेत्र में मिलें। PNR, फोन, नाम या बीमारी न लिखें।'
                : 'Example: Meet near main enquiry board. Do NOT enter PNR, phone, name, UDID, diagnosis, or OTP.'
            }
          />
          {sensitiveSignals.length > 0 && (
            <p className="ersa-field-error" role="alert">
              Sensitive pattern detected ({sensitiveSignals.join(', ')}). It is automatically redacted below—please remove private information.
            </p>
          )}
        </div>

        <pre className="ersa-pre" aria-live="polite">
          {cardText}
        </pre>

        <div className="ersa-actions ersa-no-print">
          <button type="button" className="ersa-btn ersa-btn--primary" onClick={handleCopy}>
            {copied ? (isHi ? 'कॉपी हो गया' : 'Copied') : isHi ? 'कार्ड कॉपी करें' : 'Copy card'}
          </button>
          <button
            type="button"
            className="ersa-btn"
            onClick={() =>
              onDownloadText(
                `railway-emergency-card-${selectedStation?.station?.code || 'national'}.txt`,
                cardText,
                'text/plain;charset=utf-8',
              )
            }
          >
            {isHi ? 'टेक्स्ट डाउनलोड करें' : 'Download .txt'}
          </button>
          <button type="button" className="ersa-btn" onClick={handleOpenTextPrint}>
            {isHi ? 'प्रिंट दृश्य खोलें' : 'Print plain-text card'}
          </button>
        </div>
      </div>
    </section>
  );
}

export function SourcesDirectoryPanel({ referenceDate = DEFAULT_REFERENCE_DATE, language }) {
  const isHi = language === 'hi';
  return (
    <section className="ersa-panel" aria-labelledby="ersa-sources-heading">
      <div>
        <h2 id="ersa-sources-heading" className="ersa-section-title">
          {isHi ? 'स्रोत स्वामित्व, तिथियां एवं सीमाएं' : 'Official sources, dates & ownership'}
        </h2>
        <p className="ersa-muted">
          {isHi
            ? `समीक्षा चक्र: हर ${GUIDE_META.reviewCycleDays} दिन। ${GUIDE_META.staleThresholdDays} दिन से अधिक पुराने स्रोत को पुराना (stale) चिन्हित किया जाता है।`
            : `Review cadence: every ${GUIDE_META.reviewCycleDays} days. Sources older than ${GUIDE_META.staleThresholdDays} days are automatically flagged stale. Reference date: ${referenceDate}.`}
        </p>
      </div>

      <div className="ersa-card">
        <div className="ersa-table-wrap">
          <table className="ersa-table">
            <thead>
              <tr>
                <th scope="col">Source &amp; authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last verified</th>
                <th scope="col">Status</th>
                <th scope="col">Owner role</th>
                <th scope="col">Official URL</th>
              </tr>
            </thead>
            <tbody>
              {OFFICIAL_SOURCES.map((source) => {
                const evaluation = evaluateSourceFreshness(source, referenceDate);
                return (
                  <tr key={source.id}>
                    <td>
                      <strong>{source.title}</strong>
                      <div className="ersa-muted">{source.authority}</div>
                      {source.dataKind === 'illustrative_edge_case' && (
                        <span className="ersa-badge ersa-badge--warning">QA Edge-Case Fixture</span>
                      )}
                    </td>
                    <td>{JURISDICTION_LABELS[source.jurisdiction]}</td>
                    <td>{source.lastVerifiedDate || 'Missing'}</td>
                    <td>
                      <span className={getStatusBadgeClass(evaluation.status)}>
                        {evaluation.label}
                      </span>
                    </td>
                    <td>{source.ownerRole}</td>
                    <td>
                      {evaluation.safeUrl ? (
                        <a className="ersa-link" href={evaluation.safeUrl} target="_blank" rel="noopener noreferrer">
                          {evaluation.safeUrl}
                        </a>
                      ) : (
                        <span>Unavailable</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

export function GapReportPanel({ referenceDate = DEFAULT_REFERENCE_DATE, language, onAnnounce }) {
  const isHi = language === 'hi';
  const [form, setForm] = useState({
    stationCode: '',
    issueCategory: 'outdated_contact',
    officialUrl: '',
    description: '',
  });
  const [errors, setErrors] = useState({});
  const [draftOutput, setDraftOutput] = useState('');
  const sensitiveSignals = useMemo(
    () => detectSensitiveSignals(`${form.stationCode} ${form.description}`),
    [form.stationCode, form.description],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = validateGapReportInput(form);
    if (!result.valid) {
      setErrors(result.errors);
      setDraftOutput('');
      onAnnounce('Please fix the highlighted validation errors.');
      return;
    }
    setErrors({});
    setDraftOutput(buildGapReportDraft(form, referenceDate));
    onAnnounce('Privacy-safe data gap report draft prepared locally.');
  };

  return (
    <section className="ersa-panel" aria-labelledby="ersa-gap-heading">
      <div>
        <h2 id="ersa-gap-heading" className="ersa-section-title">
          {isHi ? 'पुराने संपर्क या अधूरी जानकारी की रिपोर्ट तैयार करें' : 'Prepare a data-gap report draft'}
        </h2>
        <p className="ersa-muted">
          {isHi
            ? 'यह केवल स्थानीय ड्राफ्ट बनाता है; कोई भी जानकारी सर्वर पर नहीं भेजी जाती।'
            : 'Generates a sanitized issue draft locally so maintainers can review official updates. Nothing is transmitted or published automatically.'}
        </p>
      </div>

      <form className="ersa-card" onSubmit={handleSubmit} noValidate>
        <div className="ersa-grid">
          <div className="ersa-field">
            <label htmlFor="ersa-gap-station">Station code or name</label>
            <input
              id="ersa-gap-station"
              value={form.stationCode}
              onChange={(e) => setForm((prev) => ({ ...prev, stationCode: e.target.value }))}
              aria-invalid={Boolean(errors.stationCode)}
              placeholder="e.g., MAS or Chennai Central"
            />
            {errors.stationCode && (
              <p className="ersa-field-error" role="alert">{errors.stationCode}</p>
            )}
          </div>

          <div className="ersa-field">
            <label htmlFor="ersa-gap-category">Issue category</label>
            <select
              id="ersa-gap-category"
              value={form.issueCategory}
              onChange={(e) => setForm((prev) => ({ ...prev, issueCategory: e.target.value }))}
              aria-invalid={Boolean(errors.issueCategory)}
            >
              {ALLOWED_GAP_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
            {errors.issueCategory && (
              <p className="ersa-field-error" role="alert">{errors.issueCategory}</p>
            )}
          </div>
        </div>

        <div className="ersa-field">
          <label htmlFor="ersa-gap-url">Official HTTPS URL (optional)</label>
          <input
            id="ersa-gap-url"
            type="url"
            value={form.officialUrl}
            onChange={(e) => setForm((prev) => ({ ...prev, officialUrl: e.target.value }))}
            aria-invalid={Boolean(errors.officialUrl)}
            placeholder="https://sr.indianrailways.gov.in/"
          />
          {errors.officialUrl && (
            <p className="ersa-field-error" role="alert">{errors.officialUrl}</p>
          )}
        </div>

        <div className="ersa-field">
          <label htmlFor="ersa-gap-description">What is outdated, missing, or unavailable?</label>
          <textarea
            id="ersa-gap-description"
            maxLength={600}
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            aria-invalid={Boolean(errors.description)}
            placeholder="Describe the outdated link or missing accessibility info without personal passenger data."
          />
          {errors.description && (
            <p className="ersa-field-error" role="alert">{errors.description}</p>
          )}
          {sensitiveSignals.length > 0 && (
            <p className="ersa-field-error" role="alert">
              Sensitive data detected ({sensitiveSignals.join(', ')}). It will be redacted in the draft.
            </p>
          )}
        </div>

        <div className="ersa-actions">
          <button type="submit" className="ersa-btn ersa-btn--primary">
            Generate redacted draft
          </button>
        </div>

        {draftOutput && (
          <pre className="ersa-pre" aria-live="polite">
            {draftOutput}
          </pre>
        )}
      </form>
    </section>
  );
}

export function GlossaryPanel({ language }) {
  const isHi = language === 'hi';
  return (
    <section className="ersa-panel" aria-labelledby="ersa-glossary-heading">
      <div>
        <h2 id="ersa-glossary-heading" className="ersa-section-title">
          {isHi ? 'सरल शब्दावली' : 'Plain-language glossary'}
        </h2>
      </div>
      <div className="ersa-grid">
        {GLOSSARY_TERMS.map((item) => (
          <article key={item.term} className="ersa-card">
            <h3 className="ersa-card__title">{item.term}</h3>
            <p className="ersa-muted">{isHi ? item.hi : item.en}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
