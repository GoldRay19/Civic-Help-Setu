export const FEATURE = {
  slug: 'ayushman-bharat-health-card-name-correction',
  title: 'Ayushman Bharat Card Download and Correction Guide',
  summary: 'A source-first guide to checking PM-JAY beneficiary records, correcting mismatches through the competent authority and retrieving an Ayushman card safely.',
  warning: 'This workspace does not check beneficiary eligibility, access health records or change a card. Confirm the applicable process with the National Health Authority or the relevant State Health Agency. Never enter Aadhaar numbers, OTPs, passwords or medical records here.',
  groups: ['Confirm scheme and jurisdiction', 'Find and verify beneficiary record', 'Prepare a correction request', 'Retrieve the card', 'Resolve errors and protect privacy'],
  tasks: [
    { id:'check-1', group:'Confirm scheme and jurisdiction', label:'Confirm whether the request concerns PM-JAY or a state-linked health assurance scheme; do not assume every state uses the same workflow.', required:true },
    { id:'check-2', group:'Confirm scheme and jurisdiction', label:'Identify the responsible State Health Agency, National Health Authority channel or authorised assistance point for the beneficiary’s state.', required:true },
    { id:'check-3', group:'Confirm scheme and jurisdiction', label:'Open the current official PM-JAY or State Health Agency page and record its title, HTTPS URL, issuing authority and date checked.', required:true },
    { id:'check-4', group:'Find and verify beneficiary record', label:'Use only the official beneficiary identification channel; keep OTPs and identity numbers out of this workspace and never share them with an intermediary.', required:true },
    { id:'check-5', group:'Find and verify beneficiary record', label:'Check whether the issue is card download, beneficiary record not found, name mismatch, demographic mismatch or a state portability issue.', required:true },
    { id:'check-6', group:'Find and verify beneficiary record', label:'If the record is not found, confirm the scheme and family eligibility route with the official helpline or State Health Agency instead of assuming ineligibility.', required:true },
    { id:'check-7', group:'Prepare a correction request', label:'Compare the displayed spelling with the supporting identity document and note the exact field that needs correction without copying full identity numbers.', required:true },
    { id:'check-8', group:'Prepare a correction request', label:'Check the current official list of accepted proof documents and whether correction must be handled by a beneficiary helpdesk, authorised centre or State Health Agency.', required:true },
    { id:'check-9', group:'Prepare a correction request', label:'Prepare copies only as instructed by the competent authority; retain the original acknowledgement and avoid sending documents to unofficial contacts.', required:true },
    { id:'check-10', group:'Retrieve the card', label:'After confirming the beneficiary record, follow the official card download or e-card retrieval instructions for the current portal or authorised channel.', required:true },
    { id:'check-11', group:'Retrieve the card', label:'Check that the downloaded card belongs to the intended beneficiary and that visible details are legible before printing or sharing it securely.', required:true },
    { id:'check-12', group:'Resolve errors and protect privacy', label:'For failed OTP, unavailable record, download error or unresolved mismatch, record the error text and date; do not retry through unofficial websites.', required:true },
    { id:'check-13', group:'Resolve errors and protect privacy', label:'Use the official PM-JAY grievance or State Health Agency escalation route and keep the acknowledgement for follow-up.', required:true },
    { id:'check-14', group:'Resolve errors and protect privacy', label:'Remove downloaded copies from shared devices and do not post cards, QR codes, health details or identity documents publicly.', required:true },
  ],
  sourceTypes: ['National Health Authority / PM-JAY portal', 'State Health Agency publication', 'Official beneficiary helpdesk notice', 'Official grievance channel']
};
export const EMPTY_SOURCE = { authority:'', jurisdiction:'', title:'', url:'', publishedAt:'', verifiedAt:'', section:'', status:'unverified' };
