import { formatInrAmount } from './grantEngine.js';

/**
 * Accessible SVG charts with text labels (non-color-only encoding), descriptions,
 * and paired HTML data tables for screen-reader and keyboard users.
 */
export function CategoryBreakdownCharts({ summary }) {
  const categories = summary?.byCategory || [];
  const maxWorks = Math.max(1, ...categories.map((c) => c.workCount));
  const maxFinancial = Math.max(
    1,
    ...categories.flatMap((c) => [c.sanctionedTotal, c.releasedTotal, c.reportedExpenditureTotal])
  );

  const chartWidth = 480;
  const barRowHeight = 46;
  const chartHeight = Math.max(180, categories.length * barRowHeight + 52);

  return (
    <div>
      <div className="sige-chart-grid">
        <figure className="sige-chart-figure">
          <figcaption>Works count by infrastructure category (verified vs total)</figcaption>
          <svg
            className="sige-chart-svg"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-labelledby="sige-cat-count-title sige-cat-count-desc"
          >
            <title id="sige-cat-count-title">Works count by category</title>
            <desc id="sige-cat-count-desc">
              {categories
                .map(
                  (c) =>
                    `${c.label}: ${c.workCount} total works, ${c.verifiedCompleteCount} independently verified complete, ${c.flaggedCount} flagged for verification.`
                )
                .join(' ')}
            </desc>
            <text x="8" y="18" fill="currentColor" fontSize="11" fontWeight="600">
              Total works (blue) vs Verified complete (green)
            </text>
            {categories.map((cat, index) => {
              const y = 34 + index * barRowHeight;
              const barMaxWidth = 270;
              const totalWidth = Math.max(
                cat.workCount > 0 ? 6 : 0,
                (cat.workCount / maxWorks) * barMaxWidth
              );
              const verifiedWidth = Math.max(
                cat.verifiedCompleteCount > 0 ? 6 : 0,
                (cat.verifiedCompleteCount / maxWorks) * barMaxWidth
              );
              return (
                <g key={cat.id} transform={`translate(0, ${y})`}>
                  <text x="8" y="14" fill="currentColor" fontSize="12" fontWeight="600">
                    {cat.shortLabel}
                  </text>
                  <rect
                    x="110"
                    y="3"
                    width={totalWidth}
                    height="12"
                    rx="3"
                    fill="#38bdf8"
                  />
                  <rect
                    x="110"
                    y="19"
                    width={verifiedWidth}
                    height="12"
                    rx="3"
                    fill="#10b981"
                  />
                  <text x="388" y="14" fill="currentColor" fontSize="11">
                    {cat.workCount} total
                  </text>
                  <text x="388" y="29" fill="currentColor" fontSize="11">
                    {cat.verifiedCompleteCount} verified
                  </text>
                </g>
              );
            })}
          </svg>
        </figure>

        <figure className="sige-chart-figure">
          <figcaption>Published amounts by category (unpublished works excluded from sums)</figcaption>
          <svg
            className="sige-chart-svg"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-labelledby="sige-cat-fin-title sige-cat-fin-desc"
          >
            <title id="sige-cat-fin-title">Published sanctioned vs reported expenditure by category</title>
            <desc id="sige-cat-fin-desc">
              {categories
                .map(
                  (c) =>
                    `${c.label}: sanctioned ${formatInrAmount(c.sanctionedTotal)}, released ${formatInrAmount(c.releasedTotal)}, reported expenditure ${formatInrAmount(c.reportedExpenditureTotal)}, ${c.unpublishedCount} unpublished.`
                )
                .join(' ')}
            </desc>
            <text x="8" y="18" fill="currentColor" fontSize="11" fontWeight="600">
              Sanctioned (blue) / Released (amber) / Reported spend (purple)
            </text>
            {categories.map((cat, index) => {
              const y = 34 + index * barRowHeight;
              const barMaxWidth = 245;
              const sW = (cat.sanctionedTotal / maxFinancial) * barMaxWidth;
              const rW = (cat.releasedTotal / maxFinancial) * barMaxWidth;
              const eW = (cat.reportedExpenditureTotal / maxFinancial) * barMaxWidth;
              return (
                <g key={cat.id} transform={`translate(0, ${y})`}>
                  <text x="8" y="17" fill="currentColor" fontSize="12" fontWeight="600">
                    {cat.shortLabel}
                  </text>
                  <rect x="110" y="2" width={sW} height="8" rx="2" fill="#38bdf8" />
                  <rect x="110" y="13" width={rW} height="8" rx="2" fill="#f59e0b" />
                  <rect x="110" y="24" width={eW} height="8" rx="2" fill="#a855f7" />
                  <text x="364" y="14" fill="currentColor" fontSize="10.5">
                    {cat.sanctionedTotal > 0 ? formatInrAmount(cat.sanctionedTotal, { compact: true }) : 'Unpublished'}
                  </text>
                  <text x="364" y="28" fill="currentColor" fontSize="10.5">
                    {cat.reportedExpenditureTotal > 0 ? formatInrAmount(cat.reportedExpenditureTotal, { compact: true }) : 'No spend'}
                  </text>
                </g>
              );
            })}
          </svg>
        </figure>
      </div>

      <div className="sige-table-wrap">
        <table className="sige-table">
          <caption>Accessible category summary table (published amounts only)</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Total Works</th>
              <th scope="col">Verified Complete</th>
              <th scope="col">Flagged</th>
              <th scope="col">Published Sanctioned</th>
              <th scope="col">Published Released</th>
              <th scope="col">Reported Expenditure</th>
              <th scope="col">Unpublished</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => (
              <tr key={cat.id}>
                <th scope="row">{cat.label}</th>
                <td>{cat.workCount}</td>
                <td>{cat.verifiedCompleteCount}</td>
                <td>{cat.flaggedCount}</td>
                <td>{cat.sanctionedTotal > 0 ? formatInrAmount(cat.sanctionedTotal) : 'Not published'}</td>
                <td>{cat.releasedTotal > 0 ? formatInrAmount(cat.releasedTotal) : 'Not published'}</td>
                <td>{cat.reportedExpenditureTotal > 0 ? formatInrAmount(cat.reportedExpenditureTotal) : 'Not published'}</td>
                <td>{cat.unpublishedCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
