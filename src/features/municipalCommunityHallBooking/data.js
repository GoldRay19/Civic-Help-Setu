export const FEATURE = {
  id: 'municipal-community-hall-booking-guide',
  title: 'Municipal Community-Hall Booking Rules, Fee Schedule and Refund Conditions Explorer',
  summary: 'Compare source-backed municipal hall rules, facility details, booking charges, deposits, cancellation conditions and official application channels.',
  disclaimer: 'This is an information and preparation workspace, not a reservation system. Availability is unknown unless an official live source confirms it. Do not infer capacity, amenities, fees or refund outcomes from an unverified listing.',
  contentStatus: 'editorial-template',
  jurisdictionNote: 'Each hall entry must identify the municipal authority, facility and jurisdiction to which the published terms apply.',
  sourcePolicy: 'Publish facility-specific details only when supported by a dated official record. Store the source title, authority, jurisdiction, URL, effective date and last-verified date.',
  tasks: [
    {id:'hall-1',label:'Identify the municipal authority or facility manager that controls the hall and accepts booking applications.',group:'Authority and facility identity',required:true},
    {id:'hall-2',label:'Record the hall name, address or locality and a stable facility identifier from an official directory.',group:'Authority and facility identity',required:true},
    {id:'hall-3',label:'Record capacity, rooms, accessibility features, power, sanitation and other amenities only when the official facility record states them.',group:'Authority and facility identity',required:true},
    {id:'hall-4',label:'Link the current official booking policy and confirm which halls and event types it covers.',group:'Authority and facility identity',required:true},
    {id:'hall-5',label:'Record the published base booking fee, unit, applicable event duration and effective date from an official fee schedule.',group:'Fees and deposits',required:true},
    {id:'hall-6',label:'Record security deposit, cleaning charge, service charge, taxes or other additional amounts separately; do not combine unspecified charges.',group:'Fees and deposits',required:true},
    {id:'hall-7',label:'Identify the official payment channel, payment deadline and receipt or acknowledgement process.',group:'Fees and deposits',required:true},
    {id:'hall-8',label:'Record permitted and prohibited uses, event-hour restrictions, occupancy limits and any priority rules from the published policy.',group:'Booking conditions',required:true},
    {id:'hall-9',label:'Record the cancellation notice window and the authority’s stated method for requesting cancellation.',group:'Cancellation and refunds',required:true},
    {id:'hall-10',label:'Record the refund percentage or amount for each published cancellation window only when the official schedule specifies it.',group:'Cancellation and refunds',required:true},
    {id:'hall-11',label:'Record non-refundable charges, deposit deductions, rescheduling conditions and expected processing steps only when officially published.',group:'Cancellation and refunds',required:false},
    {id:'hall-12',label:'If refund terms are not published, display them as unavailable and direct users to ask the facility manager; never infer a refund amount.',group:'Cancellation and refunds',required:true},
    {id:'hall-13',label:'Identify the official application channel, required documents and the authority responsible for approving or declining the booking.',group:'Application and availability',required:true},
    {id:'hall-14',label:'Show availability as unknown unless a current official live availability source is available; a directory entry is not a reservation confirmation.',group:'Application and availability',required:true},
    {id:'hall-15',label:'Prepare a printable checklist of the event date, hall identity, required documents, official fee source, deposit, payment receipt and cancellation terms.',group:'Application and availability',required:true},
    {id:'hall-16',label:'Test duplicate facility records, missing fee schedules, missing refund terms and stale official links before publishing an entry.',group:'Application and availability',required:true}
  ],
};
export const EMPTY_SOURCE = { authority: '', jurisdiction: '', reference: '', url: '', publishedAt: '', verifiedAt: '', section: '', state: 'unverified' };
