export default {
  id: 'public-handpump-rural-water-repair-tracker',
  title: 'Public Handpump and Rural Drinking Water Asset Repair Tracker',
  summary:
    'Directory and offline-first repair preparation workspace for public handpumps and rural drinking water assets, with responsible department mapping, safe location precision, provenance metadata, and duplicate/ownership checks.',
  focus:
    'Asset provenance, uncertain ownership escalation, duplicate asset detection, safe location privacy, and offline-first resident report preparation for unsafe, non-functional, or contaminated water points.',
  jurisdictionNote:
    'Rural water asset custodianship, operation and maintenance responsibilities, and grievance channels vary by State/UT, district, and Gram Panchayat. Entries marked as illustrative reference records do not reflect live asset functionality. No complaint is transmitted to a government office from this workspace.',
  pageComponent: 'HandpumpWaterAssetRepairTracker',
  steps: [
    {
      title: 'Check asset identity and duplicates before logging',
      detail:
        'Search existing asset entries by asset code, public landmark, village, or approximate proximity to avoid splitting repair follow-ups across duplicate records.',
    },
    {
      title: 'Confirm the responsible department and ownership certainty',
      detail:
        'Verify whether the asset is maintained by the Gram Panchayat / VWSC, Block or District PHED / RWSS, state Jal Nigam, or a campus authority. If ownership is uncertain or disputed, request written custody confirmation first.',
    },
    {
      title: 'Review public data provenance and freshness',
      detail:
        'Distinguish historical functionality assessments from live operational status, and check whether source records are older than 90 days before relying on them.',
    },
    {
      title: 'Prepare a safe, privacy-preserving report offline or online',
      detail:
        'Describe whether the asset is unsafe, non-functional, or contaminated from a safe distance. Use coarse location precision and remove personal phone numbers, Aadhaar-like numbers, or private house details.',
    },
    {
      title: 'Submit through the verified official channel and track locally',
      detail:
        'Use the official Gram Panchayat, state Jal Jeevan Mission portal, or CPGRAMS channel where applicable. Record any external acknowledgement number separately from local draft status.',
    },
  ],
  checklist: [
    { id: 'chk-duplicate', label: 'Checked for duplicate handpump or water-asset records in the same village/block' },
    { id: 'chk-ownership', label: 'Verified responsible department or flagged uncertain/disputed ownership' },
    { id: 'chk-safety', label: 'Observed unsafe, non-functional, or contamination issue from a safe distance' },
    { id: 'chk-privacy', label: 'Used coarse public location precision and omitted personal identifiers' },
    { id: 'chk-provenance', label: 'Checked source date, publication status, and jurisdiction scope' },
    { id: 'chk-channel', label: 'Confirmed the official repair channel before submitting externally' },
  ],
  scenarios: [
    {
      title: 'Asset ownership is disputed between Panchayat and PHED',
      response:
        'Mark ownership as disputed, keep both candidate departments visible, and prepare a custody clarification request before escalating repairs.',
    },
    {
      title: 'Two residents log the same school-road handpump under different names',
      response:
        'Use duplicate detection (name tokens, Gram Panchayat, asset code, and coarse proximity) to flag potential matches and preserve provenance from both records.',
    },
    {
      title: 'Water looks muddy, smells of sewage, or causes illness concerns',
      response:
        'Stop drinking the water immediately, alert nearby users to use an alternate safe source, contact the nearest Primary Health Centre for health advice, and mark the report Contaminated.',
    },
    {
      title: 'Resident has no mobile data while inspecting a broken handpump',
      response:
        'Save the report offline in this browser with a stable deduplication key. Export a plain-text or JSON copy later or submit externally once connectivity returns.',
    },
  ],
  sourceHints: [
    'Jal Jeevan Mission 2.0 Operational Guidelines (Department of Drinking Water and Sanitation): Gram Panchayat / VWSC O&M and section 3.6.1 review flow.',
    'JJM Functionality Assessment 2024 index: historical assessment data does not verify live status of an individual handpump.',
    'State portal reference verified in this repository: JJM Uttar Pradesh (jjm.up.gov.in). Confirm current channels for other states via services.india.gov.in.',
  ],
};
