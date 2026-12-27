import { steps } from '../case.js';
import ProvenanceBadge from './ProvenanceBadge.jsx';
import SectionCard from './SectionCard.jsx';

export default function StageNavigator({
  stages,
  activeStep,
  onSelectStep,
  matchedActors,
  matchedDocuments,
  searchQuery,
  onClearSearch,
  documentCategories,
}) {
  const hasSearch = Boolean(searchQuery && searchQuery.trim());
  const noMatches =
    hasSearch && stages.length === 0 && matchedActors.length === 0 && matchedDocuments.length === 0;

  function handleStageKeyDown(event, index) {
    if (!stages.length) return;
    let nextIndex = -1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = (index + 1) % stages.length;
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + stages.length) % stages.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = stages.length - 1;
    }
    if (nextIndex >= 0) {
      event.preventDefault();
      onSelectStep(stages[nextIndex].key);
    }
  }

  return (
    <SectionCard
      id="spd-stages-heading"
      kicker="01 · Process stages, dependencies & actors"
      title="Application stage & dependency map"
      badge={<ProvenanceBadge tone="user_log" text="Preparation map · not live portal sync" />}
    >
      <p className="spd-muted">
        Select a stage to inspect its upstream dependencies, responsible office, open clarification notices, and required evidence categories. Use arrow keys or Tab to move across stages.
      </p>

      {noMatches ? (
        <div className="spd-empty" role="status">
          <p>
            No stages, actors, or document categories match <strong>{searchQuery}</strong>.
          </p>
          <button type="button" className="spd-btn-secondary" onClick={onClearSearch}>
            Clear search
          </button>
        </div>
      ) : (
        <>
          <div className="spd-stage-list" role="list" aria-label="Pension application stages">
            {stages.map((stage, index) => {
              const selected = stage.key === activeStep;
              const openNotices = stage.progress.notices.length;
              const pendingReceipts = stage.progress.pending.length;
              return (
                <div key={stage.key} role="listitem" className={`spd-stage-item ${selected ? 'is-active' : ''}`}>
                  <button
                    type="button"
                    className="spd-stage-btn"
                    aria-pressed={selected}
                    aria-current={selected ? 'step' : undefined}
                    onClick={() => onSelectStep(stage.key)}
                    onKeyDown={(e) => handleStageKeyDown(e, index)}
                  >
                    <span className="spd-stage-top">
                      <strong>
                        {index + 1}. {stage.title}
                      </strong>
                      <span className="spd-pill-row">
                        {stage.progress.closed ? (
                          <span className="spd-pill spd-pill--done">Closed in log</span>
                        ) : openNotices > 0 ? (
                          <span className="spd-pill spd-pill--warn">{openNotices} open notice(s)</span>
                        ) : pendingReceipts > 0 ? (
                          <span className="spd-pill spd-pill--info">{pendingReceipts} awaiting receipt</span>
                        ) : (
                          <span className="spd-pill">{stage.progress.last ? 'In progress' : 'Not started'}</span>
                        )}
                      </span>
                    </span>
                    <span className="spd-stage-meta">Responsible office: {stage.responsibleOffice}</span>
                    <span className="spd-stage-meta">Latest status: {stage.statusText}</span>
                    {stage.upstreamDependencies.length > 0 && (
                      <span className="spd-stage-deps">
                        Depends on:{' '}
                        {stage.upstreamDependencies.map((dep) => `${dep.title} (${dep.summaryText})`).join(' · ')}
                      </span>
                    )}
                    {stage.downstreamImpacts.length > 0 && (
                      <span className="spd-stage-deps">
                        Affects downstream: {stage.downstreamImpacts.map((d) => d.title).join(', ')}
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="spd-two-col">
            <div className="spd-subpanel">
              <h3>Relevant actors &amp; departments ({matchedActors.length})</h3>
              {matchedActors.length === 0 ? (
                <p className="spd-muted">No actor matches the current search.</p>
              ) : (
                <ul className="spd-compact-list">
                  {matchedActors.map((actor) => (
                    <li key={actor.office}>
                      <strong>{actor.office}</strong>
                      <span>{actor.role}</span>
                      <small>
                        Typical stages: {actor.typicalStages.map((k) => steps[k]?.title || k).join(', ')}
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="spd-subpanel">
              <h3>Document &amp; clarification categories ({matchedDocuments.length})</h3>
              <p className="spd-muted">
                Categories help organize records privately. Confirm exact requirements from the active scheme notice before submitting.
              </p>
              {matchedDocuments.length === 0 ? (
                <p className="spd-muted">No document category matches the current search.</p>
              ) : (
                <ul className="spd-tag-list" aria-label="Document categories">
                  {(hasSearch ? matchedDocuments : documentCategories).map((doc) => (
                    <li key={doc} className="spd-doc-chip">
                      {doc}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </SectionCard>
  );
}
