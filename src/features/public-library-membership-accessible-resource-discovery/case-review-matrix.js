export const CASE_REVIEW_ITEMS = [
  {
    "id": "case-check-1",
    "label": "Library system and branch authority identified",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-2",
    "label": "Current membership and renewal notice checked",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-3",
    "label": "Fee and borrowing rules verified from a dated source",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-4",
    "label": "Official catalogue or digital resource link located",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-5",
    "label": "Accessible formats confirmed with the branch",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-6",
    "label": "Opening hours and service schedule re-checked",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-7",
    "label": "Catalogue correction or complaint route confirmed",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-8",
    "label": "Reader identity and borrowing history excluded",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  }
];

export function evaluateCaseReview(checked = {}) {
  const completed = CASE_REVIEW_ITEMS.filter((item) => Boolean(checked[item.id])).length;
  const missing = CASE_REVIEW_ITEMS.filter((item) => !checked[item.id]);
  return { completed, total: CASE_REVIEW_ITEMS.length, percent: Math.round((completed / Math.max(CASE_REVIEW_ITEMS.length, 1)) * 100), missing, complete: missing.length === 0 };
}

export function suggestedCaseChecks(checked = {}) {
  return CASE_REVIEW_ITEMS.filter((item) => !checked[item.id]).slice(0, 4);
}
