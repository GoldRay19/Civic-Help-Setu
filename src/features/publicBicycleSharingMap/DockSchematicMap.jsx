/**
 * @file DockSchematicMap.jsx
 * @description Low-bandwidth, zero-external-tile SVG schematic map of illustrative
 * bicycle-sharing docks with full keyboard navigation and accessible table fallback.
 */

const STATUS_STYLE = {
  verified: { fill: '#10b981', glyph: '✓', label: 'Verified metadata' },
  stale: { fill: '#d97706', glyph: '!', label: 'Stale (>180d)' },
  conflicting: { fill: '#ef4444', glyph: '≠', label: 'Conflicting rules' },
  unavailable: { fill: '#dc2626', glyph: '×', label: 'Source unavailable' },
  incomplete: { fill: '#f59e0b', glyph: '?', label: 'Incomplete record' },
  superseded: { fill: '#8b5cf6', glyph: '↺', label: 'Superseded' },
  unverified: { fill: '#64748b', glyph: '·', label: 'Unverified' },
};

const CORRIDOR_LABELS = [
  { x: 18, y: 11, label: 'Central Corridor' },
  { x: 52, y: 8, label: 'Metro Feeder' },
  { x: 78, y: 18, label: 'Market Loop' },
  { x: 30, y: 54, label: 'University Edge' },
];

export default function DockSchematicMap({
  docks = [],
  selectedDockId,
  onSelectDock,
  statusLabels = {},
}) {
  const handlePinKeyDown = (event, index) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectDock(docks[index].id);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (index + 1) % docks.length;
      onSelectDock(docks[next].id);
      const nextEl = document.getElementById(`pbs-pin-${docks[next].id}`);
      if (nextEl) nextEl.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (index - 1 + docks.length) % docks.length;
      onSelectDock(docks[prev].id);
      const prevEl = document.getElementById(`pbs-pin-${docks[prev].id}`);
      if (prevEl) prevEl.focus();
    }
  };

  return (
    <div className="pbs-panel" aria-label="Schematic bicycle dock map">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
          marginBottom: '0.6rem',
        }}
      >
        <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Schematic Dock Map (No External Tiles)</h2>
        <span className="pbs-badge pbs-badge--warning">Illustrative layout · No live feed</span>
      </div>

      <svg
        className="pbs-map-svg"
        viewBox="0 0 100 60"
        role="group"
        aria-label="Interactive schematic map of public bicycle sharing docks"
        aria-describedby="pbs-map-desc"
      >
        <title>Illustrative Public Bicycle Sharing Dock Schematic Map</title>
        <desc id="pbs-map-desc">
          Low-bandwidth schematic diagram showing {docks.length} illustrative demonstration dock stations across four
          corridors. Use Tab or Arrow keys to move between dock pins, and Enter or Space to inspect a dock. Live bike
          counts are not connected.
        </desc>

        {/* Subtle grid */}
        <path
          d="M0 15 H100 M0 30 H100 M0 45 H100 M20 0 V60 M40 0 V60 M60 0 V60 M80 0 V60"
          stroke="var(--map-grid, rgba(255,255,255,0.08))"
          strokeWidth="0.3"
          fill="none"
        />

        {/* Illustrative schematic corridor connectors */}
        <polyline
          points="20,20 52,15 78,26 86,48"
          fill="none"
          stroke="rgba(56, 189, 248, 0.35)"
          strokeWidth="0.8"
          strokeDasharray="1.8 1.2"
        />
        <polyline
          points="20,20 30,44 64,46 78,26"
          fill="none"
          stroke="rgba(129, 140, 248, 0.35)"
          strokeWidth="0.8"
          strokeDasharray="1.8 1.2"
        />

        {CORRIDOR_LABELS.map((c) => (
          <text
            key={c.label}
            x={c.x}
            y={c.y}
            textAnchor="middle"
            fontSize="2.3"
            fill="var(--text-secondary, #cbd5e1)"
            opacity="0.9"
          >
            {c.label}
          </text>
        ))}

        {docks.map((dock, idx) => {
          const eff = dock.freshness?.effectiveStatus || dock.verificationStatus;
          const visual = STATUS_STYLE[eff] || STATUS_STYLE.unverified;
          const isSelected = dock.id === selectedDockId;
          const statusText = statusLabels[eff] || visual.label;

          return (
            <g
              key={dock.id}
              id={`pbs-pin-${dock.id}`}
              className="pbs-map-pin"
              role="button"
              tabIndex={isSelected || (!selectedDockId && idx === 0) ? 0 : -1}
              aria-pressed={isSelected}
              aria-label={`${dock.dockCode}, ${dock.name}, ${statusText}, live availability not connected`}
              transform={`translate(${dock.coords.x}, ${dock.coords.y})`}
              onClick={() => onSelectDock(dock.id)}
              onKeyDown={(e) => handlePinKeyDown(e, idx)}
            >
              {isSelected && (
                <circle
                  className="pbs-pin-ring"
                  r="4.7"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="0.8"
                />
              )}
              <circle
                className="pbs-pin-ring"
                r="3.2"
                fill={visual.fill}
                stroke="#0f172a"
                strokeWidth="0.55"
              />
              <text
                y="1.1"
                textAnchor="middle"
                fontSize="2.9"
                fontWeight="700"
                fill="#ffffff"
                aria-hidden="true"
              >
                {visual.glyph}
              </text>
              <text
                y="6.1"
                textAnchor="middle"
                fontSize="2.2"
                fontWeight="600"
                fill="var(--map-label, #f1f5f9)"
              >
                {dock.dockCode.replace('PBS-DEMO-', 'D')}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="pbs-badge-row" aria-label="Map status symbol legend">
        {Object.entries(STATUS_STYLE).map(([key, item]) => (
          <span key={key} className="pbs-badge">
            <span aria-hidden="true">{item.glyph}</span>
            <span>{statusLabels[key] || item.label}</span>
          </span>
        ))}
      </div>

      <p className="pbs-meta" style={{ marginBottom: 0 }}>
        Schematic positions are illustrative only and do not represent GPS survey coordinates or live bicycle counts.
        Use the dock directory cards below if you prefer a linear screen-reader or mobile list view.
      </p>
    </div>
  );
}
