const kmc = 'https://www.kmcgov.in/KMCPortal/';
const gcc = 'https://chennaicorporation.gov.in/gcc/';
const task = (url, en, hi) => ({ url, text: [en, hi] });

export const cities = {
  chennai: {
    name: ['Chennai', 'चेन्नई'],
    support: task(gcc + 'complaints/', 'Greater Chennai Corporation • Call 1913 for complaints. Ask for accessible assistance.', 'चेन्नई नगर निगम • शिकायत के लिए 1913 पर कॉल करें। सुलभ सहायता माँगें।'),
    transport: task(gcc + 'department/health/', 'Ask the municipal health department who can help with transport. Confirm provider, documents and costs before agreeing.', 'नगर स्वास्थ्य विभाग से परिवहन सहायता के बारे में पूछें। पहले प्रदाता, दस्तावेज़ और शुल्क जाँचें।'),
    facility: task(gcc + 'department/health/', 'Ask the Corporation about a burial or cremation ground of your choice. Confirm access, availability and any extra charges.', 'नगर निगम से अपनी पसंद के दफ़न या दाह स्थल के बारे में पूछें। पहुँच, उपलब्धता और अतिरिक्त शुल्क जाँचें।'),
    registration: task('https://gccapp.chennaicorporation.gov.in/birth_death_tn/AboutUs/FAQ.pdf', 'Check with the registrar where the death occurred. For a hospital death, the medical officer or authorised person reports it. Ask for the reporting reference and confirm any remaining paperwork.', 'जहाँ मृत्यु हुई वहाँ के रजिस्ट्रार से पूछें। अस्पताल में मृत्यु की सूचना चिकित्सा अधिकारी या अधिकृत व्यक्ति देते हैं। संदर्भ संख्या और शेष कागज़ात पूछें।'),
  },
  kolkata: {
    name: ['Kolkata', 'कोलकाता'],
    support: task(kmc + 'jsp/ComplaintProcedure.jsp', 'Kolkata Municipal Corporation • Ask for help at a borough grievance counter. Keep the complaint number for follow-up.', 'कोलकाता नगर निगम • बोरो शिकायत काउंटर पर मदद माँगें। आगे की पूछताछ के लिए शिकायत संख्या रखें।'),
    transport: task(kmc + 'outside_jsp/AC_hearses_23_06_2018.jsp', 'KMC published a hearse notice in 2018. Current transport availability is unknown. Ask KMC about arrangements, access and cost.', 'नगर निगम ने 2018 में शव वाहन की सूचना दी थी। वर्तमान उपलब्धता अज्ञात है। व्यवस्था, पहुँच और खर्च पूछें।'),
    facility: task(kmc + 'jsp/KMCCrematorium.jsp', 'Use the KMC facility list to contact a burial or cremation ground of your choice. Check access, hours and paperwork.', 'नगर निगम की सूची से अपनी पसंद के दफ़न या दाह स्थल से संपर्क करें। पहुँच, समय और कागज़ात पूछें।'),
    registration: task(kmc + 'jsp/KMCDeath.jsp', 'Find the relevant KMC death registration centre. Ask which records apply before visiting.', 'नगर निगम का संबंधित मृत्यु पंजीकरण केंद्र खोजें। जाने से पहले आवश्यक कागज़ात पूछें।'),
    evidence: task(kmc + 'downloads/citizens_charter_health.pdf#page=5', 'For municipal grounds, the KMC health charter lists a certificate from a hospital, nursing home or registered medical practitioner. Confirm current requirements with the sub-registrar, especially for private grounds.', 'नगर निगम के स्थलों के लिए स्वास्थ्य चार्टर में अस्पताल, नर्सिंग होम या पंजीकृत चिकित्सक का प्रमाणपत्र सूचीबद्ध है। खासकर निजी स्थलों के लिए उप-पंजीयक से पुष्टि करें।'),
  },
};

const later = {
  insurance: task('https://www.licindia.in/web/guest/download-forms', 'LIC regular life policies only • The person entitled to claim can notify the servicing branch. Ask which claim form and supporting papers apply. For other insurers, check their own process.', 'केवल एलआईसी की नियमित जीवन पॉलिसी • दावे के हकदार व्यक्ति संबंधित शाखा को सूचित कर सकते हैं। फ़ॉर्म और कागज़ात पूछें। अन्य बीमाकर्ताओं से उनकी प्रक्रिया पूछें।'),
  pension: task('https://cpao.nic.in/Pensioner/ContactDetails-Banks.php', 'Central civil pension under CPAO only • Ask the pension-paying bank how to notify it and whether a death certificate or pension payment order is needed. Other schemes may differ.', 'केवल सीपीएओ के अंतर्गत केंद्रीय सिविल पेंशन • पेंशन देने वाले बैंक से सूचना की प्रक्रिया पूछें और जाँचें कि मृत्यु प्रमाणपत्र या पेंशन भुगतान आदेश चाहिए या नहीं। अन्य योजनाएँ अलग हो सकती हैं।'),
};

export const groups = [
  { title: ['Immediate arrangements', 'तत्काल व्यवस्था'], keys: ['transport', 'facility'] },
  { title: ['Registration • check promptly', 'पंजीकरण • जल्द जाँचें'], keys: ['registration'] },
  { title: ['Later notifications, if relevant', 'बाद की सूचनाएँ, यदि लागू हों'], keys: ['insurance', 'pension'] },
];

export function tasks(city) {
  return { ...cities[city], ...later };
}

export function validPlan(plan) {
  const keys = groups.flatMap(group => group.keys);
  const valid = list => Array.isArray(list) && list.length <= keys.length &&
    new Set(list).size === list.length && list.every(id => keys.includes(id));
  return plan && typeof plan.city === 'string' && Object.hasOwn(cities, plan.city) &&
    Object.keys(plan).length === 3 && valid(plan.selected) && plan.selected.length > 0 &&
    valid(plan.done) && plan.done.every(id => plan.selected.includes(id));
}
