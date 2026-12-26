/** @typedef {{id:string, title:string, format:string, expiry:string}} DocumentItem
 * @typedef {{id:string, title:string, jurisdiction:string, state:string, authority:string,
 * type:string, version:number, items:DocumentItem[], note:string,
 * source:{title:string,url:string,checked:string,published:string|null,effective:string|null,expires:string|null}} Checklist
 */
const ghmc = {
  jurisdiction: 'Hyderabad', state: 'Telangana', authority: 'Greater Hyderabad Municipal Corporation',
};
const ndmc = {
  jurisdiction: 'New Delhi', state: 'Delhi', authority: 'New Delhi Municipal Council',
};
const source = (title, url) => ({
  title, url, checked: '2026-12-26', published: null, effective: null, expires: null,
});
const charter = source('GHMC Citizen’s Charter • services 5–7',
  'https://www.ghmc.gov.in/CitizenCharter/CitizenCharter-19.06.pdf#page=4');
const health = source('NDMC • Online Health Trade License registration form',
  'https://online.ndmc.gov.in/hl/htl/applicants/register.aspx');
const unspecified = 'Expiry unspecified. Confirm current validity with the office.';
const item = (id, title, format, expiry = unspecified) => ({ id, title, format, expiry });
const form = item('form', 'Application', 'Prescribed municipal form');
const copyNote = 'The charter mentions attestation for copies. Check with GHMC which enclosures apply to your request.';
const uploads = [
  item('photo', 'Licence keeper photograph', 'JPG'),
  item('identity', 'Identity proof', 'JPG, DOC or PDF', 'Check the expiry printed on your proof. The portal has a document expiry field.'),
  item('address', 'Address proof', 'JPG, DOC or PDF'),
  item('occupancy', 'Proof of ownership, occupation or tenancy', 'JPG, DOC or PDF'),
];

/** @type {Checklist[]} */
export const catalog = [
  ...['new', 'renewal'].map(type => ({
    ...ndmc, id: 'ndmc-health-' + type, version: 1, type,
    title: type === 'new' ? 'Health trade licence • new' : 'Health trade licence • renewal',
    note: 'Selected form fields only. Requirements depend on the business. For the documents table, keep files below 2 MB and check the live field instructions.',
    source: health,
    items: type === 'new' ? uploads : [
      item('licence', 'Existing licence', 'Picture of licence. Check file type on the portal.', 'The renewal form asks for the existing expiry date. Enter it only on the official portal.'),
      ...uploads,
    ],
  })),
  {
    ...ghmc, id: 'ghmc-trade', title: 'Trade licence • new online application', type: 'new', version: 1,
    note: 'Selected uploads for the online provisional stage. Ask GHMC about further verification.',
    source: source('GHMC • Online procedure for new trade licence, page 1',
      'https://ghmc.gov.in/Townplanning_Reports/Online_Procedure_Trade.pdf#page=1'),
    items: [
      item('identity', 'Identity proof', 'Online upload. File type unspecified.'),
      item('lease', 'Lease deed or evidence of legal occupancy', 'Online upload. File type unspecified.'),
    ],
  },
  {
    ...ghmc, id: 'ghmc-dog', title: 'Pet dog licence', type: 'new', version: 1,
    source: charter, note: copyNote,
    items: [form, item('noc', 'Neighbour consent', 'No-objection certificate'),
      item('health', 'Animal health certificate', 'Certificate from a veterinarian')],
  },
  ...['Birth', 'Death'].map(name => ({
    ...ghmc, id: 'ghmc-' + name.toLowerCase() + '-copy', version: 1, type: 'copy',
    title: name + ' certificate • extra copy', source: charter, note: copyNote, items: [form],
  })),
];
