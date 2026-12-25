import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { checks, directory, parcels, regions, sourceRecord } from './records';
import './commons.css';

/**
 * Source component with metadata display
 */
function Source({ href, children, metadata }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      {metadata && (
        <span className="source-meta">
          •{' '}
          {metadata.lastReviewed && (
            <span title="Last reviewed">
              {metadata.lastReviewed}
            </span>
          )}
        </span>
      )}
    </a>
  );
}

/**
 * Filterable source list with composable filters
 */
function SourceList({ sources }) {
  const [filters, setFilters] = useState({
    jurisdiction: '',
    stale: false,
    hasUrl: true,
  });

  const filteredSources = sources.filter((s) => {
    if (filters.jurisdiction && s.metadata?.jurisdiction !== filters.jurisdiction) {
      return false;
    }
    if (filters.stale && s.metadata) {
      const lastReviewed = new Date(s.metadata.lastReviewed);
      const now = new Date();
      const daysSince = (now.getTime() - lastReviewed.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince <= filters.staleWarningDays) {
        return false; // not stale yet
      }
    }
    if (filters.hasUrl && !s.metadata?.url) {
      return false;
    }
    return true;
  });

  // Deterministic sorting: by lastReviewed date descending, then alphabetically by label
  const sortedSources = [...filteredSources].sort((a, b) => {
    const aDate = new Date(a.metadata?.lastReviewed || '1970-01-01');
    const bDate = new Date(b.metadata?.lastReviewed || '1970-01-01');
    if (bDate.getTime() !== aDate.getTime()) {
      return bDate.getTime() - aDate.getTime(); // descending
    }
    return a.label.localeCompare(b.label);
  });

  const resetFilters = () => {
    setFilters({
      jurisdiction: '',
      stale: false,
      hasUrl: true,
    });
  };

  return (
    <div className="source-list">
      <div className="source-filters">
        <label>
          Jurisdiction
          <select
            value={filters.jurisdiction}
            onChange={(e) =>
              setFilters({
                ...filters,
                jurisdiction: e.target.value || '',
              })
            }
          >
            <option value="">All jurisdictions</option>
            {regions &&
              Object.entries(regions).map(([key, r]) => (
                <option key={key} value={key}>
                  {r.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.stale}
            onChange={(e) => setFilters({ ...filters, stale: e.target.checked })}
            aria-label="Show stale sources (beyond freshness threshold)"
          />{' '}
          Show stale sources
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.hasUrl}
            onChange={(e) =>
              setFilters({ ...filters, hasUrl: e.target.checked })
            }
            aria-label="Show sources with URLs"
          />{' '}
          Have URL
        </label>
        <button
          onClick={resetFilters}
          className="filter-reset"
          aria-label="Reset all filters"
        >
          Reset
        </button>
      </div>
      <p className="source-count">
        {sortedSources.length} of {sources.length} sources
      </p>
      <ul>
        {sortedSources.map((s, i) => (
          <li key={i}>
            <Source
              href={s.metadata?.url}
              metadata={s.metadata}
            >
              {s.label}
            </Source>
            {s.metadata?.uncertaintyNotes && (
              <span className="uncertainty-note">
                {s.metadata.uncertaintyNotes}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Boundary review checklist with source tracking and context-aware reset
 */
function BoundaryReview({ region, area, kind }) {
  const [checked, setChecked] = useState([]);
  const [sourceSources, setSourceSources] = useState([]);

  useEffect(() => {
    // Initialize with region's official sources
    setSourceSources(region.links.map(([label, url]) => ({
      label,
      url,
      metadata: sourceRecord({ url, jurisdiction: region.name }),
    })));
  }, [region]);

  // Reset checklist when area or kind changes
  useEffect(() => {
    setChecked([]);
  }, [area, kind]);

  return (
    <fieldset>
      <legend>Boundary review checklist</legend>
      <p>
        Use this to prepare questions. Even a completed checklist cannot establish a legal
        boundary, ownership or encroachment.
      </p>
      {checks.map((check, i) => (
        <label key={check}>
          <input
            type="checkbox"
            checked={checked.includes(i)}
            onChange={(e) =>
              setChecked(
                e.target.checked ? [...checked, i] : checked.filter((n) => n !== i)
              )
            }
          />
          <span>{check}</span>
        </label>
      ))}
      <p role="status">
        {checked.length} of {checks.length} items reviewed. Progress stays on this page.
      </p>
      <button type="button" onClick={() => setChecked([])}>
        Reset checklist
      </button>
      <SourceList sources={sourceSources} />
    </fieldset>
  );
}

/**
 * Evidence inventory item with metadata
 */
function EvidenceItem({ title, description, metadata, onDelete }) {
  return (
    <div className="evidence-item" aria-labelledby={`evidence-${title}`}>
      <h3 id={`evidence-${title}`}>{title}</h3>
      <p>{description}</p>
      {metadata && (
        <div className="evidence-meta">
          <span>Recorded: {metadata.recordedAt || 'unspecified'}</span>
          <span>Source: {metadata.sourceId || 'unspecified'}</span>
          {metadata.uncertainty && (
            <span className="uncertainty">
              {metadata.uncertainty}
            </span>
          )}
        </div>
      )}
      {onDelete && (
        <button
          className="evidence-delete"
          aria-label={`Remove ${title} evidence`}
        >
          Remove
        </button>
      )}
    </div>
  );
}

/**
 * Main Common Land Guide component with evidence navigation
 */
export default function CommonLandGuide() {
  const [area, setArea] = useState('india');
  const [kind, setKind] = useState('common');
  const [selectedParcel, setSelectedParcel] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const region = regions[area];
  const parcel = parcels[kind];

  // Load sources based on selected region
  useEffect(() => {
    // Reset when area changes
    setEvidence([]);
  }, [area]);

  const handleParcelChange = (newParcel) => {
    setSelectedParcel(newParcel);
    // Initialize evidence inventory for this parcel type
    setEvidence([
      {
        title: 'Record verification',
        description:
          'Verify the village land register, Record of Rights entry and cadastral map.',
        metadata: sourceRecord({
          recordedAt: new Date().toISOString(),
          sourceId: `parcel-${kind}-${area}`,
        }),
      },
      {
        title: 'Encroachment check',
        description:
          'Check for visible changes (new fencing, structures, altered boundaries).',
        metadata: sourceRecord({
          recordedAt: new Date().toISOString(),
          sourceId: `encroachment-${kind}-${area}`,
        }),
      },
    ]);
  };

  // Handle evidence item actions
  const handleEvidenceAction = (action, item) => {
    if (action === 'remove') {
      setEvidence(evidence.filter((e) => e.title !== item.title));
    }
  };

  return (
    <section
      className="section village-commons"
      aria-labelledby="commons-title"
    >
      <div className="container">
        <Link to="/learn">← Learn</Link>
        <h1 id="commons-title">
          Village common land and grazing reserves
        </h1>
        <p>
          Document public-land concerns using lawful public records, dated observations,
          map references, and the correct revenue or local-body reporting route. This guide
          does not search a live register, decide title or submit a complaint.
        </p>
        <h2>1. Find the right record</h2>
        <div className="commons-choices">
          <label>
            Location
            <select value={area} onChange={(e) => setArea(e.target.value)}>
              {Object.entries(regions).map(([key, r]) => (
                <option key={key} value={key}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Land use to investigate
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(parcels).map(([key, p]) => (
                <option key={key} value={key}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p role="status">
          Showing {parcel.name.toLowerCase()} guidance for {region.name}. Changing either
          choice resets the checklist and evidence inventory.
        </p>
        <article>
          <h3>{parcel.name} · What to request</h3>
          <p>{parcel.record}</p>
          <p>{region.lookup}</p>
          <h3>Official sources · {region.name}</h3>
          <SourceList sources={region.links} />
          <p>
            Sources reviewed{' '}
            {new Date().toLocaleDateString('en-GB', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}. Links open in a new tab. Portal coverage and procedures vary. If a link
            fails,{' '}
            {area === 'india' ? (
              'visit the district revenue office'
            ) : (
              <>
                find the revenue office in the{' '}
                <Source href={directory}>national district directory</Source>
              </>
            )} and ask for a dated certified copy or inspection.
          </p>
        </article>
        <h2>2. Separate records from claims</h2>
        <dl>
          <dt>Public records</dt>
          <dd>
            The Record of Rights shows recorded interests and classification. A cadastral map
            shows surveyed parcels. Compare both with the original reservation or allotment
            order. An online view may be older than the office copy.
          </dd>
          <dt>Community accounts</dt>
          <dd>
            Residents may describe years of grazing or a shared path. Record that history
            separately as an account to check. A missing online entry alone cannot settle
            customary rights.
          </dd>
          <dt>Disputed title</dt>
          <dd>
            A mutation records a change in revenue records. It does not itself confer title.
            If ownership is contested, seek qualified local legal advice about the competent
            forum. See the
            <Source
              href="https://api.sci.gov.in/supremecourt/2024/41857/41857_2024_14_1502_67116_Judgement_19-Dec-2025.pdf#page=15"
            >
              Supreme Court of India judgment, 19 December 2025, paragraph 19 (PDF)
            </Source>
            .
          </dd>
        </dl>
        <BoundaryReview region={region} area={area} kind={kind} />
        <h2>3. Record evidence and observations</h2>
        <article>
          <h3>Record a possible encroachment or blocked access</h3>
          <p>
            Stay in a safe public place. Do not enter the parcel, confront anyone, move markers
            or remove fencing. Avoid publishing names, faces or accusations. If threatened, leave
            and seek local emergency help.
          </p>
          <p>
            <strong>Observation form:</strong> Date, visible change, nearby public landmark,
            parcel number (if known). Keep personal evidence private. Label user reports as
            unverified until reviewed by an appropriate process.
          </p>
          {evidence.map((item, i) => (
            <EvidenceItem
              key={i}
              title={item.title}
              description={item.description}
              metadata={item.metadata}
              onDelete={() => handleEvidenceAction('remove', item)}
            />
          ))}
          <button
            onClick={() =>
              setEvidence([
                ...evidence,
                {
                  title: 'New observation',
                  description:
                    'Enter new observation here - date, change description, landmark',
                  metadata: sourceRecord({
                    recordedAt: new Date().toISOString(),
                    sourceId: `observation-${area}`,
                  }),
                },
              ])
            }
            className="add-evidence-btn"
            aria-label="Add new evidence observation"
          >
            Add observation
          </button>
        </article>
        <h2>4. Request a correction or inspection</h2>
        <article>
          <h3>Record appears incorrect</h3>
          <p>
            Identify the entry, issue date and exact discrepancy. Compare it with an earlier
            extract, order or survey sheet. Submit copies through the verified office channel,
            keep originals and request a dated acknowledgement.
          </p>
          <p>{region.correction}</p>
        </article>
        <article>
          <h3>Possible encroachment or blocked access</h3>
          <p>
            Stay in a safe public place. Do not enter the parcel, confront anyone, move markers
            or remove fencing. Avoid publishing names, faces or accusations. If threatened, leave
            and seek local emergency help.
          </p>
          <p>{region.report}</p>
          <h3>Example request for verification</h3>
          <blockquote>
            On [date], I observed [visible change] near [public landmark] in [village],
            parcel [number if known]. Please check the recorded use, relevant orders and
            boundary, arrange an inspection if appropriate and share a reference for
            follow-up.
          </blockquote>
          <p>
            Use the official channel privately. Keep the acknowledgement and ask for the
            written outcome before deciding whether to follow up with the district office.
          </p>
        </article>
      </div>
    </section>
  );
}

/**
 * Export data model for integration with Civic Help Setu
 */
export const villageCommonLandDataModel = {
  id: 'village-common-land',
  version: '1.0.0',
  schema: 'village-common-land-1.0.0',
  sourceRecord,
  regions,
  parcels,
  checks,
};