import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

const tasks = [
  "Identify the ferry operator and route from its official timetable or service notice.",
  "Check the authority's current disruption, weather and safety advisory before travelling.",
  "Distinguish scheduled timetable changes from temporary suspensions and unverified passenger reports.",
  "Confirm alternative travel arrangements directly with the operator or transport authority.",
  "Retain official notice references and report inaccurate public information through the publisher's correction channel.",
];

function Checklist() {
  const [done, setDone] = useState([]);

  return (
    <section className="fd-card">
      <h2>Passenger readiness checklist ({done.length}/5)</h2>
      <ul>
        {tasks.map((task, index) => (
          <li key={task}>
            <label>
              <input
                type="checkbox"
                checked={done.includes(index)}
                onChange={() =>
                  setDone((current) =>
                    current.includes(index)
                      ? current.filter((item) => item !== index)
                      : [...current, index],
                  )
                }
              />
              {task}
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PublicFerryDisruptionBoardPage() {
  const [region, setRegion] = useState("");
  const [operator, setOperator] = useState("");
  const [route, setRoute] = useState("");
  const [kind, setKind] = useState("");
  const [date, setDate] = useState("");
  const [details, setDetails] = useState("");
  const [authority, setAuthority] = useState("");
  const [url, setUrl] = useState("");
  const [published, setPublished] = useState("");
  const [checked, setChecked] = useState("");
  const [copied, setCopied] = useState(false);

  const draft = useMemo(
    () =>
      [
        "FERRY / INLAND WATER TRANSPORT SERVICE ENQUIRY",
        "Region / district: " + region,
        "Operator: " + operator,
        "Route / terminal: " + route,
        "Notice type: " + kind,
        "Date / time: " + date,
        "Details: " + details,
        "Confirm current service status with the official operator before travel.",
      ].join("\n"),
    [region, operator, route, kind, date, details],
  );

  const stale =
    !checked ||
    Date.now() - new Date(checked).getTime() > 24 * 60 * 60 * 1000;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="fd-page">
      <style>
        {`.fd-page{max-width:1050px;margin:auto;padding:clamp(16px,3vw,32px);color:var(--text-primary,#172033)}.fd-page *{box-sizing:border-box}.fd-hero{padding:28px;border:1px solid #c9dce9;border-radius:16px;background:#edf5fa;color:#17354a}.fd-hero h1{font-size:clamp(1.6rem,4vw,2.3rem);margin:10px 0}.fd-alert{padding:14px;margin:18px 0;background:#fff8e8;border-left:4px solid #b7791f;border-radius:8px;line-height:1.5}.fd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.fd-card{margin:16px 0;padding:20px;border:1px solid var(--border-main,#dce3e9);border-radius:13px;background:var(--surface-card,#fff)}.fd-card h2{font-size:1.1rem}.fd-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.fd-field{display:grid;gap:6px}.fd-field label{font-weight:650;font-size:.9rem}.fd-field input,.fd-field select,.fd-field textarea{width:100%;min-height:44px;padding:10px;border:1px solid #aebbc8;border-radius:8px;background:var(--surface-card,#fff);color:inherit;font:inherit}.fd-field textarea{min-height:90px}.fd-full{grid-column:1/-1}.fd-card ul{list-style:none;padding:0;display:grid;gap:12px}.fd-card li label{display:flex;gap:10px;align-items:flex-start;line-height:1.5}.fd-card li input{min-width:17px;min-height:17px}.fd-note{white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;background:#f4f7f9;border:1px solid #dbe2e8;border-radius:8px}.fd-button{min-height:44px;padding:10px 16px;border:0;border-radius:8px;background:#145b83;color:white;font-weight:700}.fd-pill{display:inline-block;padding:4px 9px;background:#eef2f5;border-radius:99px;font-size:.8rem}.fd-muted{font-size:.88rem;color:var(--text-secondary,#5c6875);line-height:1.5}.fd-page :focus-visible{outline:3px solid #e2a43b;outline-offset:2px}@media(max-width:700px){.fd-grid,.fd-fields{grid-template-columns:1fr}.fd-full{grid-column:auto}.fd-card{padding:16px}}`}
      </style>

      <header className="fd-hero">
        <small>Public transport information · Issue #4779</small>
        <h1>Public Ferry &amp; Inland Water Transport Disruption Board</h1>
        <p>
          Prepare ferry and inland-water transport service enquiries while
          distinguishing official operator notices from unverified passenger
          reports.
        </p>
      </header>

      <div className="fd-alert">
        <strong>Safety first:</strong> Weather, river conditions and operator
        decisions can change quickly. This page is not a live status feed;
        follow official advisories and do not board a service marked suspended
        by its operator.
      </div>

      <section className="fd-card" aria-label="Related ferry verification workspace">
        <h2>Verify safety notices &amp; seasonal timetables</h2>
        <p className="fd-muted">
          Check official ferry authority links, national-to-agency jurisdiction
          rules, superseded/conflicting notice history, accessibility details,
          and a printable travel checklist.
        </p>
        <p>
          <Link
            className="fd-button"
            style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
            to="/learn/ferry-timetable-seasonal-suspension"
          >
            Open Safety Notice &amp; Seasonal Timetable Verification
          </Link>
        </p>
      </section>

      <div className="fd-grid">
        <section className="fd-card">
          <h2>Route and operator</h2>
          <div className="fd-fields">
            <div className="fd-field">
              <label htmlFor="fd-region">Region / district</label>
              <input
                id="fd-region"
                value={region}
                onChange={(event) => setRegion(event.target.value)}
              />
            </div>
            <div className="fd-field">
              <label htmlFor="fd-operator">Operator / authority</label>
              <input
                id="fd-operator"
                value={operator}
                onChange={(event) => setOperator(event.target.value)}
              />
            </div>
            <div className="fd-field fd-full">
              <label htmlFor="fd-route">Route / terminal</label>
              <input
                id="fd-route"
                value={route}
                onChange={(event) => setRoute(event.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="fd-card">
          <h2>Notice or disruption details</h2>
          <div className="fd-field">
            <label htmlFor="fd-kind">Notice type</label>
            <select
              id="fd-kind"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
            >
              <option value="">Select notice</option>
              <option>Scheduled timetable change</option>
              <option>Temporary suspension</option>
              <option>Weather / safety advisory</option>
              <option>Passenger-reported disruption</option>
              <option>Correction / enquiry</option>
            </select>
          </div>
          <div className="fd-field">
            <label htmlFor="fd-date">Notice / travel date</label>
            <input
              id="fd-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="fd-field">
            <label htmlFor="fd-details">Details (avoid personal data)</label>
            <textarea
              id="fd-details"
              maxLength={900}
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Record only relevant public information."
            />
          </div>
        </section>
      </div>

      <Checklist />

      <section className="fd-card">
        <h2>Official notice source</h2>
        <p className="fd-muted">
          Enter the operator or transport authority's official notice page.
          Passenger reports must remain clearly unverified until confirmed by
          the authority.
        </p>
        <div className="fd-fields">
          <div className="fd-field">
            <label htmlFor="fd-authority">Authority / publisher</label>
            <input
              id="fd-authority"
              value={authority}
              onChange={(event) => setAuthority(event.target.value)}
            />
          </div>
          <div className="fd-field">
            <label htmlFor="fd-url">Official source URL</label>
            <input
              id="fd-url"
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <div className="fd-field">
            <label htmlFor="fd-published">Notice publication date</label>
            <input
              id="fd-published"
              type="date"
              value={published}
              onChange={(event) => setPublished(event.target.value)}
            />
          </div>
          <div className="fd-field">
            <label htmlFor="fd-checked">Last checked date</label>
            <input
              id="fd-checked"
              type="date"
              value={checked}
              onChange={(event) => setChecked(event.target.value)}
            />
          </div>
        </div>
        <p>
          <span className="fd-pill">
            {!authority || !url
              ? "Source incomplete"
              : stale
                ? "Potentially stale — re-check promptly"
                : "Date entered; not verified"}
          </span>
        </p>
        <p className="fd-muted">
          For service disruptions, even recently checked information may become
          outdated. Confirm directly before departure.
        </p>
      </section>

      <section className="fd-card">
        <h2>Copy a travel enquiry note</h2>
        <div className="fd-note" aria-live="polite">
          {draft}
        </div>
        <p>
          <button className="fd-button" type="button" onClick={copy}>
            {copied ? "Copied" : "Copy note"}
          </button>
        </p>
        <p className="fd-muted">
          This page does not publish a live sailing status or submit an enquiry
          to an operator.
        </p>
      </section>
    </main>
  );
}
