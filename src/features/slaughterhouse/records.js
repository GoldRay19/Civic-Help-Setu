const ngt =
  'https://www.greentribunal.gov.in/sites/default/files/news_updates/';
const checked = '2026-12-26T13:57:05Z';
function source(scope, title, url, dated = null) {
  return {
    scope,
    title,
    url,
    dated,
    checked,
    published: null,
    effective: null,
  };
}
const sources = {
  delhi: source(
    'Delhi',
    'Joint inspection report · Annexure R-3 in operator filing, OA 214/2021',
    ngt +
      'Response%20by%20Qureshi%20Intl%20DS-MAX%20FNF%20Consortium%20Pvt.%20Ltd.%20in%20OA%20No.%20214%20of%202021%20%28Shailesh%20Singh%20Vs.%20CPCB%29.pdf#page=31',
    '2022-06-20',
  ),
  veterinary: source(
    'Delhi',
    'MCD · Veterinary Services operating procurement notice',
    'https://mcdonline.nic.in/portal/downloadFile/new_doc_nit_220926105438938.pdf#page=5',
  ),
  mcd: source(
    'Delhi',
    'Municipal Corporation of Delhi · MCD311 complaints',
    'https://mcdonline.nic.in/portal/feedback',
  ),
  dpcc: source(
    'Delhi',
    'Delhi Pollution Control Committee · Grievance cell',
    'https://www.dpcc.delhigovt.nic.in/uploads/sitedata/grievance.html',
  ),
  joint: source(
    'Maharashtra',
    'Kolhapur Joint Committee · OA 85/2024, pp. 155–158',
    ngt +
      'Report%20of%20the%20Joint%20Committee%20in%20OA%20No.85-2024%20%28page%20nos.153-222%29.pdf',
  ),
  imc: source(
    'Maharashtra',
    'Kolhapur district · Ichalkaranji Municipal Corporation contact',
    'https://kolhapur.gov.in/en/public-utility/ichalkaranji/',
  ),
  mpcb: source(
    'Maharashtra',
    'Maharashtra Pollution Control Board · Regional office complaint guidance',
    'https://www.mpcb.gov.in/en/faq',
  ),
  food: source(
    'India',
    'FSSAI · Slaughter House – Meat checklist, items 1 and 21',
    'https://www.fssai.gov.in/upload/advisories/2020/05/5ec4e47fceaeaCorrigendum_Letter_Food_Safety_Inspection_Checklist_20_05_2020.pdf#page=15',
    '2020-05-14',
  ),
};
function entry(id, kind, date, ref, en, hi) {
  return { id, kind, date, ref, en, hi, version: 1 };
}
const national = [
  entry(
    'animal',
    'Animal health',
    '2020-05-14',
    'food',
    'The national checklist covers veterinary checks before and after slaughter. No local finding is inferred.',
    'राष्ट्रीय सूची में वध से पहले और बाद की पशु चिकित्सा जाँच शामिल है। यह स्थानीय जाँच का निष्कर्ष नहीं है।',
  ),
  entry(
    'food',
    'Food safety',
    '2020-05-14',
    'food',
    'The national checklist covers the food licence and local authority clearance. Confirm individual records separately.',
    'राष्ट्रीय सूची में खाद्य लाइसेंस और स्थानीय निकाय की अनापत्ति शामिल हैं। अलग से पुष्टि करें।',
  ),
];
export default {
  sources,
  facilities: [
    {
      id: 'ghazipur',
      name: 'Ghazipur slaughterhouse',
      scope: 'Delhi',
      authority: 'Municipal Corporation of Delhi',
      department: 'Veterinary Services',
      metadata: 'veterinary',
      sanitation: 'mcd',
      environment: 'dpcc',
      years: [2021, 2022, 2023],
      records: [
        entry(
          'first',
          'Inspection',
          '2021-09-29',
          'delhi',
          'The committee recorded poor performance of the wastewater treatment plant.',
          'समिति ने अपशिष्ट जल शोधन संयंत्र के खराब प्रदर्शन को दर्ज किया।',
        ),
        entry(
          'followup',
          'Inspection',
          '2022-05-31',
          'delhi',
          'Follow-up while closed. No incoming wastewater was observed, limiting conclusions about normal operation.',
          'दोबारा जाँच के समय इकाई बंद थी। अपशिष्ट जल नहीं आ रहा था, इसलिए सामान्य संचालन का आकलन सीमित है।',
        ),
        entry(
          'process',
          'Waste treatment',
          '2022-06-20',
          'delhi',
          'The report describes primary, secondary and tertiary wastewater treatment stages.',
          'रिपोर्ट में अपशिष्ट जल शोधन के प्राथमिक, द्वितीयक और तृतीयक चरण बताए गए हैं।',
        ),
        entry(
          'order',
          'Operating notice',
          '2022-06-20',
          'delhi',
          'The report refers to closure by the Delhi Pollution Control Committee under a tribunal order. Present permission and reopening are unverified.',
          'रिपोर्ट में अधिकरण के आदेश पर दिल्ली प्रदूषण नियंत्रण समिति द्वारा बंद करने का उल्लेख है। वर्तमान अनुमति और फिर से खुलने की पुष्टि नहीं है।',
        ),
        ...national,
      ],
    },
    {
      id: 'ichalkaranji',
      name: 'Ichalkaranji Agro Foods',
      scope: 'Maharashtra',
      authority: 'Ichalkaranji Municipal Corporation',
      department: 'Medical Health Officer · joint inspection representative',
      metadata: 'joint',
      sanitation: 'imc',
      environment: 'mpcb',
      years: [2023, 2024, 2025],
      records: [
        entry(
          'earlier',
          'Inspection',
          '2023-04-11',
          'joint',
          'The joint report recalls treatment deficiencies noted by the state pollution board.',
          'संयुक्त रिपोर्ट में राज्य प्रदूषण बोर्ड द्वारा दर्ज शोधन की कमियों का उल्लेख है।',
        ),
        entry(
          'visit',
          'Inspection',
          '2024-02-23',
          'joint',
          'A municipal and pollution board visit report is included in the annexures.',
          'परिशिष्ट में नगरपालिका और प्रदूषण बोर्ड की संयुक्त निरीक्षण रिपोर्ट है।',
        ),
        entry(
          'review',
          'Inspection',
          '2025-06-18',
          'joint',
          'The committee observed aeration and recirculation while slaughter operations were paused.',
          'वध कार्य बंद होने पर समिति ने वायु संचार और जल का पुनः परिसंचरण देखा।',
        ),
        entry(
          'correction',
          'Corrective follow-up',
          '2025-06-18',
          'joint',
          'The committee reported closure of the earlier drain discharge arrangement. This is a dated observation.',
          'समिति ने नाले में निकासी की पुरानी व्यवस्था बंद होने की सूचना दी। यह उसी तारीख का अवलोकन है।',
        ),
        entry(
          'treatment',
          'Waste treatment',
          '2025-06-18',
          'joint',
          'The committee describes primary and secondary treatment followed by filtration.',
          'समिति ने प्राथमिक और द्वितीयक शोधन के बाद छानने की प्रक्रिया का वर्णन किया।',
        ),
        entry(
          'consent',
          'Permission',
          '2022-02-08',
          'joint',
          'The renewal cites the earlier consent through 31 October 2024.',
          'नवीनीकरण में पिछली सहमति 31 अक्टूबर 2024 तक दर्ज है।',
        ),
        {
          ...entry(
            'consent',
            'Permission',
            '2024-12-26',
            'joint',
            'The report cites Maharashtra Pollution Control Board consent through 31 October 2027. Check later orders before relying on that date.',
            'रिपोर्ट में महाराष्ट्र प्रदूषण नियंत्रण बोर्ड की सहमति 31 अक्टूबर 2027 तक बताई गई है। बाद के आदेश जाँचें।',
          ),
          version: 2,
        },
        ...national,
      ],
    },
  ],
};
