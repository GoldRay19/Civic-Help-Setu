export default {
  id: 'irrigation-water-user-association-service-dispute-guide',
  title: 'Irrigation Water User Association Service and Dispute Guide',
  summary:
    'A practical guide to irrigation Water User Association (WUA) membership, canal scheduling notices, maintenance responsibilities, fee disclosures, state-specific sources, document checklists, and dispute resolution channels.',
  focus:
    'Identify responsible local and departmental authorities, check WUA coverage gaps, spot conflicting canal scheduling notices, and prepare structured grievances.',
  jurisdictionNote:
    'Participatory Irrigation Management (PIM) laws, WUA names (such as Pani Panchayat or Cooperative Irrigation Society), membership eligibility, water rates, maintenance handovers, and appeal forums differ across States and UTs. Always confirm the latest Act, rules, government orders, and active committee status through current official state department sources.',
  pageComponent: 'IrrigationWuaServiceDisputeGuide',
  steps: [
    {
      title: 'Confirm the canal tier, command area, and responsible authority',
      detail:
        'Identify the canal name, distributary or minor number, and outlet/chak code first. Match whether the issue sits with an Outlet Committee, a Water User Association (WUA), a Distributary/Project Committee, or the jurisdictional Section Officer (JE), Sub-Divisional Officer (AE), or Executive Engineer.',
    },
    {
      title: 'Check WUA coverage status and member roll rights',
      detail:
        'Verify whether a registered and active WUA covers your outlet, whether managing committee elections are current, and whether your name appears on the member or voter roll. Note whether tenants, sharecroppers, or lessees face recognition gaps under state rules.',
    },
    {
      title: 'Compare posted canal scheduling and rotation notices',
      detail:
        'Collect copies or clear photos of all rotation (warabandi), release, and closure notices for the same canal and outlet. Check issuing authority, issue date, signature/reference number, discharge allocation, and whether an older notice was formally cancelled.',
    },
    {
      title: 'Separate WUA maintenance duties from departmental works',
      detail:
        'Confirm which works fall under WUA upkeep (field channels, minor desilting, routine gate care) versus Water Resources Department obligations (main/branch canals, headworks, major lining, structural sluice repairs) using the applicable state handover order or MoU.',
    },
    {
      title: 'Verify fee, water rate, and contribution disclosures',
      detail:
        'Distinguish statutory government water rates/cess from WUA O&M levies, membership fees, or voluntary repair contributions. Ask for the published tariff, general body resolution, official numbered receipt, and annual accounts disclosure before paying.',
    },
    {
      title: 'Prepare evidence and use the proper dispute or appeal channel',
      detail:
        'Record a factual chronology without sensitive personal IDs. Raise local turn or roster concerns in writing with the WUA first where active, then escalate to the Section Officer/AE, Executive Engineer, Canal Officer/Superintending Engineer, District Collector, or state grievance/RTI channels if unresolved or if WUA coverage is missing.',
    },
  ],
  checklist: [
    {
      id: 'wua-doc-canal-outlet',
      label: 'Canal, distributary/minor, and outlet/chak code',
      category: 'schedule',
      detail: 'Identify the exact canal segment and outlet serving the plot.',
    },
    {
      id: 'wua-doc-land-tenancy',
      label: 'Redacted land/plot record or lease/tenancy note (where lawfully held)',
      category: 'membership',
      detail: 'Keep Aadhaar, PAN, and bank details masked when compiling shared records.',
    },
    {
      id: 'wua-doc-member-roll',
      label: 'Copy or extract of WUA member/voter roll and registration certificate',
      category: 'membership',
      detail: 'Confirm whether the outlet is covered and whether the committee term is valid.',
    },
    {
      id: 'wua-doc-rotation-notices',
      label: 'All posted warabandi / canal release and closure notices with dates',
      category: 'schedule',
      detail: 'Include board notices, circulars, and dates observed so conflicts are documented.',
    },
    {
      id: 'wua-doc-missed-turn-log',
      label: 'Dated missed-turn, low-gauge, or partial-supply log',
      category: 'schedule',
      detail: 'Note expected turn window, actual water arrival/stop time, and neighbouring outlet status.',
    },
    {
      id: 'wua-doc-maintenance-order',
      label: 'Handover agreement, MoU, or work responsibility note (if available)',
      category: 'maintenance',
      detail: 'Clarifies whether repair/desilting lies with the WUA or the Irrigation Department.',
    },
    {
      id: 'wua-doc-maintenance-photos',
      label: 'Dated safe-distance photos of damaged gate, breach, siltation, or missing gauge',
      category: 'maintenance',
      detail: 'Avoid entering deep or flowing canal structures or capturing bystanders.',
    },
    {
      id: 'wua-doc-fee-tariff',
      label: 'Published tariff, water rate demand, or WUA general body fee resolution',
      category: 'fees',
      detail: 'Check whether the fee is statutory government revenue or an approved WUA levy.',
    },
    {
      id: 'wua-doc-payment-receipts',
      label: 'Numbered payment receipts and annual account/audit summary (if requested)',
      category: 'fees',
      detail: 'Helps spot duplicate billing between department and WUA accounts.',
    },
    {
      id: 'wua-doc-acknowledgement',
      label: 'Signed representation copy, postal proof, or grievance portal acknowledgement',
      category: 'dispute',
      detail: 'Retain reference number, submission date, and office seal for escalation.',
    },
  ],
  scenarios: [
    {
      title: 'No WUA is formed or committee elections have lapsed',
      detail:
        'Do not wait for an inactive committee. Submit written representations directly to the jurisdictional Section Officer (JE) or Sub-Divisional Officer (AE) of the State Water Resources/Irrigation Department and copy the Executive Engineer.',
    },
    {
      title: 'Tail-end outlet is missing from the WUA boundary map',
      detail:
        'Request a certified copy of the command area/outlet jurisdiction map from the Irrigation Division or through RTI where applicable, and report the coverage gap to the Executive Engineer so interim water delivery stays accountable.',
    },
    {
      title: 'Tenant farmer, sharecropper, or lessee is denied scheduling information',
      detail:
        'State PIM Acts often tie voting membership to landholders, though water delivery concerns affect active cultivators. Confirm tenant/lessee rights under the state Act and seek schedule disclosures as public canal records.',
    },
    {
      title: 'WUA board notice contradicts an Irrigation Department release order',
      detail:
        'Preserve both notices with dates and issuing labels. Do not treat an unsigned or unreferenced local notice as superseding a signed departmental order; request written clarification from the Section Officer / Executive Engineer.',
    },
    {
      title: 'Contribution is demanded without receipt, tariff, or general body resolution',
      detail:
        'Ask for the written basis of the charge (statutory demand notice vs approved WUA resolution) and a numbered receipt payable to the official government treasury or registered WUA bank account.',
    },
    {
      title: 'Repair crosses two outlets or requires structural sluice/lining work',
      detail:
        'Cross-outlet, distributary, or structural repairs typically exceed routine outlet/field-channel duties. Log the defect with both the WUA and the departmental Sub-Divisional Office to avoid bounced responsibility.',
    },
  ],
  sourceHints: [
    'Use the State Water Resources / Irrigation Department portal to verify current PIM Acts, WUA election status, and canal release orders.',
    'Cross-check central command-area and participatory irrigation management guidance via the Ministry of Jal Shakti and Central Water Commission.',
    'Do not publish Aadhaar numbers, PAN, bank account numbers, phone numbers, or personal accusations in shared dispute logs.',
  ],
};
