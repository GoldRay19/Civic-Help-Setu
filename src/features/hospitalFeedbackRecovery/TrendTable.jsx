import { CATEGORIES, MIN_GROUP, buildTrend } from './trends.js';

const monthName = (month) => new Date(`${month}-01T00:00:00Z`)
  .toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });

function Cell({ value }) {
  if (value.hidden) return <span className="hfr-muted">Hidden (small group)</span>;
  if (!value.count) return <span className="hfr-muted">No responses</span>;
  return <><strong>{value.average.toFixed(1)}</strong> <span className="hfr-muted">{value.count} responses</span></>;
}

export default function TrendTable({ data, district }) {
  const { rows, skipped } = buildTrend(data.feedback, { state: data.state, district }, data.facilities);
  if (rows.length === 0) return <p role="status">No feedback records for this selection.</p>;

  return (
    <>
      <div className="hfr-scroll" role="region" aria-label="Feedback trend table" tabIndex={0}>
        <table>
          <caption>Average rating out of 5 by month, {district || `all districts in ${data.state}`}</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              {rows.map((row) => <th scope="col" key={row.month}>{monthName(row.month)}</th>)}
            </tr>
          </thead>
          <tbody>
            {Object.entries(CATEGORIES).map(([id, label]) => (
              <tr key={id}>
                <th scope="row">{label}</th>
                {rows.map((row) => <td key={row.month}><Cell value={row.cells[id]} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hfr-muted">
        Groups with fewer than {MIN_GROUP} responses in a district are hidden, including from totals that would reveal
        them. This is this page&apos;s own privacy rule.
        {skipped > 0 && ` ${skipped} invalid records were left out.`}
      </p>
    </>
  );
}
