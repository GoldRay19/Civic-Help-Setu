// Reviewed public extracts only. Date fields use Indian calendar days.
// Updated pages are new snapshots, never edits to a published version.
export const authorities = {
  aiims: { name: 'All India Institute of Medical Sciences, New Delhi', host: 'www.aiims.edu', state: 'Delhi' },
  kmch: { name: 'Kokrajhar Medical College & Hospital', host: 'kokrajharmch.assam.gov.in', state: 'Assam' },
  nha: { name: 'National Health Authority and Quality Council of India', host: 'pmjay.qcin.org', state: 'India' },
};

export const hospitals = {
  'aiims-delhi': { name: 'AIIMS New Delhi', authority: 'aiims', state: 'Delhi' },
  'kmch-assam': { name: 'Kokrajhar Medical College & Hospital', authority: 'kmch', state: 'Assam' },
};

export const topics = {
  referral: 'Referral criteria', waiting: 'Waiting lists', transfer: 'Inter-facility transfer',
  records: 'Transfer documents', help: 'Grievance channel',
};

const aiims = 'https://www.aiims.edu/index.php/en/citizen-charter?id=';
const initial = {
  version: 1, previous: null, published: null, effective: null, expires: null,
  checked: '2026-12-28', availability: 'available',
};

export const charters = [
  {
    ...initial, id: 'aiims-clinics', authority: 'aiims', hospital: 'aiims-delhi',
    title: 'Out Patient Department (OPD) Services', url: aiims + '229',
    sections: {
      referral: 'The charter asks for a referral from the AIIMS general outpatient department or a government institution for speciality and super-speciality clinics.',
    },
  },
  {
    ...initial, id: 'aiims-inpatient', authority: 'aiims', hospital: 'aiims-delhi',
    title: 'Indoor Services', url: aiims + '232',
    sections: {
      waiting: 'Departments maintain lists for routine surgery. Treating doctors can give urgent cases priority. Private rooms have a separate list through the Medical Superintendent’s office after a doctor’s recommendation.',
      transfer: 'The hospital lists an ambulance service for transfers to other hospitals. Confirm arrangements with the sending team.',
    },
  },
  {
    ...initial, id: 'aiims-complaints', authority: 'aiims', hospital: 'aiims-delhi',
    title: 'Complaints and Grievances', url: aiims + '233',
    sections: {
      help: 'The charter directs complaints to the Duty Officer in the Control Room and describes acknowledgement of complaints.',
    },
  },
  {
    ...initial, id: 'kmch-charter', authority: 'kmch', hospital: 'kmch-assam',
    title: 'Citizen Charter · updated 2 June 2026',
    url: 'https://kokrajharmch.assam.gov.in/document-details/citizen-charter-0',
    sections: {
      referral: 'The outpatient complex has an enquiry and registration desk. Admission decisions rest with the treating doctor. Specific external referral criteria are unconfirmed.',
      waiting: 'Each department keeps a routine surgery list. Doctors may prioritise emergencies.',
      transfer: 'The charter describes ambulance transfers to other hospitals within the city. Check directly for journeys outside the city.',
      help: 'Use the grievance box outside the Hospital Superintendent’s office or contact the Public Relations Officer.',
    },
  },
];

const bronze = {
  ...initial, id: 'nha-bronze-pc6', authority: 'nha',
  title: 'Bronze Quality Certification Standards · PC 6, amended November 2021',
  topic: 'records',
  extract: 'For hospitals under the Ayushman Bharat PM-JAY Bronze standard, PC 6 addresses unavailable beds or services. It describes a referral slip, documented clinical information and records of the referral in both directions.',
};

export const standards = [
  { ...bronze, availability: 'unavailable', url: 'https://nha.gov.in/img/resources/Bronze_Booklet.pdf#page=39' },
  { ...bronze, version: 2, previous: 1, url: 'https://pmjay.qcin.org/assets/img/nha-img/docs/Bronze%20Quality%20Certificate%20Standards.pdf#page=39' },
];
