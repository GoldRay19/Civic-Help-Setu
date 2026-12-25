export const services = {
  ration: {
    name: ['Public food distribution', 'सार्वजनिक राशन वितरण'],
    offices: [['Food supply office', 'Fair price shop'], ['खाद्य आपूर्ति कार्यालय', 'उचित मूल्य दुकान']],
    rule: ['ONORC supports use of an existing ration card for eligible NFSA foodgrain entitlements. Ask about authentication and any separate state benefits.',
      'ONORC में पात्र NFSA राशन के लिए मौजूदा कार्ड का उपयोग संभव है। प्रमाणीकरण और अलग राज्य लाभों की पुष्टि करें।'],
    effective: '2022-06-21', basis: ['Nationwide rollout reported', 'देशव्यापी क्रियान्वयन की घोषणा'],
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1835960&lang=2&reg=48',
    issuer: 'Ministry of Consumer Affairs, Food & Public Distribution',
    evidence: ['Ask whether the existing card record covers this member.', 'पूछें कि इस सदस्य का नाम मौजूदा राशन रिकॉर्ड में है या नहीं।'],
  },
  school: {
    name: ['Elementary education', 'प्रारंभिक शिक्षा'],
    offices: [['Previous school', 'Receiving school'], ['पुराना विद्यालय', 'नया विद्यालय']],
    rule: ['RTE section 5 provides a transfer route for children moving to complete elementary education, subject to school exclusions in section 2(n)(iii)–(iv). For covered transfers, delay producing a transfer certificate cannot justify delaying or denying admission.',
      'आरटीई धारा 5 के तहत प्रारंभिक शिक्षा पूरी करने के लिए स्थानांतरण का मार्ग है। धारा 2(n)(iii)–(iv) के विद्यालय अपवाद हैं। लागू मामलों में स्थानांतरण प्रमाणपत्र मिलने में देरी के कारण प्रवेश टाला या रोका नहीं जा सकता।'],
    effective: '2010-04-01', basis: ['Act in force', 'अधिनियम लागू'],
    url: 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_9_9_00006_200935_1517807327595&filename=a2009-35.pdf&type=actfile#page=5',
    issuer: 'India Code · RTE Act §5',
    evidence: ['Ask the previous school for the transfer certificate and check school coverage.', 'पुराने विद्यालय से स्थानांतरण प्रमाणपत्र माँगें और नियम की प्रयोज्यता जाँचें।'],
  },
};

// Append a dated entry with the previous citation and reason when correcting a source.
export const audit = [
  { id: 'ration', version: 1, reviewed: '2026-12-24',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1835960&lang=2&reg=48',
    change: ['Initial national guidance', 'प्रथम राष्ट्रीय मार्गदर्शन'] },
  { id: 'school', version: 1, reviewed: '2026-12-24',
    url: 'https://upload.indiacode.nic.in/showfile?actid=AC_CEN_9_9_00006_200935_1517807327595&filename=a2009-35.pdf&type=actfile#page=5',
    change: ['Initial national guidance', 'प्रथम राष्ट्रीय मार्गदर्शन'] },
];

export const stages = [
  ['Application pending', 'आवेदन लंबित'], ['Office contacted', 'कार्यालय से संपर्क'],
  ['Handoff requested', 'हस्तांतरण का अनुरोध'], ['Acknowledgement received', 'पावती मिली'],
  ['Conflicting instructions', 'विरोधी निर्देश'], ['Official clarification received', 'आधिकारिक स्पष्टीकरण मिला'],
];

export function needsReview(events) {
  const pending = events.slice(events.map(row => row.stage).lastIndexOf(5) + 1);
  const instructions = pending.map(row => row.instruction).filter(Boolean);
  return pending.some(row => row.stage === 4) || new Set(instructions).size > 1;
}

export function record(events, date, stage, side, suffix, today, instruction = '') {
  if (!['', 'new', 'reuse'].includes(instruction)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0,10) !== date || !Number.isInteger(stage) ||
      !stages[stage] || ![0,1].includes(side) || !/^[a-zA-Z0-9]{0,4}$/.test(suffix)) return null;
  const row = { date, stage, side, suffix, instruction };
  if (events.some(item => item.date === date && item.stage === stage && item.side === side && item.suffix === suffix && item.instruction === instruction)) return null;
  return [...events, row].sort((a,b) => a.date.localeCompare(b.date));
}
