# Emergency Communication Outage & Alternate Channel Guide (`#8059`)

## Route & Isolated Architecture
- **Auto-discovered route:** `/learn/emergency-communication-outage-guide`
  - Registry file: [`src/learn/routes/emergency-communication-outage-guide.js`](../src/learn/routes/emergency-communication-outage-guide.js) (auto-discovered by `src/learn/LearnRoutes.jsx`, leaving `src/App.jsx`, `Navbar.jsx`, and other shared files untouched).
- **Feature directory:** [`src/features/emergencyCommunicationOutageGuide/`](../src/features/emergencyCommunicationOutageGuide/)
  - `privacy.js` — Reuses `src/utils/dataMinimization.js`, `src/utils/safeContent.js`, and `src/services/civicServiceOutageDirectoryService.js`; strips HTML/control chars, redacts PII/secrets/coordinates/reference IDs, allows only clean HTTPS official domains (plus statutory `osdma.org` / `www.osdma.org`), and neutralizes CSV formula injection.
  - `schema.js` — Strict calendar ISO date & timezone-aware timestamp validators, official source/channel/notice/maintainer-action validators, and `detectSpeculativeOrOperationalClaim` rejecting speculative restoration ETAs or unqualified operational assertions.
  - `catalog.js` — Grounded official national/state/district sources, three district profiles (`Odisha · Balasore`, `Kerala · Ernakulam`, `Assam · Kamrup Metropolitan`), alternate channels (radio, government websites, control rooms, official alert portals, public notice locations), clearly labeled `illustrative_edge_case` entries, plain-language glossary, conflict-handling steps, and low-bandwidth preparedness tips.
  - `engine.js` — Pure freshness/staleness logic (`>24h` outage notices, `>30d` stale contacts, `>90d` outdated contacts/sources, future date -> `unverified`), linked-source unavailability/staleness propagation, district+scope conflict detection (cross-district isolated), offline contact card builders (`.txt`, `.json`, `.csv`), role-gated maintainer status updates (`availabilityNotices.manage` via `src/services/accessControl.js`), immutable amendment versioning, and sanitized local-only correction drafts.
  - `storage.js` — Offline-first `localStorage` persistence with schema version checks, pre-save PII redaction, corrupt-JSON recovery, quota/blocked-storage handling, and SSR/Node safety.
  - `WorkspacePanels.jsx` — Accessible, text-first panels for Outage Notices & Conflicts, Alternate Channels, Offline Contact Card & Local Notes, Maintainer Review & Audit, and Guide & Sources.
  - `EmergencyCommunicationOutageGuide.jsx` — Responsive, keyboard-accessible (`ArrowLeft`/`ArrowRight`/`Home`/`End` tabs) page reusing `StandardPageHeader`, `AsyncStatePanel` (`LoadingState`, `EmptyState`, `ErrorState`), `useOptionalAuth`, and `fillTextPrintWindow`.
  - `workspace.css` — Scoped `.ecog-*` styles designed for low-bandwidth devices, 44px touch targets, `:focus-visible`, non-color-only status labels, `prefers-reduced-motion`, mobile widths (`360px+`), and `@media print`.

## Source Ownership & Official References (`lastCatalogReviewDate: 2026-12-30`)
**Owner:** Civic Help Setu Content Maintainers (catalog review only; underlying guidance is owned by the respective statutory authority listed below).

| Source | Owner / Publisher | Jurisdiction | URL | Last Verified |
| --- | --- | --- | --- | --- |
| SACHET — CAP Integrated Alert Portal | NDMA | India · National | `https://sachet.ndma.gov.in/` | 2026-12-30 |
| National Disaster Management Authority | NDMA, GoI | India · National | `https://ndma.gov.in/` | 2026-12-30 |
| MHA Disaster Management Division | MHA, GoI | India · National | `https://ndmindia.mha.gov.in/` | 2026-12-30 |
| ERSS — 112 | MHA, GoI | India · National | `https://112.gov.in/` | 2026-12-30 |
| Akashvani News / News On AIR | Prasar Bharati | India · National | `https://newsonair.gov.in/` | 2026-12-30 |
| Prasar Bharati | Prasar Bharati | India · National | `https://prasarbharati.gov.in/` | 2026-12-30 |
| Community Radio Directory | MIB | India · National | `https://mib.gov.in/` | 2026-12-30 |
| Broadcast Seva Portal | MIB | India · National | `https://new.broadcastseva.gov.in/` | 2026-12-30 |
| PIB Fact Check Unit | PIB | India · National | `https://factcheck.pib.gov.in/` | 2026-12-30 |
| IGOD — Districts Directory | NIC / MeitY | India · National | `https://igod.gov.in/districts` | 2026-12-30 |
| IMD — Mausam | MoES, GoI | India · National | `https://mausam.imd.gov.in/` | 2026-12-30 |
| Department of Telecommunications | DoT, MoC | India · National | `https://dot.gov.in/` | 2026-12-30 |
| OSDMA Emergency Contacts | OSDMA | State · Odisha | `https://www.osdma.org/emergency-contacts/` | 2026-12-30 |
| Balasore Disaster Management | District Admin, Balasore | Odisha · Balasore | `https://balasore.nic.in/disaster-management/` | 2026-12-30 |
| KSDMA | KSDMA | State · Kerala | `https://sdma.kerala.gov.in/` | 2026-12-30 |
| Ernakulam Disaster Management | District Admin, Ernakulam | Kerala · Ernakulam | `https://ernakulam.nic.in/disaster-management/` | 2026-12-30 |
| Ernakulam Contact Directory | District Admin, Ernakulam | Kerala · Ernakulam | `https://ernakulam.nic.in/en/contact/` | 2026-12-30 |
| ASDMA (SEOC 1070/1079, DEOC 1077) | ASDMA | State · Assam | `https://asdma.assam.gov.in/` | 2026-12-30 |
| Kamrup Metro District Admin | District Admin, Kamrup Metro | Assam · Kamrup Metropolitan | `https://kamrupmetro.assam.gov.in/` | 2026-12-30 |

## Update Process & Freshness Governance
1. **Freshness windows:**
   - Outage notices: flagged **Stale (>24h)** when `lastVerifiedAt` is more than 24 hours old.
   - Channel/contact entries: flagged **Stale** after **30 days** and **Outdated** after **90 days**.
   - Source references: flagged stale after **90 days**; `availabilityStatus: 'unavailable'` propagates automatically to dependent channels and notices.
   - Future timestamps are treated as **unverified**.
2. **Marking channels `unverified` or `unavailable`:**
   - Authorized maintainers (`availabilityNotices.manage`) open **Maintainer Review**, choose the channel, select `unverified` or `unavailable`, and supply a non-personal reason.
   - Prior records are retained with `isSuperseded: true` and `supersededById` (never silently overwritten).
   - Returning a channel to `verified` requires a clean HTTPS official source URL, a valid `YYYY-MM-DD` `lastVerifiedDate`, and a linked source that is not marked `unavailable`.
3. **Conflicting outage updates:**
   - Notices are grouped strictly by `(stateCode, district, groupId, serviceScope)`. Retracted notices are excluded from conflict pairs.
   - Conflicting updates render side by side with an alert banner instructing residents not to assume the network is operational.
4. **Adding new districts or radio/notice-board locations:**
   - Verify the official `.gov.in` / `.nic.in` / statutory URL, issuing authority, exact jurisdiction, and `lastVerifiedDate` first.
   - Never hardcode unverified local FM frequencies, street addresses, or district landlines; keep public notice locations `unverified` until an official circular is linked.
5. **No speculative restoration timelines:**
   - Schema validation rejects phrases claiming guaranteed uptime, unqualified operational status, or speculative restoration ETAs.

## Privacy & Explicit Limitations
- **Independent civic resource:** Not affiliated with any government agency and does not submit reports or contact authorities on a user's behalf.
- **No live network monitoring or probing:** Civic Help Setu does not ping telecom towers, broadcasters, or government websites. Browser `online`/`offline` state never indicates whether emergency networks are operational.
- **Illustrative edge cases clearly labeled:** Seeded outage notices and stale/unavailable demo channels carry `dataKind: 'illustrative_edge_case'` solely to test conflicting updates, stale contacts, and unavailable-source handling without fabricating live emergencies.
- **Browser-local maintenance scope:** `localStorage` persistence and client-side `accessControl.js` checks protect UI/helper workflows only. Shared multi-user publishing requires server/Firestore enforcement.
- **Data minimization:** Local backup notes, correction drafts, CSV/JSON/text exports, and audit entries redact phones, emails, Aadhaar/PAN, bank/IFSC details, OTPs, credentials, coordinates, and reference codes automatically.

## Rollback & Verification Commands
Rollback consists solely of reverting the new feature folder, route registry file, and this documentation file; zero shared app files or backend schemas are altered.

```bash
npx vitest run src/features/emergencyCommunicationOutageGuide src/learn/LearnRoutes.test.jsx
npx eslint src/features/emergencyCommunicationOutageGuide src/learn/routes/emergency-communication-outage-guide.js
npx eslint -c eslint.security.config.js --max-warnings 0 src/features/emergencyCommunicationOutageGuide src/learn/routes/emergency-communication-outage-guide.js
npm run build
```
