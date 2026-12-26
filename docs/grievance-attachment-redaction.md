# Local attachment redaction (#6139)

Open **Complaint evidence organizer → Safe attachment and evidence redaction guide**
at `/complaint-evidence`. Choose a file inside **Redact a grievance attachment**.
The organizer’s separate manifest form can save filenames and notes. Editing
a file here never populates that form or sanitizes existing manifest entries.

## Local handling

- Keep an untouched original separately. Choose one UTF-8 TXT (64 KiB) or
  JPEG/PNG (5 MiB, maximum 12 million pixels, 8192 per side). MIME when
  supplied, extension, byte size and decoding are checked. Image headers are
  checked before decoding. PDF, SVG and office formats are unsupported.
- Text uses the existing local privacy assistant in full placeholder mode.
  Inspect the whole file for missed names, addresses, unusual number formats
  and contextual clues. Select text with Shift and arrows, then remove it.
  Download is unavailable until at least one removal has been applied.
- Images require manual redaction. Drag or enter pixel coordinates measured
  from the top left. Apply opaque boxes with extra margin. A new opaque
  canvas is encoded as a single PNG, without copying source tags, layers,
  additional frames or original bytes. Encoders can add new format metadata.
  No OCR, face or code detection is performed. Check visible reflections,
  QR codes, signatures and other indirect identifiers.
- Preview and download share the same blob. Confirm each export. Editing
  revokes the preview link and resets approval. Generic output filenames
  omit the original name. Inspect the downloaded file again before sharing.
- File bytes, edits and the last 20 activity labels and times are transient.
  Recovery of sensitive files is intentionally disabled. Clearing, account
  changes and unmounting discard the working session. Browser memory cannot
  be securely erased by the page. Downloads remain on disk. The dedicated
  print action includes only general checks, activity times and the citation.
- No attachment upload, shared record edit, automated submission, analytics
  event or server permission is needed. Anyone using this browser session
  can see an open editor. Clear it before handing over the device.

## Source review

The [CPGRAMS portal](https://pgportal.gov.in/) identifies DARPG as its
content owner. It is a national reference only. Attachment rules for other
authorities must be verified separately. The editor limits are local
implementation choices. Redaction does not guarantee acceptance or anonymity.

Maintainers append sequential entries in attachment/guidance.js with a
verified URL, jurisdiction, authority, page update date, UTC verification time,
status and review rationale. Preserve earlier versions. Git and PR review
record authorship, timing and change reasons. Recheck within 90 days or on
change. Flag conflicts and unavailable references. Do not accept user-provided
source edits. No new dependencies or schema changes. Revert this feature
commit to roll back.

## Verification

Run Vitest for the attachment folder, EvidenceRedactionGuide, complaint
organizer and both redaction services. With synthetic files, verify offline
editing, keyboard selections, invalid-file recovery and fresh approval after
editing. Decode a downloaded PNG and check every marked region is opaque
black, nearby unmarked pixels remain visible and a synthetic source metadata
marker is absent. Compare TXT output with preview. Inspect print preview,
network requests and storage for sensitive data. Never use real evidence in
tests, screenshots or issue reports.
