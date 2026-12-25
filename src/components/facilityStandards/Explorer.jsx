import { useState } from 'react';
import StandardPageHeader from '../common/StandardPageHeader';
import { cities, needsReview } from './records';
import './styles.css';

const fields = {
  listing: ['Location', 'स्थान'],
  fee: ['Published base fees', 'प्रकाशित मूल शुल्क'],
  booking: ['Booking rules', 'बुकिंग नियम'],
  accessibility: ['Step-free access and toilets', 'सीढ़ी रहित पहुँच और शौचालय'],
  operator: ['Site operator', 'स्थल संचालक'],
  enquiry: ['Site enquiry', 'स्थल संपर्क'],
  contact: ['Grievances', 'शिकायत'],
};

function Correction({ site, city, lang }) {
  const [topic, setTopic] = useState('listing');
  const [status, setStatus] = useState('');
  const messages = {
    sending: ['Sending…', 'भेज रहे हैं…'],
    sent: ['Queued for review. Listing unchanged.', 'समीक्षा के लिए भेजा गया। सूची अपरिवर्तित है।'],
    failed: ['Receipt unconfirmed. Check connection and retry.', 'प्राप्ति की पुष्टि नहीं हुई। कनेक्शन जाँचकर फिर प्रयास करें।'],
  };
  async function send() {
    setStatus('sending');
    try {
      const source = site[topic] || city[topic] || site.listing;
      const response = await fetch('/api/crematorium-corrections', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        body: JSON.stringify({
          facilityId: site.id, facilityName: site.name, contributorRole: 'citizen',
          proposedChange: 'Please verify ' + fields[topic][0] + ' for this facility.',
          officialSourceUrl: source.url,
        }),
      });
      const body = await response.json();
      setStatus(response.status === 201 && body.ok && body.submissionId ? 'sent' : 'failed');
    } catch {
      setStatus('failed');
    }
  }
  return <div>
    <label>{site.name}
      <select disabled={status === 'sending'} value={topic} onChange={e => {
        setTopic(e.target.value);
        setStatus('');
      }}>
        {Object.entries(fields).map(([key, label]) => <option key={key} value={key}>{label[lang]}</option>)}
      </select>
    </label>
    <button className="btn btn-secondary" disabled={['sending', 'sent'].includes(status)} onClick={send}>
      {lang ? 'सुधार जाँच का अनुरोध' : 'Request correction review'}
    </button>
    <p role="status">{messages[status]?.[lang]}</p>
  </div>;
}

export default function Explorer() {
  const [key, setKey] = useState('kolkata');
  const [lang, setLang] = useState(0);
  const city = cities[key];
  const t = (en, hi) => lang ? hi : en;
  function renderField(record) {
    if (!record) return t('Unknown • confirm locally', 'अज्ञात • स्थानीय पुष्टि करें');
    return <>
      {needsReview(record) && <strong>{t('Recheck before relying on this. ', 'पहले पुनः जाँचें। ')}</strong>}
      {record.text[lang]}
      <small><a href={record.url} rel="noreferrer">
        {record.origin === 'authority' ? t('Municipal source', 'नगर निगम स्रोत') : t('Facility report', 'स्थल की रिपोर्ट')}
      </a> · {t('Checked', 'जाँच')} {record.checked}</small>
    </>;
  }
  return <section className="standards" lang={t('en', 'hi')}>
    <StandardPageHeader title={t('Cremation and burial services', 'दाह और दफ़न सेवाएँ')}
      subtitle={t('Compare selected public listings. Confirm availability and charges directly before travelling. No bookings or payments here.',
        'चयनित सार्वजनिक सूची देखें। जाने से पहले उपलब्धता और शुल्क की पुष्टि करें। यहाँ बुकिंग या भुगतान नहीं होता।')} />
    <button className="btn btn-secondary" onClick={() => setLang(1 - lang)} lang={t('hi', 'en')}>{t('हिन्दी', 'English')}</button>
    <label>{t('Municipality', 'नगर निगम')}
      <select value={key} onChange={e => setKey(e.target.value)}>
        {Object.entries(cities).map(([id, c]) => <option key={id} value={id}>{c.name[lang]}</option>)}
      </select>
    </label>
    <p role="status">{city.authority} · {city.sites.length} {t('listings. Scroll sideways to compare.', 'स्थल। तुलना के लिए बाएँ या दाएँ स्क्रॉल करें।')}</p>
    <div className="comparison" role="region" aria-label={city.name[lang]} tabIndex={0}>
      <table>
        <caption>{t('Municipal listings and charges', 'नगर निगम सूची और शुल्क')} · {city.name[lang]}</caption>
        <thead><tr><th scope="col">{t('Service detail', 'सेवा विवरण')}</th>
          {city.sites.map(site => <th scope="col" key={site.id}>{site.name}</th>)}
        </tr></thead>
        <tbody>{Object.entries(fields).map(([field, label]) => <tr key={field}>
          <th scope="row">{label[lang]}</th>
          {city.sites.map(site => <td key={site.id}>{renderField(site[field] || city[field])}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    <details>
      <summary>{t('Report outdated information', 'पुरानी जानकारी की सूचना दें')}</summary>
      <p>{t('Only the public listing, selected topic and source go to a temporary public review queue. No family details are needed.',
        'अस्थायी सार्वजनिक समीक्षा सूची में केवल स्थल, विषय और स्रोत भेजे जाते हैं। परिवार का विवरण आवश्यक नहीं है।')}</p>
      {city.sites.map(site => <Correction key={site.id} site={site} city={city} lang={lang} />)}
    </details>
    <details>
      <summary>{t('Update history', 'बदलाव का इतिहास')}</summary>
      <p>2026-12-24 · {t('First municipal listings and fee references for Kolkata and Chennai. No facility reports verified yet.',
        'कोलकाता और चेन्नई की पहली नगर सूची और शुल्क संदर्भ। अभी कोई स्थल रिपोर्ट सत्यापित नहीं है।')}</p>
    </details>
    <aside><a href={city.environment} rel="noreferrer">{t('Environmental information • State Pollution Control Board', 'पर्यावरण जानकारी • राज्य प्रदूषण नियंत्रण बोर्ड')}</a>
      <p>{t('Ask the board for site-specific records. These service listings do not establish environmental compliance.',
        'स्थल के अभिलेख बोर्ड से माँगें। ये सेवा सूचियाँ पर्यावरण अनुपालन का प्रमाण नहीं हैं।')}</p>
    </aside>
  </section>;
}
