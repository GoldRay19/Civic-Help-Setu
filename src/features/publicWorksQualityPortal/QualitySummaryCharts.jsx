/**
 * @file QualitySummaryCharts.jsx
 * @description Accessible SVG horizontal bar charts with explicit titles, descriptions,
 * incomplete-data caveats, and semantic HTML table fallbacks for screen-reader and keyboard users.
 */

import { useId } from 'react';

function HorizontalBarChart({ chart, toneClassMap }) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;
  const rowHeight = 34;
  const barLeft = 225;
  const barMaxWidth = 240;
  const viewWidth = 520;
  const viewHeight = Math.max(80, chart.items.length * rowHeight + 24);

  return (
    <figure className="pwq-chart-card">
      <figcaption className="pwq-chart-caption">
        <h3 className="pwq-chart-title">{chart.title}</h3>
        <p className="pwq-chart-desc">{chart.description}</p>
      </figcaption>

      <div className="pwq-chart-svg-wrap">
        <svg
          className="pwq-chart-svg"
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          role="img"
          aria-labelledby={`${titleId} ${descId}`}
          preserveAspectRatio="xMinYMid meet"
        >
          <title id={titleId}>{chart.title}</title>
          <desc id={descId}>{chart.description}</desc>
          {chart.items.map((item, idx) => {
            const y = idx * rowHeight + 12;
            const width = Math.max(
              item.count > 0 ? 6 : 2,
              Math.round((item.count / Math.max(1, chart.maxCount)) * barMaxWidth)
            );
            const fillClass = toneClassMap[item.tone] || 'pwq-bar-accent';
            return (
              <g key={item.id} transform={`translate(0, ${y})`}>
                <text
                  x={barLeft - 10}
                  y={16}
                  textAnchor="end"
                  className="pwq-chart-label"
                >
                  {item.label}
                </text>
                <rect
                  x={barLeft}
                  y={3}
                  width={barMaxWidth}
                  height={18}
                  rx={4}
                  className="pwq-bar-track"
                />
                <rect
                  x={barLeft}
                  y={3}
                  width={width}
                  height={18}
                  rx={4}
                  className={fillClass}
                />
                <text
                  x={barLeft + barMaxWidth + 10}
                  y={16}
                  className="pwq-chart-value"
                >
                  {item.count}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <details className="pwq-chart-table-details">
        <summary>View accessible data table for {chart.title}</summary>
        <div
          className="pwq-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={`Data table for ${chart.title}`}
        >
          <table className="pwq-table pwq-table-compact">
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">Count</th>
              </tr>
            </thead>
            <tbody>
              {chart.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.label}</td>
                  <td>{item.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

const TONE_CLASS_MAP = {
  accent: 'pwq-bar-accent',
  info: 'pwq-bar-info',
  warn: 'pwq-bar-warn',
  review: 'pwq-bar-review',
  ok: 'pwq-bar-ok',
};

export default function QualitySummaryCharts({ summaries }) {
  if (!summaries) return null;

  return (
    <section className="pwq-section" aria-labelledby="pwq-charts-heading">
      <div className="pwq-section-head">
        <h2 id="pwq-charts-heading">Disclosure Summary Charts</h2>
        <p className="pwq-muted">
          Visual counts summarize only the currently filtered disclosure records. Incomplete
          data cannot be interpreted as safety ratings or findings of misconduct.
        </p>
      </div>
      <div className="pwq-chart-grid">
        <HorizontalBarChart
          chart={summaries.disclosureOverview}
          toneClassMap={TONE_CLASS_MAP}
        />
        <HorizontalBarChart
          chart={summaries.defectOverview}
          toneClassMap={TONE_CLASS_MAP}
        />
      </div>
    </section>
  );
}
