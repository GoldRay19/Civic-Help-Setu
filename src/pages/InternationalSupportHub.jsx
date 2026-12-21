import { useMemo, useState } from 'react';
import './InternationalSupportHub.css';

const RESOURCE_LIBRARY = [
  { name: 'Ministry of External Affairs – Indian Missions Abroad', jurisdiction: 'India', url: 'https://www.mea.gov.in/indian-missions-abroad-new.htm', note: 'Find the relevant Indian embassy or consulate.' },
  { name: 'Ministry of External Affairs – Consular Services', jurisdiction: 'India', url: 'https://www.mea.gov.in/consular-services.htm', note: 'Indian consular information and assistance.' },
  { name: 'HCCH – Apostille Convention', jurisdiction: 'International', url: 'https://www.hcch.net/en/instruments/conventions/specialised-sections/apostille', note: 'Convention status and competent-authority information for apostilles.' },
  { name: 'HCCH – International Child Protection', jurisdiction: 'International', url: 'https://www.hcch.net/en/instruments/conventions', note: 'Official Hague Conference convention texts and status tables.' },
  { name: 'ILO – International Labour Standards', jurisdiction: 'International', url: 'https://www.ilo.org/international-labour-standards', note: 'International labour standards and country ratification information.' },
  { name: 'UN – Convention on the Rights of Persons with Disabilities', jurisdiction: 'International', url: 'https://www.un.org/development/desa/disabilities/convention-on-the-rights-of-persons-with-disabilities.html', note: 'Convention text and state-party information.' },
  { name: 'EU e-Justice Portal', jurisdiction: 'European Union', url: 'https://e-justice.europa.eu/', note: 'Official EU justice information and cross-border procedures.' },
  { name: 'USA.gov', jurisdiction: 'United States', url: 'https://www.usa.gov/', note: 'United States federal government information and services.' },
  { name: 'UK Government services and information', jurisdiction: 'United Kingdom', url: 'https://www.gov.uk/', note: 'Official UK government guidance and service portals.' },
  { name: 'OECD – Tax', jurisdiction: 'International', url: 'https://www.oecd.org/tax/', note: 'International tax information; confirm domestic rules with the relevant tax authority.' },
  { name: 'World Bank – Financial Consumer Protection', jurisdiction: 'International', url: 'https://www.worldbank.org/en/topic/financialinclusion', note: 'Background and policy resources; use the local financial regulator for complaints.' }
];

const TOPICS = [
  { id: 'utility-setup', issue: 4041, title: 'Overseas utility connection and disconnection', category: 'New arrival', summary: 'Plan electricity, water, gas and internet setup or closure, deposits and final bills.', tasks: ['Confirm which utility providers serve the address.', 'Check identity, occupancy and proof-of-address requirements.', 'Record meter readings and photograph the meter where permitted.', 'Compare deposits, connection fees and cancellation notice periods.', 'Save application references, contracts and final-bill receipts.'], resourceIds: ['uk', 'us', 'mea'], caution: 'Provider rules and tenancy obligations vary by location. Do not share account passwords or full payment details.' },
  { id: 'local-registration', issue: 4042, title: 'Foreign local registration and new-arrival formalities', category: 'New arrival', summary: 'Identify address registration, resident-card, tax-number and other post-arrival steps.', tasks: ['Confirm the rules for your immigration or residence status.', 'Find the official municipal or immigration registration portal.', 'Check the applicable deadline and appointment process.', 'Prepare passport, visa or residence evidence and proof of address as required.', 'Keep submission receipts and record renewal dates.'], resourceIds: ['mea', 'uk', 'eu', 'us'], caution: 'Do not assume another person’s deadline applies to your status. Confirm requirements with the competent authority.' },
  { id: 'driving-permit', issue: 4043, title: 'International driving permit and foreign driving rules', category: 'Travel', summary: 'Check licence recognition, permit needs, age limits, vehicle categories and insurance.', tasks: ['Identify the destination country and planned length of stay.', 'Check the destination authority’s rules for an Indian driving licence.', 'Confirm whether an International Driving Permit is required and who may issue it.', 'Check vehicle class, minimum age and translation requirements.', 'Confirm insurance cover, exclusions and local road rules before driving.'], resourceIds: ['mea', 'uk', 'eu', 'us'], caution: 'An International Driving Permit is not a standalone licence and does not guarantee permission to drive.' },
  { id: 'vehicle-accident', issue: 4044, title: 'Overseas vehicle accident evidence and insurance', category: 'Travel', summary: 'Prepare safety-first steps and an evidence record after a road accident abroad.', tasks: ['Move to a safe place if possible and contact local emergency services when needed.', 'Follow local police and reporting requirements.', 'Record the date, location, parties and vehicle details without obstructing responders.', 'Photograph damage and scene conditions only when safe and lawful.', 'Notify the insurer using its official claims channel and retain the claim reference.'], resourceIds: ['mea', 'uk', 'us'], caution: 'This planner is not emergency assistance or legal advice. In immediate danger, contact local emergency services first.' },
  { id: 'lost-property', issue: 4045, title: 'International lost property and stolen belongings', category: 'Travel', summary: 'Find airport, transit, hotel, police and consular reporting routes.', tasks: ['Identify the last known location and the responsible venue or operator.', 'Use the official lost-property portal or service desk.', 'If theft is suspected, check local police reporting procedures.', 'List item descriptions and proof of ownership without publishing sensitive identifiers.', 'Contact your bank, carrier or insurer through verified channels if cards or devices are missing.'], resourceIds: ['mea', 'uk', 'us'], caution: 'Do not post passport numbers, full card numbers, passwords or device recovery codes in the planner.' },
  { id: 'bank-account', issue: 4046, title: 'Foreign bank account opening and consumer protection', category: 'Finance', summary: 'Understand common account-opening documents and locate regulators and deposit-protection information.', tasks: ['Check whether your residence status permits the account type.', 'Ask the bank for its official document and fee schedule.', 'Compare account charges, minimum balances and transfer fees.', 'Find the country’s banking regulator and deposit-protection scheme.', 'Keep the application outcome and complaint reference securely.'], resourceIds: ['uk', 'us', 'eu', 'oecd'], caution: 'Never enter online-banking credentials, PINs, one-time passwords or full card details here.' },
  { id: 'remittance-complaint', issue: 4047, title: 'International money transfer complaint and tracking', category: 'Finance', summary: 'Organise evidence for delayed, failed or misdirected remittances and find escalation routes.', tasks: ['Collect the transfer receipt and provider reference number.', 'Record the transfer date, amount and currencies without exposing full account numbers.', 'Check the provider’s official tracing and complaint process.', 'Ask for a written status and expected response timeframe.', 'Escalate to the relevant financial regulator if the provider route is exhausted.'], resourceIds: ['uk', 'us', 'eu', 'oecd'], caution: 'Do not share full transaction credentials, passwords, OTPs or recipient banking details.' },
  { id: 'tax-registration', issue: 4048, title: 'Foreign tax identification and filing resources', category: 'Finance', summary: 'Find official tax registration, filing calendars and forms without calculating tax liability.', tasks: ['Identify the country and relevant tax year.', 'Check official tax-residence and registration guidance.', 'Find the tax authority’s official registration portal.', 'Record filing dates and extension rules from the authority.', 'Ask a qualified tax professional about cross-border or dual-country obligations.'], resourceIds: ['oecd', 'uk', 'us', 'mea'], caution: 'This guide does not determine tax residence, calculate tax or provide tax advice.' },
  { id: 'inheritance', issue: 4049, title: 'International inheritance and estate administration', category: 'Family and documents', summary: 'Locate probate, court, consular and legal-aid resources for cross-border estates.', tasks: ['List the countries where the person lived and where assets may be located.', 'Identify the relevant probate or succession authority in each jurisdiction.', 'Check whether a will, death certificate or certified translation is required.', 'Ask the authority about deadlines, representation and document authentication.', 'Seek independent legal advice before distributing or transferring estate assets.'], resourceIds: ['mea', 'eu', 'uk', 'us', 'hcch'], caution: 'Inheritance rules can conflict across jurisdictions. This checklist does not determine entitlement or probate outcomes.' },
  { id: 'certified-translation', issue: 4050, title: 'Cross-border translation and certified-copy planner', category: 'Family and documents', summary: 'Check when certified translations, notarisation, apostilles or consular legalisation may be needed.', tasks: ['Ask the receiving authority which language and translator credentials it accepts.', 'Confirm whether an original, certified copy or notarised copy is required.', 'Check whether an apostille or consular legalisation applies between the countries.', 'Verify the competent authority and document format before paying a provider.', 'Keep scans and receipts while protecting the original documents.'], resourceIds: ['hcch', 'mea', 'eu', 'uk'], caution: 'An apostille does not certify the truth of a document’s contents or guarantee acceptance by every recipient.' },
  { id: 'adoption', issue: 4051, title: 'International adoption and child safeguarding', category: 'Family and documents', summary: 'Find competent authorities and safeguards for inter-country adoption; no private matching.', tasks: ['Contact the competent central authority before taking any action.', 'Check whether the countries are parties to the relevant Hague adoption framework.', 'Use only officially authorised channels and accredited bodies where required.', 'Ask for written guidance on eligibility, child safeguards and process stages.', 'Report pressure for private payment or informal placement to the competent authority.'], resourceIds: ['hcch', 'mea'], caution: 'This resource does not arrange adoption or facilitate private placements. Never transfer money to an unverified intermediary.' },
  { id: 'assisted-reproduction', issue: 4052, title: 'Foreign surrogacy and assisted reproduction legal boundaries', category: 'Family and documents', summary: 'Locate official Indian and destination-country rules and professional-advice routes.', tasks: ['Identify the destination country and the relevant Indian legal context.', 'Read current official legislation and regulator guidance in both jurisdictions.', 'Check parentage, citizenship, immigration and birth-registration implications.', 'Obtain independent advice from qualified professionals in each relevant jurisdiction.', 'Do not sign or pay under pressure before legal and safeguarding checks are complete.'], resourceIds: ['mea', 'uk', 'eu'], caution: 'Laws change and may prohibit or restrict arrangements. This guide is informational, not legal or medical advice.' },
  { id: 'child-travel-consent', issue: 4053, title: 'Child travel consent and guardianship documents', category: 'Family and documents', summary: 'Check border, airline and guardian-document requirements for children travelling internationally.', tasks: ['Confirm the child’s route, nationality and travel companions.', 'Check official border and airline rules for one-parent or unaccompanied travel.', 'Ask whether a consent letter, custody order or guardianship document is required.', 'Confirm translation, notarisation or apostille requirements with the receiving authority.', 'Carry emergency contact and relevant court documents securely.'], resourceIds: ['mea', 'hcch', 'uk', 'us'], caution: 'Requirements differ by route, airline and custody circumstances. Confirm directly with each relevant authority.' },
  { id: 'school-transfer', issue: 4054, title: 'Overseas school admission and education records transfer', category: 'Education', summary: 'Prepare school records, transcripts, language assessments and admission enquiries.', tasks: ['Identify the local education authority and school admission calendar.', 'Request transcripts, attendance and grade-level records from the current school.', 'Ask the receiving school which translations or certified copies it accepts.', 'Check whether language or placement assessments are required.', 'Keep copies of applications and written admission decisions.'], resourceIds: ['uk', 'us', 'eu', 'mea'], caution: 'Admission, grade placement and equivalency decisions are made by the relevant school or education authority.' },
  { id: 'special-education', issue: 4055, title: 'Special education and disability accommodation rights', category: 'Education', summary: 'Find education and disability authorities and prepare accommodation enquiries.', tasks: ['Identify the receiving school and the public education or disability authority.', 'Ask for the institution’s accessible admissions and accommodation process.', 'Prepare relevant education records and functional-support information you choose to share.', 'Request communication in an accessible format and keep written responses.', 'Find the official complaint or appeal route if an accommodation request is refused.'], resourceIds: ['uncrpd', 'uk', 'us', 'eu'], caution: 'Do not upload medical records here. Share sensitive information only with an authorised provider when necessary.' },
  { id: 'workplace-discrimination', issue: 4056, title: 'Foreign workplace harassment and discrimination reporting', category: 'Work and rights', summary: 'Find labour inspectorates, equality bodies, legal aid and safe evidence-preservation guidance.', tasks: ['If there is immediate danger, move to safety and contact local emergency support.', 'Record incidents factually with dates and relevant work context.', 'Preserve messages and documents lawfully without accessing another person’s account.', 'Check internal reporting options and independent labour or equality bodies.', 'Ask a qualified adviser about deadlines, confidentiality and retaliation protections.'], resourceIds: ['ilo', 'uncrpd', 'uk', 'us', 'eu'], caution: 'Do not confront a person if it could increase risk. Whistleblowing and complaint protections vary by jurisdiction.' },
  { id: 'workplace-injury', issue: 4057, title: 'International workplace injury and compensation preparation', category: 'Work and rights', summary: 'Document workplace injuries and locate occupational safety and compensation channels.', tasks: ['Seek medical or emergency assistance when needed.', 'Follow workplace incident-reporting and local occupational-safety requirements.', 'Keep copies of incident reports and relevant medical or expense records securely.', 'Identify the workers’ compensation or insurance administrator.', 'Check claim deadlines and appeal routes with the official authority or qualified adviser.'], resourceIds: ['ilo', 'uk', 'us', 'eu', 'mea'], caution: 'This planner does not assess medical fitness, liability or compensation eligibility.' },
  { id: 'whistleblower', issue: 4058, title: 'Overseas whistleblower and public-interest disclosure support', category: 'Work and rights', summary: 'Find official regulators, ombuds offices and recognised reporting channels.', tasks: ['Identify the subject matter and the regulator with legal responsibility.', 'Review the regulator’s secure reporting and confidentiality instructions.', 'Check whether anonymous reports are accepted and any limits to confidentiality.', 'Preserve relevant material lawfully and avoid taking restricted information.', 'Consider independent legal advice before disclosure, especially where retaliation is possible.'], resourceIds: ['ilo', 'uk', 'us', 'eu'], caution: 'Do not submit confidential or identifying evidence through this planner. It is not a secure whistleblowing channel.' },
  { id: 'data-privacy', issue: 4059, title: 'International data privacy and personal-data rights', category: 'Digital rights', summary: 'Locate privacy regulators and prepare access, correction or deletion requests.', tasks: ['Identify the organisation and the country or region governing the service.', 'Find the organisation’s official privacy contact and regulator.', 'Choose the right request: access, correction, deletion or another applicable right.', 'Keep a copy of the request and the organisation’s response deadline.', 'Escalate to the regulator if the response is late or inadequate.'], resourceIds: ['eu', 'uk', 'us', 'mea'], caution: 'Do not enter passwords, identity numbers or the personal data you want to access or delete.' },
  { id: 'platform-appeal', issue: 4060, title: 'Foreign online platform suspension and appeal', category: 'Digital rights', summary: 'Prepare platform appeals, payment evidence and relevant complaint routes.', tasks: ['Read the platform’s official suspension notice and appeal instructions.', 'Record the account status, notice date and appeal deadline.', 'Collect relevant policy notices and payment statements with sensitive fields redacted.', 'Submit an appeal through the verified platform channel and save its reference.', 'Check the relevant consumer, data or digital regulator if an external route applies.'], resourceIds: ['eu', 'uk', 'us'], caution: 'Never share login credentials, recovery codes or one-time passwords with an appeal helper.' },
  { id: 'digital-accessibility', issue: 4061, title: 'Digital accessibility complaints and standards', category: 'Digital rights', summary: 'Find official disability-rights channels for inaccessible websites, apps and public services.', tasks: ['Describe the inaccessible task and the assistive technology involved.', 'Record the page, service and date without including private account information.', 'Check the provider’s accessibility contact and complaint process.', 'Identify the public-sector accessibility or equality regulator where applicable.', 'Request an accessible response format and retain the complaint reference.'], resourceIds: ['uncrpd', 'eu', 'uk', 'us'], caution: 'Standards and complaint jurisdiction differ between public and private services and between countries.' },
  { id: 'public-records', issue: 4062, title: 'Foreign public records and freedom of information requests', category: 'Public records', summary: 'Find request portals, eligibility rules, fees, timelines and appeal information.', tasks: ['Identify the public body that holds the requested record.', 'Check whether non-residents may request the record and what exemptions apply.', 'Use the official request portal or prescribed form.', 'Record fees, response periods and the reference number.', 'Review the authority’s internal review and independent appeal process.'], resourceIds: ['uk', 'us', 'eu'], caution: 'Access rights and response timelines vary. This guide does not guarantee disclosure of a record.' },
  { id: 'court-participation', issue: 4063, title: 'International court documents and hearing participation', category: 'Legal support', summary: 'Find court portals, interpreter services, legal aid and deadline-awareness resources.', tasks: ['Identify the court, case type and official case portal.', 'Confirm filing and service instructions directly with the court.', 'Ask the court about interpreter, accessibility and remote-hearing arrangements.', 'Record all hearing and filing dates from official notices.', 'Seek qualified legal advice about representation and procedural consequences.'], resourceIds: ['eu', 'uk', 'us', 'mea'], caution: 'Court deadlines can have serious consequences. This planner is not a substitute for legal advice or court instructions.' },
  { id: 'legal-aid', issue: 4064, title: 'Foreign legal aid and community advice centre locator', category: 'Legal support', summary: 'Locate government-funded legal aid, public advice centres and recognised community support.', tasks: ['Select the destination country and broad legal issue.', 'Find the official legal-aid eligibility and application page.', 'Check whether advice is free, means-tested or limited to certain case types.', 'Verify the organisation’s recognition, contact details and language support.', 'Prepare a short issue summary and questions for the first appointment.'], resourceIds: ['mea', 'eu', 'uk', 'us'], caution: 'A directory link is not an endorsement. Confirm fees, eligibility and credentials directly with the provider.' },
  { id: 'academic-records', issue: 4065, title: 'Missing academic records and transcript recovery', category: 'Education', summary: 'Recover foreign school or university records when an institution closes, merges or cannot be reached.', tasks: ['Identify the institution’s successor, archive or records custodian.', 'Contact the education ministry, accreditation body or university regulator.', 'Ask about official transcript verification and replacement procedures.', 'Prepare enrolment dates, programme details and non-sensitive proof of attendance.', 'Keep all correspondence and ask the receiving institution what alternatives it accepts.'], resourceIds: ['uk', 'us', 'eu', 'mea'], caution: 'Only the issuing institution, recognised custodian or competent authority can confirm an official record.' }
];

const RESOURCE_BY_ID = {
  mea: RESOURCE_LIBRARY[0], hcch: RESOURCE_LIBRARY[2], ilo: RESOURCE_LIBRARY[4],
  uncrpd: RESOURCE_LIBRARY[5], eu: RESOURCE_LIBRARY[6], us: RESOURCE_LIBRARY[7],
  uk: RESOURCE_LIBRARY[8], oecd: RESOURCE_LIBRARY[9]
};

const CATEGORIES = ['All topics', ...new Set(TOPICS.map((topic) => topic.category))];

export default function InternationalSupportHub() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All topics');
  const [destination, setDestination] = useState('');
  const [selectedId, setSelectedId] = useState(TOPICS[0].id);
  const [completed, setCompleted] = useState({});
  const [notes, setNotes] = useState('');

  const filteredTopics = useMemo(() => TOPICS.filter((topic) => {
    const matchesCategory = category === 'All topics' || topic.category === category;
    const text = `${topic.title} ${topic.summary} ${topic.category}`.toLowerCase();
    return matchesCategory && text.includes(query.trim().toLowerCase());
  }), [category, query]);

  const selected = TOPICS.find((topic) => topic.id === selectedId) || TOPICS[0];
  const selectedTasks = selected.tasks || [];
  const checked = completed[selected.id] || [];
  const progress = selectedTasks.length ? Math.round((checked.length / selectedTasks.length) * 100) : 0;
  const resources = selected.resourceIds.map((id) => RESOURCE_BY_ID[id]).filter(Boolean);

  const toggleTask = (task) => {
    setCompleted((current) => {
      const existing = current[selected.id] || [];
      const next = existing.includes(task) ? existing.filter((item) => item !== task) : [...existing, task];
      return { ...current, [selected.id]: next };
    });
  };

  const selectTopic = (id) => {
    setSelectedId(id);
    setNotes('');
  };

  return (
    <main className="ish-page">
      <header className="ish-hero">
        <div className="ish-eyebrow">CIVIC HELP SETU · INTERNATIONAL SUPPORT</div>
        <h1>International support navigator</h1>
        <p>Find official starting points and prepare the next steps for common cross-border situations. Choose a topic to open its guided checklist.</p>
        <div className="ish-hero-meta"><span>25 guided journeys</span><span>Mobile-friendly</span><span>No account details required</span></div>
      </header>

      <section className="ish-search-panel" aria-label="Find a support journey">
        <label htmlFor="ish-search">Search journeys</label>
        <input id="ish-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try: transcript, legal aid, bank, child travel…" />
        <label htmlFor="ish-category">Filter by service</label>
        <select id="ish-category" value={category} onChange={(event) => setCategory(event.target.value)}>
          {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <label htmlFor="ish-destination">Destination country or region (optional)</label>
        <input id="ish-destination" value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="Enter a country or region to guide your own research" />
        <p className="ish-hint">The destination field helps you organise your research; it does not automatically verify country-specific rules.</p>
      </section>

      <div className="ish-layout">
        <aside className="ish-topic-list" aria-label="Available support journeys">
          <div className="ish-list-heading"><h2>Journeys</h2><span>{filteredTopics.length} found</span></div>
          {filteredTopics.length === 0 ? <p className="ish-empty">No journeys match. Try another search or service filter.</p> : filteredTopics.map((topic) => (
            <button type="button" key={topic.id} className={topic.id === selected.id ? 'ish-topic-button is-selected' : 'ish-topic-button'} onClick={() => selectTopic(topic.id)} aria-pressed={topic.id === selected.id}>
              <span className="ish-topic-category">{topic.category} · #{topic.issue}</span>
              <strong>{topic.title}</strong>
              <span className="ish-topic-summary">{topic.summary}</span>
            </button>
          ))}
        </aside>

        <section className="ish-workspace" aria-live="polite">
          <div className="ish-workspace-top">
            <div><span className="ish-topic-category">ISSUE #{selected.issue} · {selected.category}</span><h2>{selected.title}</h2><p>{selected.summary}</p></div>
            <div className="ish-progress" aria-label={`${progress}% checklist complete`}><strong>{progress}%</strong><span>prepared</span></div>
          </div>

          <label className="ish-destination-label" htmlFor="ish-active-destination">Destination being researched</label>
          <input id="ish-active-destination" value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="Country or region" />

          <div className="ish-checklist-heading"><h3>Preparation checklist</h3><span>{checked.length} of {selectedTasks.length} completed</span></div>
          <div className="ish-progress-track"><span style={{ width: `${progress}%` }} /></div>
          <ul className="ish-checklist">
            {selectedTasks.map((task) => <li key={task}><label><input type="checkbox" checked={checked.includes(task)} onChange={() => toggleTask(task)} /><span>{task}</span></label></li>)}
          </ul>

          <div className="ish-source-section">
            <div className="ish-checklist-heading"><h3>Official starting points</h3><span>Confirm destination applicability</span></div>
            <p className="ish-source-warning">These are general official or intergovernmental entry points, not a verified list of the competent authority for your destination. Check the relevant country, agency and current procedure before acting.</p>
            <div className="ish-resource-list">
              {resources.map((resource) => <a key={resource.url} href={resource.url} target="_blank" rel="noopener noreferrer"><strong>{resource.name}</strong><span>{resource.jurisdiction} · {resource.note}</span></a>)}
            </div>
            <p className="ish-verification">Source verification: destination-specific applicability has not yet been verified. Check the source’s current page and record the date of your own verification before relying on it.</p>
          </div>

          <div className="ish-notes-section">
            <label htmlFor="ish-notes">Private preparation notes (this session only)</label>
            <textarea id="ish-notes" rows="4" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Write non-sensitive questions or next steps. Do not enter identity numbers, passwords, account details or medical records." />
            <p>Notes and checklist progress remain in this browser session and are not submitted to a server.</p>
          </div>

          <div className="ish-caution"><strong>Important boundary</strong><p>{selected.caution}</p><p>This navigator provides general information only. It does not determine eligibility, guarantee approval, provide legal or tax advice, or replace instructions from an official authority. For urgent danger, contact local emergency services.</p></div>
        </section>
      </div>
    </main>
  );
}
