export const areas = {
  gcc: ['Greater Chennai Corporation', 'ग्रेटर चेन्नई नगर निगम'],
  ndmc: ['New Delhi Municipal Council area only', 'केवल नई दिल्ली नगरपालिका परिषद क्षेत्र'],
  other: ['Other or unsure', 'अन्य या अनिश्चित'],
};

export const steps = {
  release: ['Ask the hospital or local authority about release paperwork before arranging travel.', 'यात्रा तय करने से पहले अस्पताल या स्थानीय अधिकारी से पार्थिव शरीर सौंपने के दस्तावेज़ पूछें।'],
  transport: ['Optional transport • Ask the provider about pickup, accessibility, costs and any documents needed.', 'वैकल्पिक परिवहन • सेवा प्रदाता से स्थान, सुगमता, खर्च और ज़रूरी कागज़ पूछें।'],
  facility: ['Optional facility • Ask your chosen provider about availability, access, charges and paperwork.', 'वैकल्पिक सुविधा • अपनी पसंद के केंद्र से उपलब्धता, सुगमता, शुल्क और दस्तावेज़ पूछें।'],
  register: ['Check registration promptly with the registrar where the death occurred. Ask about reporting time limits.', 'मृत्यु वाले स्थान के पंजीयक से जल्द पंजीकरण और समय सीमा की जानकारी लें।'],
  certificate: ['Ask the registrar how to obtain the death certificate. Check the spelling and dates.', 'पंजीयक से मृत्यु प्रमाणपत्र पाने का तरीका पूछें। नाम और तारीखें जाँचें।'],
  notify: ['If applicable, ask the employer, pension office, insurer or bank which proof and authorisation they accept. Keep receipts privately.', 'जहाँ लागू हो, नियोक्ता, पेंशन कार्यालय, बीमा कंपनी या बैंक से स्वीकार्य प्रमाण और अनुमति पूछें। रसीदें निजी रखें।'],
};
export const later = ['certificate', 'notify'];

const gcc = 'https://chennaicorporation.gov.in/gcc/';
const tn = 'https://gccapp.chennaicorporation.gov.in/birth_death_tn/';
const registration = ['Tamil Nadu • Civil Registration', tn + 'index.jsp'];
const council = ['NDMC • Birth & Death Registration', 'https://www.ndmc.gov.in/departments/public_health_BD_reg.aspx'];
export const routes = {
  gcc: {
    help: [['GCC • 1913', gcc + 'complaints/'], 'Call 1913 for municipal complaints. Ask for help if a service is inaccessible.', 'नगर निगम की शिकायत के लिए 1913 पर कॉल करें। सेवा का उपयोग कठिन हो तो सहायता माँगें।'],
    facility: [['GCC • Health', gcc + 'department/health/'], 'GCC lists burial and cremation at its grounds as free. Confirm the site and any separate extras.', 'निगम अपने स्थलों पर दफ़न और दाह संस्कार निःशुल्क बताता है। स्थल और अतिरिक्त खर्च की पुष्टि करें।'],
    register: [registration, 'For hospital deaths the institution reports to the registrar. Ask for the reference.', 'अस्पताल में मृत्यु होने पर संस्थान पंजीयक को सूचना देता है। संदर्भ संख्या पूछें।'],
    home: [['Tamil Nadu • Documents (PDF)', tn + 'AboutUs/documents.pdf'], 'For a home death ask the registrar about signed Form 2 and Form 4A if a doctor attended during the last illness.', 'घर पर मृत्यु के लिए पंजीयक से हस्ताक्षरित फ़ॉर्म 2 और अंतिम बीमारी में डॉक्टर ने देखा हो तो फ़ॉर्म 4A के बारे में पूछें।'],
    certificate: [registration, 'Check the state certificate download service. For records before 2018 contact the local body.', 'राज्य की प्रमाणपत्र डाउनलोड सेवा देखें। 2018 से पहले के रिकॉर्ड के लिए स्थानीय निकाय से संपर्क करें।'],
  },
  ndmc: {
    help: [['NDMC • 1533', 'https://onlineservices.ndmc.gov.in/auth/contact/'], 'Call 1533 and ask for help reaching the right office or an accessible alternative.', '1533 पर सही कार्यालय या सुलभ विकल्प के लिए मदद माँगें।'],
    register: [council, 'Check with the Birth & Death Sub-Registrar at Palika Suvidha Kendra, Shaheed Bhagat Singh Place. Confirm the reporting form for your circumstances.', 'पालिका सुविधा केंद्र, शहीद भगत सिंह प्लेस के जन्म-मृत्यु उप-पंजीयक से अपनी स्थिति के अनुसार फ़ॉर्म पूछें।'],
    certificate: [council, 'Ask the registration office which counter handles the record and what proof to bring.', 'पंजीकरण कार्यालय से संबंधित काउंटर और ज़रूरी प्रमाण पूछें।'],
  },
};

export function validPlan(plan) {
  if (!plan || typeof plan !== 'object' || Object.keys(plan).sort().join() !== 'area,done,tasks') return false;
  const { area, tasks, done } = plan;
  const valid = list => Array.isArray(list) && list.length <= Object.keys(steps).length &&
    new Set(list).size === list.length && list.every(id => typeof id === 'string' && Object.hasOwn(steps, id));
  return typeof area === 'string' && Object.hasOwn(areas, area) && valid(tasks) && tasks.length > 0 &&
    valid(done) && done.every(id => tasks.includes(id));
}
