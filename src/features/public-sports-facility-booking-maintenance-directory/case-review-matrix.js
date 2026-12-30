export const CASE_REVIEW_ITEMS = [
  {
    "id": "case-check-1",
    "label": "Facility owner and managing authority confirmed",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-2",
    "label": "Official booking or reservation route checked",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-3",
    "label": "Current fee schedule and effective date recorded",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-4",
    "label": "Accessibility details confirmed with the operator",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-5",
    "label": "Facility status based on a current public notice",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-6",
    "label": "Maintenance concern described with date and location",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-7",
    "label": "Official complaint channel and acknowledgement recorded",
    "detail": "Confirm this from a current official notice or safe direct observation before marking it complete."
  },
  {
    "id": "case-check-8",
    "label": "No participant or child personal data included",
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
