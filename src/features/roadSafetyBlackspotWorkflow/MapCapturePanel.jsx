/**
 * @file MapCapturePanel.jsx
 * @description Offline, privacy-first, keyboard-accessible SVG coordinate grid
 * for capturing road-safety blackspot locations without loading third-party
 * map tiles or leaking user IP/location externally (#7289).
 */

import { useMemo } from 'react';
import {
  DEFAULT_MAP_BOUNDS,
  OBSERVATION_TIME_KEYS,
} from './schema.js';
import {
  EVIDENCE_CHECKLIST_ITEMS,
  ISSUE_TYPE_META,
  OBSERVATION_TIME_LABELS,
  ROAD_CLASS_META,
  STATE_PROFILES,
} from './catalog.js';
import { PHOTO_PRIVACY_CHECKLIST, detectSensitivePatterns, generalizeCoordinate } from './privacy.js';

const SVG_WIDTH = 560;
const SVG_HEIGHT = 320;
const PAD = 28;

// Subtle approximate India corridor guide vertices (illustrative schematic only,
// NOT a survey/statutory boundary map).
const SCHEMATIC_REFERENCE_BOX = [
  { label: 'Delhi NCR', lat: 28.61, lng: 77.21 },
  { label: 'Pune / MH', lat: 18.52, lng: 73.86 },
  { label: 'Bengaluru', lat: 12.97, lng: 77.59 },
  { label: 'Chennai', lat: 13.08, lng: 80.27 },
  { label: 'Kolkata', lat: 22.57, lng: 88.36 },
  { label: 'Lucknow', lat: 26.85, lng: 80.95 },
  { label: 'Shimla', lat: 31.1, lng: 77.17 },
  { label: 'Dehradun', lat: 30.32, lng: 78.03 },
];

function projectPoint(lat, lng, bounds) {
  const xRatio = (lng - bounds.minLng) / (bounds.maxLng - bounds.minLng);
  const yRatio = (bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat);
  const x = PAD + Math.min(Math.max(xRatio, 0), 1) * (SVG_WIDTH - PAD * 2);
  const y = PAD + Math.min(Math.max(yRatio, 0), 1) * (SVG_HEIGHT - PAD * 2);
  return { x, y };
}

function unprojectPoint(x, y, bounds) {
  const xRatio = Math.min(Math.max((x - PAD) / (SVG_WIDTH - PAD * 2), 0), 1);
  const yRatio = Math.min(Math.max((y - PAD) / (SVG_HEIGHT - PAD * 2), 0), 1);
  const lng = bounds.minLng + xRatio * (bounds.maxLng - bounds.minLng);
  const lat = bounds.maxLat - yRatio * (bounds.maxLat - bounds.minLat);
  return {
    lat: Math.round(lat * 1000) / 1000,
    lng: Math.round(lng * 1000) / 1000,
  };
}

export function MapCapturePanel({
  form,
  onFormChange,
  fieldErrors,
  onSubmitReport,
  submitStatus,
  checkedChecklistIds,
  onToggleChecklist,
  existingReports,
  clusterSummary,
  zoomMode,
  onZoomModeChange,
}) {
  const latNum = form.lat === '' ? null : Number(form.lat);
  const lngNum = form.lng === '' ? null : Number(form.lng);
  const hasValidPin =
    latNum !== null &&
    lngNum !== null &&
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= 6.5 &&
    latNum <= 37.5 &&
    lngNum >= 67.0 &&
    lngNum <= 98.5;

  const bounds = useMemo(() => {
    if (zoomMode === 'corridor' && hasValidPin) {
      return {
        minLat: latNum - 0.015,
        maxLat: latNum + 0.015,
        minLng: lngNum - 0.025,
        maxLng: lngNum + 0.025,
      };
    }
    return DEFAULT_MAP_BOUNDS;
  }, [zoomMode, hasValidPin, latNum, lngNum]);

  const sensitiveFindings = useMemo(
    () =>
      detectSensitivePatterns(
        `${form.title || ''} ${form.locationLabel || ''} ${form.description || ''}`
      ),
    [form.title, form.locationLabel, form.description]
  );

  const handleSvgClick = (event) => {
    const svg = event.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width) * SVG_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * SVG_HEIGHT;
    const point = unprojectPoint(x, y, bounds);
    const nextLat = form.coordinatesGeneralized
      ? generalizeCoordinate(point.lat, zoomMode === 'corridor' ? 4 : 3)
      : point.lat;
    const nextLng = form.coordinatesGeneralized
      ? generalizeCoordinate(point.lng, zoomMode === 'corridor' ? 4 : 3)
      : point.lng;
    onFormChange({ lat: String(nextLat), lng: String(nextLng) });
  };

  const handleGridKeyDown = (event) => {
    const step = zoomMode === 'corridor' ? 0.001 : 0.25;
    let nextLat = hasValidPin ? latNum : 20.594;
    let nextLng = hasValidPin ? lngNum : 78.963;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      nextLat = Math.min(bounds.maxLat, nextLat + step);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      nextLat = Math.max(bounds.minLat, nextLat - step);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      nextLng = Math.min(bounds.maxLng, nextLng + step);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      nextLng = Math.max(bounds.minLng, nextLng - step);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onFormChange({ lat: '', lng: '' });
      return;
    } else {
      return;
    }
    const precision = form.coordinatesGeneralized ? (zoomMode === 'corridor' ? 4 : 3) : 4;
    onFormChange({
      lat: String(Number(nextLat.toFixed(precision))),
      lng: String(Number(nextLng.toFixed(precision))),
    });
  };

  const mappedExisting = useMemo(
    () =>
      (existingReports || []).filter(
        (r) =>
          r.lat !== null &&
          r.lat !== undefined &&
          r.lng !== null &&
          r.lng !== undefined &&
          Number.isFinite(Number(r.lat)) &&
          Number.isFinite(Number(r.lng))
      ),
    [existingReports]
  );

  const activePin = hasValidPin ? projectPoint(latNum, lngNum, bounds) : null;

  return (
    <div className="rsbw-grid-two">
      <section className="rsbw-card" aria-labelledby="rsbw-map-heading">
        <div className="rsbw-card-head">
          <div>
            <h2 id="rsbw-map-heading">Offline Location Capture Grid</h2>
            <p className="rsbw-muted">
              Click anywhere on the grid or focus it and use Arrow keys to position a pin (Esc clears). Zero external map tiles or tracking requests are sent.
            </p>
          </div>
          <div className="rsbw-btn-row" role="group" aria-label="Map zoom mode">
            <button
              type="button"
              className={`rsbw-btn ${zoomMode === 'india' ? 'rsbw-btn--primary' : 'rsbw-btn--ghost'}`}
              onClick={() => onZoomModeChange('india')}
              aria-pressed={zoomMode === 'india'}
            >
              National Grid
            </button>
            <button
              type="button"
              className={`rsbw-btn ${zoomMode === 'corridor' ? 'rsbw-btn--primary' : 'rsbw-btn--ghost'}`}
              onClick={() => onZoomModeChange('corridor')}
              disabled={!hasValidPin}
              aria-pressed={zoomMode === 'corridor'}
            >
              Corridor Zoom
            </button>
          </div>
        </div>

        <div className="rsbw-map-shell">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="rsbw-map-svg"
            role="application"
            tabIndex={0}
            aria-label={
              hasValidPin
                ? `Coordinate grid with active pin at latitude ${latNum}, longitude ${lngNum}. Use arrow keys to adjust or Escape to clear.`
                : 'Coordinate grid with no active pin. Click or press an arrow key to place a pin.'
            }
            onClick={handleSvgClick}
            onKeyDown={handleGridKeyDown}
          >
            <rect x="0" y="0" width={SVG_WIDTH} height={SVG_HEIGHT} className="rsbw-map-bg" />
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const gx = PAD + t * (SVG_WIDTH - PAD * 2);
              const gy = PAD + t * (SVG_HEIGHT - PAD * 2);
              return (
                <g key={t}>
                  <line x1={gx} y1={PAD} x2={gx} y2={SVG_HEIGHT - PAD} className="rsbw-map-gridline" />
                  <line x1={PAD} y1={gy} x2={SVG_WIDTH - PAD} y2={gy} className="rsbw-map-gridline" />
                </g>
              );
            })}

            {zoomMode === 'india' &&
              SCHEMATIC_REFERENCE_BOX.map((city) => {
                const pt = projectPoint(city.lat, city.lng, bounds);
                return (
                  <g key={city.label} className="rsbw-map-ref">
                    <circle cx={pt.x} cy={pt.y} r="3" />
                    <text x={pt.x + 6} y={pt.y + 4}>{city.label}</text>
                  </g>
                );
              })}

            {(clusterSummary?.clusters || [])
              .filter((c) => c.isDuplicateCandidate)
              .map((cl) => {
                const pt = projectPoint(cl.center.lat, cl.center.lng, bounds);
                return (
                  <circle
                    key={cl.clusterId}
                    cx={pt.x}
                    cy={pt.y}
                    r={zoomMode === 'corridor' ? 24 : 13}
                    className="rsbw-map-cluster-ring"
                  >
                    <title>{`${cl.clusterId}: ${cl.count} nearby reports`}</title>
                  </circle>
                );
              })}

            {mappedExisting.map((r) => {
              const pt = projectPoint(Number(r.lat), Number(r.lng), bounds);
              const isSample = r.dataKind === 'illustrative_edge_case';
              return (
                <g key={r.id}>
                  <rect
                    x={pt.x - 4}
                    y={pt.y - 4}
                    width="8"
                    height="8"
                    transform={isSample ? `rotate(45 ${pt.x} ${pt.y})` : undefined}
                    className={isSample ? 'rsbw-map-pin-sample' : 'rsbw-map-pin-saved'}
                  >
                    <title>{`${r.title || r.locationLabel} (${r.lat}, ${r.lng})`}</title>
                  </rect>
                </g>
              );
            })}

            {activePin && (
              <g>
                <circle cx={activePin.x} cy={activePin.y} r="10" className="rsbw-map-pin-active-halo" />
                <circle cx={activePin.x} cy={activePin.y} r="5" className="rsbw-map-pin-active" />
              </g>
            )}

            <text x={PAD} y={18} className="rsbw-map-axis">
              {`Schematic WGS-84 grid (${bounds.minLat.toFixed(2)}°N–${bounds.maxLat.toFixed(2)}°N, ${bounds.minLng.toFixed(2)}°E–${bounds.maxLng.toFixed(2)}°E) — not a statutory boundary map`}
            </text>
          </svg>
        </div>

        <div className="rsbw-legend" aria-label="Map marker legend">
          <span><span className="rsbw-swatch rsbw-swatch--active" aria-hidden="true" /> Active pin (circle)</span>
          <span><span className="rsbw-swatch rsbw-swatch--saved" aria-hidden="true" /> Your local draft (square)</span>
          <span><span className="rsbw-swatch rsbw-swatch--sample" aria-hidden="true" /> Illustrative sample (diamond)</span>
          <span><span className="rsbw-swatch rsbw-swatch--cluster" aria-hidden="true" /> Duplicate cluster ring</span>
        </div>

        <p className="rsbw-sr-status" role="status" aria-live="polite">
          {hasValidPin
            ? `Active coordinates: ${latNum}, ${lngNum}${form.coordinatesGeneralized ? ' (generalized for privacy)' : ''}.`
            : 'No GPS coordinates pinned. You can still submit using a landmark or chainage description.'}
        </p>

        <div className="rsbw-subcard">
          <h3>Evidence &amp; Privacy Checklist</h3>
          <p className="rsbw-muted">
            Prepare safe, non-personal road-engineering evidence before filing on an official portal.
          </p>
          <ul className="rsbw-checklist">
            {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
              const checked = checkedChecklistIds.includes(item.id);
              return (
                <li key={item.id}>
                  <label className="rsbw-check-label">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleChecklist(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      {item.required && <span className="rsbw-tag rsbw-tag--warning">Recommended</span>}
                      <span className="rsbw-check-note">{item.note}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <details className="rsbw-details">
            <summary>Photo &amp; EXIF metadata safety tips</summary>
            <ul>
              {PHOTO_PRIVACY_CHECKLIST.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </details>
        </div>
      </section>

      <section className="rsbw-card" aria-labelledby="rsbw-form-heading">
        <h2 id="rsbw-form-heading">Log a Recurring Hazard Observation (Local Draft)</h2>
        <p className="rsbw-muted">
          Saved only in your browser. Personal identifiers (phone, email, vehicle plates, FIR/case IDs, Aadhaar/PAN) are automatically redacted.
        </p>

        <form onSubmit={onSubmitReport} noValidate className="rsbw-form">
          <div className="rsbw-field">
            <label htmlFor="rsbw-title">Short title (optional)</label>
            <input
              id="rsbw-title"
              type="text"
              value={form.title}
              onChange={(e) => onFormChange({ title: e.target.value })}
              placeholder="e.g. Blind curve near Sector 4 bus stop"
            />
          </div>

          <div className="rsbw-field-row">
            <div className="rsbw-field">
              <label htmlFor="rsbw-state">State / UT *</label>
              <select
                id="rsbw-state"
                value={form.stateId}
                onChange={(e) => onFormChange({ stateId: e.target.value })}
                aria-invalid={Boolean(fieldErrors.stateId)}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              {fieldErrors.stateId && <span className="rsbw-error" role="alert">{fieldErrors.stateId}</span>}
            </div>

            <div className="rsbw-field">
              <label htmlFor="rsbw-road-class">Road classification *</label>
              <select
                id="rsbw-road-class"
                value={form.roadClass}
                onChange={(e) => onFormChange({ roadClass: e.target.value })}
                aria-invalid={Boolean(fieldErrors.roadClass)}
              >
                {Object.entries(ROAD_CLASS_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </select>
              {fieldErrors.roadClass && <span className="rsbw-error" role="alert">{fieldErrors.roadClass}</span>}
            </div>
          </div>

          <div className="rsbw-field-row">
            <div className="rsbw-field">
              <label htmlFor="rsbw-issue-type">Primary engineering risk *</label>
              <select
                id="rsbw-issue-type"
                value={form.issueType}
                onChange={(e) => onFormChange({ issueType: e.target.value })}
                aria-invalid={Boolean(fieldErrors.issueType)}
              >
                {Object.entries(ISSUE_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </select>
              {fieldErrors.issueType && <span className="rsbw-error" role="alert">{fieldErrors.issueType}</span>}
            </div>

            <div className="rsbw-field">
              <label htmlFor="rsbw-obs-time">When does the risk appear?</label>
              <select
                id="rsbw-obs-time"
                value={form.observationTime}
                onChange={(e) => onFormChange({ observationTime: e.target.value })}
              >
                {OBSERVATION_TIME_KEYS.map((key) => (
                  <option key={key} value={key}>{OBSERVATION_TIME_LABELS[key]}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="rsbw-field">
            <label htmlFor="rsbw-location">Landmark, junction, or chainage *</label>
            <input
              id="rsbw-location"
              type="text"
              value={form.locationLabel}
              onChange={(e) => onFormChange({ locationLabel: e.target.value })}
              placeholder="e.g. Westbound approach 100m before KM 14+200 junction"
              aria-invalid={Boolean(fieldErrors.locationLabel)}
              aria-describedby={fieldErrors.locationLabel ? 'rsbw-location-err' : undefined}
            />
            {fieldErrors.locationLabel && (
              <span id="rsbw-location-err" className="rsbw-error" role="alert">{fieldErrors.locationLabel}</span>
            )}
          </div>

          <div className="rsbw-field-row">
            <div className="rsbw-field">
              <label htmlFor="rsbw-lat">Latitude (optional)</label>
              <input
                id="rsbw-lat"
                type="text"
                inputMode="decimal"
                value={form.lat}
                onChange={(e) => onFormChange({ lat: e.target.value })}
                placeholder="e.g. 18.520"
                aria-invalid={Boolean(fieldErrors.coordinates)}
              />
            </div>
            <div className="rsbw-field">
              <label htmlFor="rsbw-lng">Longitude (optional)</label>
              <input
                id="rsbw-lng"
                type="text"
                inputMode="decimal"
                value={form.lng}
                onChange={(e) => onFormChange({ lng: e.target.value })}
                placeholder="e.g. 73.856"
                aria-invalid={Boolean(fieldErrors.coordinates)}
              />
            </div>
          </div>
          {fieldErrors.coordinates && (
            <span className="rsbw-error" role="alert">{fieldErrors.coordinates}</span>
          )}

          <label className="rsbw-check-label rsbw-inline-check">
            <input
              type="checkbox"
              checked={Boolean(form.coordinatesGeneralized)}
              onChange={(e) => {
                const checked = e.target.checked;
                const patch = { coordinatesGeneralized: checked };
                if (checked && hasValidPin) {
                  patch.lat = String(generalizeCoordinate(latNum, 3));
                  patch.lng = String(generalizeCoordinate(lngNum, 3));
                }
                onFormChange(patch);
              }}
            />
            <span>Generalize coordinates (~110m corridor grid) to protect nearby residential privacy</span>
          </label>

          <div className="rsbw-field-row">
            <div className="rsbw-field">
              <label htmlFor="rsbw-date">Date observed</label>
              <input
                id="rsbw-date"
                type="date"
                value={form.observedDate}
                onChange={(e) => onFormChange({ observedDate: e.target.value })}
                aria-invalid={Boolean(fieldErrors.observedDate)}
              />
              {fieldErrors.observedDate && (
                <span className="rsbw-error" role="alert">{fieldErrors.observedDate}</span>
              )}
            </div>
            <div className="rsbw-field">
              <label htmlFor="rsbw-count">Observed recurring incidents (optional)</label>
              <input
                id="rsbw-count"
                type="number"
                min="0"
                max="500"
                value={form.recurringCount}
                onChange={(e) => onFormChange({ recurringCount: e.target.value })}
                placeholder="Leave blank if unknown"
                aria-invalid={Boolean(fieldErrors.recurringCount)}
              />
              {fieldErrors.recurringCount && (
                <span className="rsbw-error" role="alert">{fieldErrors.recurringCount}</span>
              )}
            </div>
          </div>

          <label className="rsbw-check-label rsbw-inline-check rsbw-hazard-check">
            <input
              type="checkbox"
              checked={Boolean(form.immediateHazard)}
              onChange={(e) => onFormChange({ immediateHazard: e.target.checked })}
            />
            <span>Immediate life-safety hazard right now (active crash, collapse, live wire)</span>
          </label>

          {form.immediateHazard && (
            <div className="rsbw-alert rsbw-alert--danger" role="alert">
              <strong>Emergency response first:</strong> Call <strong>112</strong> (National Emergency) or <strong>1033</strong> (NHAI helpline on National Highways — verify availability locally) before documenting an engineering review.
            </div>
          )}

          <div className="rsbw-field">
            <label htmlFor="rsbw-description">Factual hazard description *</label>
            <textarea
              id="rsbw-description"
              rows={4}
              value={form.description}
              onChange={(e) => onFormChange({ description: e.target.value })}
              placeholder="Describe sightline blockage, lighting outage, missing signs, drainage, or crossing layout. Do NOT include victim names, phone numbers, or vehicle plates."
              aria-invalid={Boolean(fieldErrors.description)}
            />
            {fieldErrors.description && (
              <span className="rsbw-error" role="alert">{fieldErrors.description}</span>
            )}
          </div>

          {sensitiveFindings.length > 0 && (
            <div className="rsbw-alert rsbw-alert--warning" role="status" aria-live="polite">
              <strong>Privacy shield active:</strong> Possible personal identifier(s) detected ({sensitiveFindings.join(', ')}). They will be redacted automatically when saved or exported.
            </div>
          )}

          {submitStatus && (
            <div
              className={`rsbw-alert ${submitStatus.type === 'success' ? 'rsbw-alert--success' : 'rsbw-alert--danger'}`}
              role="status"
              aria-live="polite"
            >
              {submitStatus.message}
            </div>
          )}

          <div className="rsbw-btn-row">
            <button type="submit" className="rsbw-btn rsbw-btn--primary">
              Save Local Observation
            </button>
            <button
              type="button"
              className="rsbw-btn rsbw-btn--ghost"
              onClick={() =>
                onFormChange({
                  title: '',
                  locationLabel: '',
                  lat: '',
                  lng: '',
                  recurringCount: '',
                  description: '',
                  immediateHazard: false,
                })
              }
            >
              Clear Form
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
