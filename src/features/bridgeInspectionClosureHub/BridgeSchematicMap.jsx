import { useState } from 'react';

const STATUS_META = {
  open: { symbol: '✓', label: 'Open', stroke: '#0f766e', fill: '#ccfbf1', dash: undefined },
  restricted: { symbol: '!', label: 'Restricted', stroke: '#b45309', fill: '#fef3c7', dash: '6 3' },
  closed: { symbol: '✕', label: 'Closed / Withdrawn', stroke: '#b91c1c', fill: '#fee2e2', dash: '4 4' },
  detour: { symbol: '↪', label: 'Approved detour', stroke: '#1d4ed8', fill: '#dbeafe', dash: undefined },
};

/**
 * Screen-reader friendly schematic corridor diagram.
 * - Uses shape, stroke dash, text symbol, and label so color is never the sole cue.
 * - Provides keyboard-focusable node buttons and aria-live announcements.
 * - Includes an equivalent structured HTML list for screen readers & print.
 */
export default function BridgeSchematicMap({ notice, copy }) {
  const nodes = notice?.schematicNodes || [];
  const [selectedId, setSelectedId] = useState(nodes[0]?.id || null);

  if (nodes.length === 0) return null;

  const activeNode = nodes.find((n) => n.id === selectedId) || nodes[0];
  const nodeWidth = 170;
  const gap = 36;
  const svgWidth = Math.max(420, nodes.length * nodeWidth + Math.max(0, nodes.length - 1) * gap + 40);
  const svgHeight = 132;
  const descId = `bic-map-desc-${notice.id}`;

  return (
    <section className="bic-card" aria-labelledby={`bic-map-heading-${notice.id}`}>
      <h3 id={`bic-map-heading-${notice.id}`}>{copy.mapHeading}</h3>
      <p className="bic-muted">{copy.mapDisclaimer}</p>

      <figure className="bic-map-figure">
        <div className="bic-map-scroll">
          <svg
            className="bic-map-svg"
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            role="img"
            aria-labelledby={`bic-map-heading-${notice.id}`}
            aria-describedby={descId}
          >
            <desc id={descId}>
              {nodes
                .map((n) => `${n.label}: ${STATUS_META[n.status]?.label || n.status}. ${n.note}`)
                .join(' ')}
            </desc>

            {nodes.map((node, idx) => {
              const x = 20 + idx * (nodeWidth + gap);
              const y = 26;
              const style = STATUS_META[node.status] || STATUS_META.restricted;
              const isSelected = activeNode?.id === node.id;

              return (
                <g key={node.id}>
                  {idx < nodes.length - 1 && (
                    <line
                      x1={x + nodeWidth}
                      y1={y + 34}
                      x2={x + nodeWidth + gap}
                      y2={y + 34}
                      stroke="#475569"
                      strokeWidth="3"
                      strokeDasharray={node.status === 'closed' ? '5 5' : undefined}
                    />
                  )}
                  <rect
                    x={x}
                    y={y}
                    width={nodeWidth}
                    height="68"
                    rx="10"
                    fill={style.fill}
                    stroke={isSelected ? '#0f172a' : style.stroke}
                    strokeWidth={isSelected ? '3' : '2'}
                    strokeDasharray={style.dash}
                  />
                  <text
                    x={x + nodeWidth / 2}
                    y={y + 24}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                    fill="#0f172a"
                  >
                    {`${style.symbol} ${style.label}`}
                  </text>
                  <text
                    x={x + nodeWidth / 2}
                    y={y + 46}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="600"
                    fill="#1e293b"
                  >
                    {node.label.length > 23 ? `${node.label.slice(0, 22)}…` : node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <figcaption className="bic-map-controls">
          <div className="bic-node-list" role="group" aria-label="Corridor points">
            {nodes.map((node) => {
              const style = STATUS_META[node.status] || STATUS_META.restricted;
              const isSelected = activeNode?.id === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  className={`bic-node-btn bic-node-btn--${node.status}${isSelected ? ' is-selected' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedId(node.id)}
                >
                  <span aria-hidden="true">{style.symbol}</span>{' '}
                  <span>{node.label}</span>{' '}
                  <span className="bic-node-tag">({style.label})</span>
                </button>
              );
            })}
          </div>

          {activeNode && (
            <div className="bic-node-detail" role="status" aria-live="polite">
              <strong>{activeNode.label}</strong> — {STATUS_META[activeNode.status]?.label}:{' '}
              {activeNode.note}
            </div>
          )}
        </figcaption>
      </figure>
    </section>
  );
}
