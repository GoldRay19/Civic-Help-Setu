/**
 * src/features/nsoc26-3735-accessible-housing-modification-scheme-directory/components/HomeNeedsChecklist.jsx
 *
 * Home needs checklist for citizens to assess their accessible housing modification needs.
 * Mobile-first, keyboard-accessible, screen-reader friendly.
 * Each item can be mapped to one or more schemes from the directory.
 *
 * Accessibility:
 * - Full keyboard navigation
 * - ARIA labels and roles
 * - High-contrast visible focus
 * - Scalable text support
 * - Screen-reader friendly
 */
import { useState } from 'react';

const CHECKLIST_ITEMS = [
  {
    id: 'need-ramp',
    text: 'Install or repair a ramp at the main entrance',
    category: 'entry-access',
  },
  {
    id: 'need-accessible-toilet',
    text: 'Convert existing toilet to accessible design (grab bars, widened space, accessible fixtures)',
    category: 'sanitation',
  },
  {
    id: 'need-handrails',
    text: 'Install handrails or grab bars in corridors, stairways, or bathroom',
    category: 'safety',
  },
  {
    id: 'need-doorway-widening',
    text: 'Widen doorways to minimum 90cm for wheelchair passage',
    category: 'entry-access',
  },
  {
    id: 'need-bathroom-adaptation',
    text: 'Adapt bathroom for accessibility (walk-in shower, lowered sinks, emergency pull cord)',
    category: 'sanitation',
  },
  {
    id: 'need-kitchen-adaptation',
    text: 'Adapt kitchen for accessibility (accessible counter height, accessible appliances)',
    category: 'cooking',
  },
  {
    id: 'need-floor-leveling',
    text: 'Level flooring or remove threshold lips > 1.5cm',
    category: 'mobility',
  },
  {
    id: 'need-stair-lift',
    text: 'Install stair lift or platform lift for multi-level home access',
    category: 'mobility',
  },
];

/**
 * HomeNeedsChecklist - displays the checklist and tracks which items are completed.
 * Maps completed items to scheme IDs for reference.
 */
function HomeNeedsChecklist({ initialCompleted = [], schemeIdMapping = {} }) {
  const [completed, setCompleted] = useState(
    initialCompleted.filter((id) => CHECKLIST_ITEMS.some((item) => item.id === id))
  );

  const allItems = CHECKLIST_ITEMS.map((item) => ({
    ...item,
    isCompleted: completed.includes(item.id),
  }));

  const toggleCompletion = (itemId) => {
    setCompleted((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };

  const pendingItems = allItems.filter((item) => !item.isCompleted);
  const completedItems = allItems.filter((item) => item.isCompleted);

  const mappedSchemes = {};
  Object.keys(schemeIdMapping).forEach((schemeId) => {
    mappedSchemes[schemeId] = (mappedSchemes[schemeId] || []).concat(
      CHECKLIST_ITEMS.filter((item) => item.id === schemeId || schemeIdMapping[schemeId].includes(item.id))
    );
  });

  return (
    <div
      style={{
        maxWidth: '100%',
        margin: '1.5rem 0',
      }}
      aria-labelledby="checklist-heading"
    >
      <h2 id="checklist-heading" style={{ margin: '0 0 1rem', fontSize: '1.25rem' }}>
        Home Accessibility Modification Needs Checklist
      </h2>

      <p style={{ margin: '0.5rem 0 1rem', color: 'var(--text-secondary)' }}>
        Review each item. If checked, it has been addressed (through a scheme, personal effort, or other means).
        Items checked may correspond to available government schemes.
      </p>

      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {allItems.map((item) => (
          <div
            key={item.id}
            style={{
              border: item.isCompleted ? '2px solid #10b981' : '1px solid var(--border-main)',
              borderRadius: '8px',
              padding: '0.75rem',
              background: item.isCompleted ? 'var(--success-light)' : 'var(--surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
            role="button"
            tabIndex={0}
            onClick={() => toggleCompletion(item.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleCompletion(item.id);
              }
            }}
            aria-label={
              item.isCompleted
                ? `Mark "${item.text}" as not completed`
                : `Mark "${item.text}" as completed`
            }
            aria-describedby={`checklist-item-desc-${item.id}`}
          >
            <span
              style={{ flex: 1, fontWeight: item.isCompleted ? '600' : 'normal' }}
              id={`checklist-item-desc-${item.id}`}
            >
              {item.text}
            </span>
            <span
              style={{
                fontSize: '0.85rem',
                color: item.isCompleted ? 'var(--text-primary)' : 'var(--text-secondary)',
                whiteSpace: 'nowrap',
              }}
            >
              {item.isCompleted ? 'Completed' : 'Not completed'}
            </span>
          </div>
        ))}

        {pendingItems.length > 0 && (
          <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            {pendingItems.length} {pendingItems.length === 1 ? 'item' : 'items'} pending
          </p>
        )}

        {completedItems.length > 0 && (
          <p style={{ margin: '0.5rem 0 0', color: 'var(--success)', fontSize: '0.85rem' }}>
            {completedItems.length} {completedItems.length === 1 ? 'item' : 'items'} completed
          </p>
        )}
      </div>

      {/* Scheme mapping info */}
      {Object.keys(schemeIdMapping || {}).length > 0 && (
        <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--surface)', borderRadius: '8px', fontSize: '0.85rem' }}>
          <strong>Scheme mapping:</strong> Completed items map to available schemes. Use the directory above to find funding support for your needs.
        </div>
      )}
    </div>
  );
}

export default HomeNeedsChecklist;