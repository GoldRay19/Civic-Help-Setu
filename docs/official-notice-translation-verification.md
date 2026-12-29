# Official Notice Translation and Plain-Language Verification Workflow (#7337)

## Route

- **Auto-discovered Learn route:** `/learn/official-notice-translation-verification`
- **Route descriptor:** `src/learn/routes/official-notice-translation-verification.js`
- **Feature directory:** `src/features/officialNoticeTranslationVerification/`

No shared application routing files (`App.jsx`, navigation menus, or `package.json`) were modified. The feature plugs directly into `LearnRoutes.jsx` via `import.meta.glob('./routes/*.js', { eager: true })` to stay conflict-free.

## Purpose & Scope

This workflow provides an independent, browser-side editorial interface for converting complex government notices into accessible plain-language **English** and **Hindi** summaries while retaining:

1. **Source traceability:** Every rule, fee, deadline, and authority detail links to an allowlisted HTTPS `.gov.in` / `.nic.in` source URL with jurisdiction scope, rule/gazette version, and last-verified date.
2. **Original-notice precedence:** A non-dismissible precedence rule states that the officially published notice in its authoritative language ALWAYS prevails over any plain-language summary or translation.
3. **Bilingual review:** Side-by-side comparison of original clause framing, plain-language English, plain-language Hindi, and a 5-point legal-meaning preservation checklist (negations, modal verbs, exact numbers/dates, exceptions/provisos, and authority scope).
4. **Version history:** Immutable revision table logging version tag, date, editorial role, review status, source version, and change summary.
5. **Jurisdiction-aware routing:** Routes across Central, State/UT (`IN`, `MH`, `DL`, `KA`, `TN`, `UP`, `KL`, plus `OTHER` fallback), District, and Local Body tiers.
6. **Transparent uncertainty:** Explicitly surfaces `verified`, `aging` (>90 days), `stale` (>180 days), `missing`, `conflicting`, `expired`, and `unavailable` states without inventing links, dates, fees, or live status claims.

## Safeguards & Privacy

- **Independent informational platform:** Clearly states it is NOT a government portal, does NOT provide legal advice, and does NOT guarantee outcomes.
- **No live integration implied:** Displays a static snapshot banner noting no live gazette or government API feeds are connected.
- **No file uploads:** `input[type="file"]` is intentionally omitted so sensitive personal notices are never uploaded.
- **Automatic PII redaction:** Draft inputs and version notes scrub Aadhaar-like numbers, PAN, email, phone, UPI IDs, OTP/passwords/tokens, bank/IFSC identifiers, and labeled personal names before local persistence.
- **Consent-gated local storage:** Uses versioned `localStorage` key `chs.official_notice_translation_verification.v1` only after explicit consent, with corrupt-payload recovery, memory fallback for SSR/private browsing, and one-click withdrawal/purge.
- **Link safety & CSV neutralization:** External URLs must pass HTTPS + allowlisted host checks (blocking spoofing domains, shorteners, credentials, IP literals, and localhost). CSV exports neutralize formula-injection prefixes (CWE-1236).

## Editorial Workflow State Machine

Allowed transitions in `schema.js` / `engine.js`:

- `draft` → `needs_legal_check`, `flagged_ambiguity`
- `needs_legal_check` → `bilingual_reviewed`, `flagged_ambiguity`, `draft`
- `bilingual_reviewed` → `approved_informational`, `needs_legal_check`, `flagged_ambiguity`
- `approved_informational` → `flagged_ambiguity`, `superseded`
- `flagged_ambiguity` → `needs_legal_check`, `superseded`
- `superseded` → *(terminal)*

Transitioning to `approved_informational` is **blocked** unless:
- Original-notice precedence acknowledgement is checked.
- All 5 legal-meaning preservation checks pass.
- No linked claim source is `missing`, `conflicting`, `stale`, `expired`, or `unavailable`.

## Assumptions

- Notice templates inside `catalog.js` are **illustrative samples** designed to demonstrate workflow behavior (statutory deadline preservation, expired fee handling, conflicting bilingual deadlines, and local-body routing). They are NOT official government orders.
- Official portal URLs point to verified public `.gov.in` / `.nic.in` roots existing in this repository's curated directory.
- Date freshness is evaluated deterministically against `DEFAULT_REFERENCE_DATE` (`2026-12-28`) or an injected `referenceDate` prop.

## Source & Content Update Process

1. Verify any new or updated notice directly from its official `.gov.in` / `.nic.in` portal (check for corrigenda or superseding orders).
2. Add the official host to `ALLOWED_OFFICIAL_HOSTS` in `privacy.js` only after verifying domain ownership.
3. Update `OFFICIAL_SOURCES` in `catalog.js` with exact `lastVerifiedDate`, `ruleVersion`, `expiryDate` (if time-bound), and `declaredStatus`.
4. Ensure every `claim` in `SAMPLE_NOTICES` references a valid `sourceId` (verified automatically by `privacyAndSchema.test.js`).
5. Run the test suite, lint, security lint, and build before opening a PR.

## Verification Commands

```bash
npx vitest run src/features/officialNoticeTranslationVerification src/learn/LearnRoutes.test.jsx
npx eslint src/features/officialNoticeTranslationVerification src/learn/routes/official-notice-translation-verification.js
npm run lint:security
npm run build
```
