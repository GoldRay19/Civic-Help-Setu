# Evidence-Based Contributor Badge Catalogue & Design System

## Overview
Recognition in Civic Help Setu celebrates meaningful, verifiable public work across the repository using a cohesive enamel-style badge system. Every badge has a distinct silhouette, accessible text alternative, transparent eligibility rule, and reproducible earning logic linked directly to verified GitHub activity.

The catalogue strictly separates two badge families so they are never conflated:

1. **Achievement Milestones (`BADGE_DEFINITIONS`, `badgeType: 'milestone'`)**: Recognize specific, verifiable accomplishments such as a contributor's first merged pull request, documentation, accessibility, civic research, bug fixing, feature delivery, testing, security hardening, constructive public code review, and sustained participation.
2. **Contributor Ranks (`RANK_BADGE_DEFINITIONS`, `badgeType: 'rank'`)**: Represent cumulative weighted standing computed by `src/services/contributorRankingService.js` (`INITIATE` → `APPRENTICE` → `BUILDER` → `CORE_STEWARD` → `FELLOW`).

---

## Visual Design System & Accessibility

All visual assets are rendered by `src/components/community/ContributorBadgeEmblem.jsx` using a uniform `viewBox="0 0 64 64"` enamel SVG frame paired with high-legibility `lucide-react` glyphs (`strokeWidth` tuned up to `2.5` at compact `xs` 22px sizes).

- **Distinct Silhouettes**: No badge relies on color alone. Each badge family and category uses a distinct shape and icon.
- **Warm Celebratory Finish**: Subtle diagonal enamel sheen and warm palettes aligned with Civic Help Setu's community identity—avoiding clutter, childish motifs, or pay-to-win cues.
- **States**:
  - `earned`: Full enamel gradient, subtle highlight, crisp white glyph.
  - `locked`: Desaturated dashed etched silhouette with subtle lock pip on `sm+` sizes.
  - `revoked`: Muted hollow outline with explicit revocation tombstone notice in detail views.
- **Themes & Accessibility**: Supports dark mode (`:root:not([data-theme="light"])`), light mode (`[data-theme="light"]`), mobile viewports, `prefers-reduced-motion: reduce`, `prefers-contrast: more`, and `forced-colors: active`. Every emblem provides descriptive `aria-label` text (or `aria-hidden="true"` when paired with a visible label).
- **Detail Views & Tooltips**: Hover tooltips summarize criteria; clicking or pressing Enter opens `ContributorBadgeDetailModal` (`role="dialog"`, Escape to close, focus restored) with meaning, earning explanation, UTC earning date, safe GitHub contribution links, and a correction link.

---

## Achievement Milestone Badge Catalogue

| Badge ID | Badge Name | Visual Asset ID / Shape / Icon | Palette | Meaning | Criteria & Earning Logic |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `FIRST_MERGED_PR` | First Voyage | `badge-first-merged-pr` · `medallion` · `Flag` | Saffron Gold (`#f59e0b` → `#d97706`) | Welcomes a contributor landing their first verified pull request. | `mergedPRCount >= 1` (non-reverted, human author) |
| `DOC_STEWARD` | Documentation Steward | `badge-doc-steward` · `bookmark` · `BookOpen` | Teal / Jade (`#14b8a6` → `#0f766e`) | Celebrates clear guides and contributor documentation. | `docsEditedCount >= 3` across merged PRs/docs |
| `ACCESSIBILITY_ADVOCATE` | Accessibility Advocate | `badge-accessibility-advocate` · `rosette` · `Accessibility` | Indigo / Cobalt (`#6366f1` → `#4338ca`) | Recognizes WCAG, ARIA, keyboard, and screen-reader improvements. | `accessibilityPRCount >= 1` (PR tagged `accessibility` or `a11y`) |
| `CIVIC_RESEARCHER` | Civic Researcher | `badge-civic-researcher` · `octagon` · `Compass` | Terracotta (`#ea580c` → `#c2410c`) | Honors verified official schemes, government sources, and civic data. | `civicResearchPRCount >= 1` (PR tagged `civic-research`, `civic-data`, or `research`) |
| `BUG_SQUASHER` | Bug Squasher | `badge-bug-squasher` · `hexagon` · `Bug` | Coral Crimson (`#e11d48` → `#be123c`) | Rewards steady debugging and regression fixes. | `mergedBugfixPRs >= 2` (PRs tagged `bug`, `bugfix`, or `fix`) |
| `FEATURE_BUILDER` | Feature Builder | `badge-feature-builder` · `diamond` · `Sparkles` | Royal Plum (`#9333ea` → `#7e22ce`) | Celebrates shipping citizen-facing capabilities end to end. | `mergedFeaturePRs >= 2` (PRs tagged `feature` or `enhancement`) |
| `TEST_GUARDIAN` | Test Guardian | `badge-test-guardian` · `shield` · `ShieldCheck` | Emerald (`#10b981` → `#047857`) | Highlights automated tests protecting civic workflows. | `testsAuthored >= 5` passing test cases in merged PRs |
| `SECURITY_SENTINEL` | Security Sentinel | `badge-security-sentinel` · `shield-crest` · `Lock` | Deep Sapphire (`#0284c7` → `#0369a1`) | Recognizes security boundary, CSP, or privacy hardening. | `securityPRCount >= 1` (PR tagged `security` or `hardening`) |
| `REVIEW_ALLY` | Review Ally | `badge-review-ally` · `ribbon-seal` · `MessageSquareCheck` | Warm Amber (`#d97706` → `#b45309`) | Thanks contributors for constructive public code reviews. | `publicReviewsConducted >= 3` (private reviews & trivial `"LGTM"`/`"+1"` excluded) |
| `SUSTAINED_STEWARD` | Sustained Steward | `badge-sustained-steward` · `laurel-medallion` · `CalendarCheck2` | Sunrise Gold (`#ca8a04` → `#a16207`) | Celebrates steady, long-term community stewardship. | `activeWeeks >= 4` OR `activeMonths >= 2` from verified public events |

No milestone badge relies on popularity, star counts, or arbitrary maintainer preference.

---

## Contributor Rank Badge Catalogue

Rank badges reflect cumulative weighted scores from `contributorRankingService.js` (`calculateContributorScore`) and are displayed separately from achievement milestones.

| Badge ID | Rank Name | Visual Asset ID / Shape / Icon | Palette | Score Range | Meaning |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `RANK_INITIATE` | Initiate | `rank-initiate` · `crest-ribbon` · `Sprout` | Sandstone (`#78716c` → `#57534e`) | `0 – 29 pts` | Starting standing for newcomers making early verified contributions. |
| `RANK_APPRENTICE` | Apprentice | `rank-apprentice` · `crest-ribbon` · `Hammer` | Burnished Copper (`#c2410c` → `#9a3412`) | `30 – 74 pts` | Consistent contributor delivering validated improvements. |
| `RANK_BUILDER` | Builder | `rank-builder` · `crest-banner` · `Layers` | Brushed Slate (`#475569` → `#334155`) | `75 – 149 pts` | Reliable contributor delivering substantive features, fixes, and tests. |
| `RANK_CORE_STEWARD` | Core Steward | `rank-core-steward` · `crest-shield` · `Award` | Polished Gold (`#d97706` → `#92400e`) | `150 – 299 pts` | Active reviewer and steward guiding repository quality. |
| `RANK_FELLOW` | Civic Fellow | `rank-fellow` · `crest-crown` · `Crown` | Sapphire & Gold (`#2563eb` → `#1d4ed8`) | `300+ pts` | Long-term pillar steering open civic infrastructure and mentorship. |

---

## Reproducibility, Deduplication & Evidence Model

1. **Order-Independent Evaluation**: `evaluateContributorBadges(username, rawEvents)` sorts valid events deterministically by `(timestamp, dedupeKey)` before counting signals and generating digests, ensuring replaying identical events in any order yields identical awards.
2. **Duplicate Prevention**:
   - Event payloads are deduplicated by `eventId`, or fallback PR/type/commit/timestamp signature.
   - `ContributorBadgeLedger.awardBadge()` enforces case-insensitive username normalization and blocks duplicate active singular lifetime badges.
3. **Invalid / Bot Exclusion**:
   - Automated bots (`[bot]`, `dependabot`, `renovate`, `github-actions`, `allcontributors`) are excluded via `isBotAccount()`.
   - Events with `draft`, `closed`, `spam`, `invalid`, `rejected`, or `unmerged` statuses do not qualify.
   - Reverted or revoked PR numbers poison matching merged events regardless of event arrival order.
4. **Evidence Digests & Safe Links**:
   - Each award records a deterministic digest (`dig_xxxxxxxx`), UTC earning timestamp, and safe HTTPS GitHub links validated by `validateContributionUrl()` (blocks `javascript:`, `http:`, `data:`, and unrelated origins).
5. **Portable JSON Export**: `ledger.exportPortableRecord(username)` exports schema version `2.0.0` separating `milestones`, `revokedMilestones`, `rank`, and `auditLog`.

---

## Privacy, Revocation & Correction Path

1. **Privacy Protection**:
   - Private review activity (`isPrivate: true` or `visibility: 'private'`) is excluded from evaluation and never rendered.
   - `sanitizeEvidence()` strips personal and sensitive fields (`email`, `ip`, `ipAddress`, `phone`, `location`, `realName`, `privateReviewBody`, `privateComment`, `commentBody`, `token`, `sessionId`, `rawHeaders`, `userAgent`).
2. **Revocation Tombstones**:
   - `ledger.revokeBadge()` and `ledger.reconcileFromActivity()` mark disqualified badges as `revoked` with an immutable tombstone (`reason`, `revokedAt`, `revertedPrNumber`) and append a `REVOKED` audit log entry without erasing history.
3. **Correction / Appeal Path**:
   - If a contributor believes a badge is missing or awarded incorrectly, they can open a pre-filled correction request via `createCorrectionRequestPayload()` or the **"Report an error" / "Missing this badge? Request review"** link in the badge detail dialog and gallery footer. Only public PR numbers and handles should be submitted—never personal data or private review contents.

---

## Verification & Execution

Run the badge service and UI tests:
```bash
npx vitest run src/services/contributorBadgeService.test.js src/services/contributorRankingService.test.js src/components/community/ContributorBadgeShowcase.test.jsx src/components/community/ContributorRecognitionDirectory.test.jsx
```
