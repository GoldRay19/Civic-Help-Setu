export const CASE_REVIEW_ITEMS = [
  {
    "id": "case-check-1",
    "label": "School and meal programme identified",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-2",
    "label": "Concern classified as quality, supply, hygiene or access",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-3",
    "label": "Observation date and service period recorded",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-4",
    "label": "Evidence is factual and non-identifying",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-5",
    "label": "Supplier detail taken only from a public official record",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-6",
    "label": "Correct school, block or district authority identified",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-7",
    "label": "Published escalation process checked",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-8",
    "label": "Child identity and health information excluded",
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
