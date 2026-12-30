# Public Shelter Pet Accommodation & Animal Reunification Support Directory (`#8093`)

## Route & Conflict-Free Architecture
- **Auto-discovered route:** `/learn/shelter-pet-accommodation-reunification-directory`
  - Registry file: [`src/learn/routes/shelter-pet-accommodation-reunification-directory.js`](../src/learn/routes/shelter-pet-accommodation-reunification-directory.js)
  - Discovered automatically by `src/learn/LearnRoutes.jsx`. No existing shared files (`src/App.jsx`, `Navbar.jsx`, `Services.jsx`, `src/locales/*.json`) are modified.
- **Feature directory:** [`src/features/shelterPetReunificationDirectory/`](../src/features/shelterPetReunificationDirectory/)
  - `catalog.js` — Verified HTTPS `.gov.in` / `.nic.in` official animal welfare, veterinary (`1962` MVU), disaster (`112`/`1077`/`1070`), and municipal sources; `official_reference`, `illustrative_demo`, and `unconfirmed_community` directory entries; evacuation checklist; reunification steps; temporary boarding handover questions; glossary.
  - `translations.js` — Multilingual plain-language instructions in English (`en`), Hindi (`hi`), and Tamil (`ta`) with matching HTML `lang` attribute.
  - `privacy.js` — Reuses `src/utils/dataMinimization.js` and `src/utils/safeContent.js`; masks owner names/phones/emails/IDs, bank/IFSC/UPI, OTPs, microchip/collar/tag IDs, street/door/flat numbers, and exact GPS coordinates; strips disallowed file/photo upload keys recursively.
  - `schema.js` — Strict ISO calendar date validation, HTTPS `.gov.in` / `.nic.in` URL validation (no query/fragment/credentials), provider and source validators blocking forbidden private/exact-location keys, and community report input validation.
  - `engine.js` — Pure functions for 180-day freshness expiration, non-fabricated capacity downgrade, multi-facet filtering, directory health counts, redacted unsent lost/found summary drafts, redacted unsent `[UNCONFIRMED]` community report drafts, and redacted `.txt`/`.json` checklist exports.
  - `storage.js` — Consent-gated `localStorage` draft persistence (`chs_shelter_pet_reunification_directory_v1`) with zero writes before opt-in, automatic pre-save redaction, one-click wipe, and in-memory fallback.
  - `DirectoryPanels.jsx` — Accessible UI panels for provider cards, reunification & boarding guide + safe draft builder, evacuation checklist, official authorities directory, `[UNCONFIRMED]` community report draft builder, and privacy/glossary reference.
  - `ShelterPetReunificationDirectory.jsx` — Keyboard-navigable, responsive, multilingual workspace reusing `StandardPageHeader` and `AsyncStatePanel`.
  - `workspace.css` — Mobile-first accessible styles with non-color-only badges (solid vs dashed borders), `:focus-visible`, `prefers-reduced-motion`, ≥44px touch targets, and `@media print`.

## Acceptance Criteria Coverage
1. **Published pet policy, capacity/update status, contact, and verification date:** Every provider card renders `petPolicy` (species, mode, carrier/leash, vaccination, service animal note), structured capacity/update state with `lastUpdatedAt`, official contact channel, and `lastVerifiedAt` with automatic 180-day `[OUTDATED]` expiry.
2. **Clearly label unconfirmed community reports:** Community tips are isolated under `verificationTier: 'unconfirmed_community'` with dashed borders, prominent `[UNCONFIRMED]` warning banners, filter controls, and coarse-zone-only display. New local report drafts are automatically tagged `[UNCONFIRMED]`.
3. **Link to official animal welfare and municipal services:** Dedicated tab and per-card source links covering AWBI, DAHD/1962 MVU, NDMA, SACHET, India Code, DePwD, CPGRAMS, RTI Online, and state veterinary/municipal/disaster portals — all clean HTTPS `.gov.in` / `.nic.in` URLs with offline fallback.
4. **Accessible, multilingual instructions & privacy safeguards:** `en`/`hi`/`ta` UI with dynamic `lang` attribute, skip link, keyboard-navigable tabs, live announcements, non-color-only badges, zero file uploads, consent-gated local storage, and automatic redaction of owner private details and exact locations of vulnerable animals.

## Data Flow
```mermaid
flowchart LR
    A["Static Bundled Catalog (catalog.js)"] --> B["Schema & URL Validators (schema.js)"]
    A --> C["Domain Engine (engine.js)"]
    U["Filters / Checklist / Report Draft"] --> C
    C --> D["Multilingual Accessible UI (en / hi / ta)"]
    U --> E["Privacy Redaction (privacy.js)"]
    E --> F["Consent-Gated Local Draft (storage.js)"]
    E --> G["Unsent Redacted Preview / Download"]
```

## Verification Commands
```bash
npx vitest run src/features/shelterPetReunificationDirectory src/learn/LearnRoutes.test.jsx
npx eslint src/features/shelterPetReunificationDirectory src/learn/routes/shelter-pet-accommodation-reunification-directory.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/shelterPetReunificationDirectory src/learn/routes/shelter-pet-accommodation-reunification-directory.js
npm run build
```
