import { ExternalLink } from 'lucide-react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { national, other, review, services } from './guide.js';

export function Citation({ source, area = 'India', today, children }) {
  const status = review(source, today);
  const checked = status === 'Checked';
  const link = checked || status === 'Review due' || status === 'Outdated';
  return (
    <div className="osc-citation">
      {checked && children}
      {!checked && <p className="osc-warning">{status} source for {area}. Confirm current details with the department before relying on this route.</p>}
      {link && <>
        <a href={safeHttpUrl(source.url)} rel="noreferrer" target="_blank">
          {source.title} <ExternalLink size={14} aria-hidden="true" />
          <span className="osc-url">{source.url}</span>
        </a>
        <small>{source.authority} · {area} · Last verified {source.verified}</small>
      </>}
    </div>
  );
}

function LocalContacts({ state, district, today }) {
  return (
    <>
      <h3>Who to contact</h3>
      {district ? (
        <Citation source={district.source} area={district.name + ', ' + state.state} today={today}>
          <p>{district.guidance}</p>
        </Citation>
      ) : (
        <p className="osc-warning">No district listing selected. Use the centre finder below to confirm the right office before sharing details or travelling.</p>
      )}
      {state && (
        <Citation source={state.source} area={state.state} today={today}>
          <p>{state.guidance}</p>
          {state.state === 'West Bengal' && <p>If you want police support, West Bengal Police lists the <a href="tel:1091">women’s helpline 1091</a>.</p>}
        </Citation>
      )}
      <Citation source={national.helpline} today={today}>
        {state?.state === 'West Bengal'
          ? <p>The ministry lists West Bengal as an exception to Women Helpline 181 coverage.</p>
          : <p>You or someone you trust can ask <a href="tel:181">Women Helpline 181</a> for a centre referral.
            {!state && ' The ministry excludes West Bengal from this service.'}</p>}
      </Citation>
      <Citation source={national.finder} today={today}>
        <p>On Mission Shakti, choose “Find Nearest Institute” and then “One Stop Center”. Confirm the contact and available services directly.</p>
      </Citation>
    </>
  );
}

function FollowUp({ reference, today }) {
  if (reference === 'grievance') return (
    <Citation source={national.status} today={today}>
      <p>Use your registration number only on the official CPGRAMS status page. It tracks a public grievance. For a centre referral, contact the centre separately.</p>
    </Citation>
  );
  return (
    <ol>
      <li>Contact the centre or the office that made the referral through its published channel.</li>
      <li>{reference === 'centre'
        ? 'Keep the reference private. Ask how the office verifies a reference before giving it to a confirmed worker.'
        : 'Ask how to follow up without a reference. An approximate date and the type of service may help the office locate the request.'}</li>
      <li>Ask whether the referral was received, who is handling it and what happens next. Agree on a safe time and method for any reply.</li>
    </ol>
  );
}

export default function ReferralSteps({ choices, directory, today, headingRef }) {
  const state = directory.find(row => row.state === choices.state);
  const district = state?.districts.find(row => row.name === choices.district);
  const service = services.find(item => item.id === choices.service);
  const location = choices.state === other ? 'India' : [choices.district, choices.state].filter(Boolean).join(', ');
  return (
    <section className="osc-results" aria-labelledby="osc-result">
      <h2 id="osc-result" tabIndex={-1} ref={headingRef}>Your next steps</h2>
      <p className="osc-context">{location} · {service.label}</p>
      <p>{service.ask}</p>
      {choices.goal === 'start' && <>
        <p>Ask a centre directly or ask a trusted person to help you make contact. Before giving details, ask what information is needed, who can see it and whether you can speak privately.</p>
        <Citation source={national.appointment} today={today}>
          <p>For an optional appointment, the government form asks for your name, mobile number, address, language, concern and contact preferences. Use it only if it is safe for you.</p>
        </Citation>
      </>}
      {choices.goal === 'follow' && <FollowUp reference={choices.reference} today={today} />}
      {choices.goal === 'gap' && <>
        <ol>
          <li>Ask the centre administrator for another provider, an accessible alternative or a time to check back.</li>
          <li>If the centre cannot help, ask the district welfare office or state department to review the service gap and identify another contact.</li>
          <li>If safe, keep a private note of the service requested, the date and any reply.</li>
        </ol>
        <Citation source={national.grievance} today={today}>
          <p>For a non-urgent public service complaint, check whether CPGRAMS covers the department. Submissions may be shared with officials and trigger messages. Describe only the service gap. Keep personal stories and case documents out.</p>
        </Citation>
      </>}
      <h3>What to have ready</h3>
      <p>Ask the receiving office which documents, if any, it needs for this service. If safe, keep an existing appointment slip or referral note nearby. Do not delay urgent help to collect paperwork.</p>
      <LocalContacts state={state} district={district} today={today} />
    </section>
  );
}
