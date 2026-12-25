export default function ClearCategoryFilterAction({ category, onClear }) {
  if (!category || category === 'All') return null;
  return (
    <div className="directory-category-clear" aria-live="polite"
      data-active-category={category}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', margin: '0.6rem 0' }}>
      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
        Category filter active: <strong>{category}</strong>
      </p>
      <button type="button" className="btn btn-secondary" onClick={onClear} aria-label={`Clear category filter: ${category}`} title="Remove only the selected category filter">
        Clear category filter
      </button>
    </div>
  );
}
