export const TREE_NOTICE_STORAGE_KEY = 'civic-help-setu.tree-felling-notices.v1';
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const SAFE_ATTACHMENT_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

export const TREE_RULES_CHECKED_AT = '2026-12-28';

export const TREE_STATES_AND_UTS = Object.freeze([
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
  'Ladakh', 'Lakshadweep', 'Puducherry',
]);

export const TREE_JURISDICTION_PROFILES = Object.freeze([
  {
    state: 'Delhi',
    status: 'source-backed',
    statute: 'Delhi Preservation of Trees Act, 1994 and Delhi Preservation of Trees Rules, 1996',
    authority: 'Tree Officer appointed under the Delhi Act; current Appellate Authority is appointed by Delhi Government notification.',
    permissionRoute: 'Apply through the Delhi Forest Department / e-Forest tree-felling permission route. The 2025 SOP describes document scrutiny, local-body comments for larger proposals, inspection and a speaking order. The 2026 Forest Department advisory should also be checked for current pruning / felling instructions.',
    objectionRoute: 'Under the 2025 SOP, where a proposal involves 50 or more trees, the local body is asked to submit comments / objections within two weeks. This is a local-body consultation step, not a universal public objection period for every individual tree. A citizen may send a factual representation to the Tree Officer using the official contact / grievance route; confirm whether the notice itself invites public comments.',
    appealRoute: 'Section 14 provides an appeal within 30 days against specified Tree Officer orders / directions. File with the Appellate Authority currently appointed by Delhi Government; verify the latest notification and filing address before relying on an older notification.',
    evidenceRoute: 'Keep the public notice / application reference, public location, tree species / count / girth if published, site plan, photographs and the official order. Do not publish a private home address or personal details.',
    caution: 'The Delhi SOP states that the deemed-permission provision in Section 9(4) is not to be relied on while the Supreme Court stay applies. Do not assume permission because a response is delayed.',
    sources: [
      { title: 'Delhi Forest Department', url: 'https://forest.delhi.gov.in/' },
      { title: 'Delhi e-Forest portal', url: 'https://eforest.delhi.gov.in/' },
    ],
    sourceCheckedAt: TREE_RULES_CHECKED_AT,
  },
  {
    state: 'Maharashtra',
    status: 'source-backed',
    statute: 'Maharashtra (Urban Areas) Protection and Preservation of Trees Act, 1975',
    authority: 'Tree Officer and Tree Authority for the relevant urban local authority; for limited cases / tree counts the Act assigns specified functions to the Municipal Commissioner / Chief Officer / CEO.',
    permissionRoute: 'Apply to the Tree Officer with the prescribed tree details and site plan. Section 8 requires public notice in a local newspaper and notice affixed on the tree; objections / suggestions must be invited for at least seven days. The Tree Officer conducts inspection / inquiry and decides under the statutory process.',
    objectionRoute: 'Submit a written, factual objection / suggestion within the period stated in the published notice; the Act provides a minimum seven-day objection / suggestion period after public notice. Keep the notice copy and acknowledgement.',
    appealRoute: 'Section 14 provides an appeal to the Tree Authority within 15 days from communication / receipt of the Tree Officer order. The Act specifies an appeal fee and a decision period; confirm the current prescribed fee and filing procedure with the local Tree Authority before filing.',
    evidenceRoute: 'Keep the notice, tree description, site plan, public photographs, objection acknowledgement and Tree Officer order. Do not enter private resident names or exact home addresses in public submissions.',
    caution: 'This Act is an urban-area statute. Confirm that the relevant area and local authority are covered and check amendments / current rules. Heritage-tree provisions and compensatory-plantation conditions may add requirements.',
    sources: [
      { title: 'Maharashtra Law and Judiciary Department', url: 'https://lj.maharashtra.gov.in/' },
      { title: 'Maharashtra Forest Department', url: 'https://mahaforest.gov.in/' },
    ],
    sourceCheckedAt: TREE_RULES_CHECKED_AT,
  },
  {
    state: 'Karnataka',
    status: 'source-backed',
    statute: 'Karnataka Preservation of Trees Act, 1976, as amended',
    authority: 'Tree Officer and Tree Authority under the Act. The Act’s provisions commence on appointed days notified for different areas; verify the notification applicable to the specific local authority.',
    permissionRoute: 'Apply in writing to the Tree Officer with the prescribed site / survey details, tree species, number, girth, reason and owner / occupier consent as required. Check the current local appointed-day notification and species exemptions.',
    objectionRoute: 'For a proposal to fell more than 50 trees for a public purpose, Section 8 provides a public-notice / objection process. This threshold does not create a general objection window for every private tree application.',
    appealRoute: 'Section 14 provides an appeal to the Tree Authority within 30 days of the Tree Officer order, with the prescribed appeal fee. Confirm the current fee, form and applicable Tree Authority with the local authority.',
    evidenceRoute: 'Keep the notice, survey sketch / site plan, tree species and count, public-location photographs, written objection and acknowledgement.',
    caution: 'The Act contains area-specific commencement notifications and species exemptions. Do not assume that every provision or the same species list applies uniformly in every local authority.',
    sources: [
      { title: 'Karnataka Preservation of Trees Act, 1976 — India Code', url: 'https://www.indiacode.nic.in/bitstream/123456789/7008/1/76_of_1976_%28e%29.pdf' },
      { title: 'Karnataka Forest Department', url: 'https://aranya.gov.in/' },
    ],
    sourceCheckedAt: TREE_RULES_CHECKED_AT,
  },
  {
    state: 'Tamil Nadu',
    status: 'limited-scope',
    statute: 'Tamil Nadu Hill Areas (Preservation of Trees) Act, 1955',
    authority: 'Committee constituted under the Act for the scheduled hill area; Government of Tamil Nadu is the appeal authority under Section 6.',
    permissionRoute: 'The Act requires prior written permission from the Committee for cutting / uprooting / burning trees in areas to which the Act applies. It is a hill-area law, not a statewide urban tree-felling statute.',
    objectionRoute: 'The Act does not set out a universal public objection period. Ask the relevant Committee whether a public notice, local consultation or other State / municipal process applies.',
    appealRoute: 'Section 6 provides an appeal to the State Government within two months against refusal of permission. Confirm the current Committee jurisdiction and appeal filing channel.',
    evidenceRoute: 'Keep the Committee application, location / land description, tree details, permission or refusal order and acknowledgement.',
    caution: 'The Act applies to scheduled hill areas and areas added / modified by Government notification. Do not apply it to all of Tamil Nadu or assume it replaces other local tree / forest laws.',
    sources: [
      { title: 'Tamil Nadu Hill Areas (Preservation of Trees) Act, 1955 — India Code', url: 'https://www.indiacode.nic.in/bitstream/123456789/13274/1/02_tamilnadu_hill_area_%28pt%29_act_1955.pdf' },
      { title: 'Tamil Nadu Forest Department', url: 'https://forests.tn.gov.in/' },
    ],
    sourceCheckedAt: TREE_RULES_CHECKED_AT,
  },
]);

export function getTreeJurisdictionProfile(state) {
  const profile = TREE_JURISDICTION_PROFILES.find((item) => item.state === state);
  if (profile) return profile;
  return {
    state,
    status: 'not-verified',
    statute: 'State / UT-specific tree preservation law, municipal by-law, forest notification or development-control rule must be identified.',
    authority: 'Confirm the Tree Officer / Tree Authority / local body officer designated under the current State / UT law and Gazette notification.',
    permissionRoute: 'Do not assume a uniform national tree-felling application route. Ask the State Forest Department and local municipal / urban authority which statute and designated Tree Officer apply to this land and tree species.',
    objectionRoute: 'No public objection period is preloaded for this jurisdiction. Follow the notice text and current State / UT rules; request the official notice and acknowledgement route.',
    appealRoute: 'No appeal deadline is preloaded. Read the order and applicable statute for the correct appellate authority and limitation period; seek legal advice if the deadline is close.',
    evidenceRoute: 'Keep the official notice, tree details, public-location photographs, site plan if public, submission acknowledgement and final order.',
    caution: 'Jurisdiction-specific rule and appeal route not independently verified in this guide. Do not rely on a deadline or authority from another State.',
    sources: [
      { title: 'State / UT Government official directory', url: 'https://igod.gov.in/' },
      { title: 'India Code — State Acts and Rules', url: 'https://www.indiacode.nic.in/' },
    ],
    sourceCheckedAt: TREE_RULES_CHECKED_AT,
  };
}

export function getTreeJurisdictionSourceState(profile, now = Date.now()) {
  if (!profile?.sourceCheckedAt) return { status: 'unknown', label: 'Jurisdiction source check date unavailable' };
  const checked = Date.parse(profile.sourceCheckedAt);
  if (!Number.isFinite(checked) || checked > now + 60000) return { status: 'invalid', label: 'Jurisdiction source date invalid' };
  if (now - checked > 180 * 86400000) return { status: 'stale', label: 'Recheck current State law / notification' };
  return { status: profile.status, label: profile.status === 'source-backed' ? 'State law and official department sources linked' : profile.status === 'limited-scope' ? 'Official law linked; scope is limited to scheduled hill areas' : 'State-specific law / appeal route not verified' };
}

export function getTreeCitizenParticipationNotice(state) {
  const profile = getTreeJurisdictionProfile(state);
  if (state === 'Delhi') return 'Delhi SOP consultation for 50+ trees is directed to local bodies within two weeks; it is not a general citizen objection deadline. Check the public notice and Tree Officer route for citizen representations.';
  if (state === 'Maharashtra') return 'The urban tree law requires public notice and a minimum seven-day objection / suggestion period. Submit within the deadline stated in the notice and retain acknowledgement.';
  if (state === 'Karnataka') return 'The Act provides public notice / objection for proposals involving more than 50 trees for a public purpose. Do not assume that threshold applies to every proposal.';
  if (state === 'Tamil Nadu') return 'The Hill Areas Act does not provide a universal public objection window. Ask the local Committee whether the notice invites public comments.';
  return profile.objectionRoute;
}

export function normalizeTreeText(value) {
  return String(value || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function validateTreeNoticeSource(source) {
  const errors = [];
  if (!source?.authority?.trim()) errors.push('Permission authority is required.');
  if (!source?.url || !/^https:\/\//i.test(source.url)) errors.push('Official notice / rule URL must use HTTPS.');
  if (!source?.publishedAt || !Number.isFinite(Date.parse(source.publishedAt))) errors.push('Notice publication date is required.');
  if (!source?.checkedAt || !Number.isFinite(Date.parse(source.checkedAt))) errors.push('Source last-checked date is required.');
  return errors;
}

export function validateTreeNotice(input) {
  const errors = [];
  if (!input?.jurisdiction?.trim() || input.jurisdiction.length > 120) errors.push('State / city / local jurisdiction is required.');
  if (!input?.applicationReference?.trim() || input.applicationReference.length > 100) errors.push('Application / notice reference is required.');
  if (!input?.treeDescription?.trim() || input.treeDescription.length > 300) errors.push('Tree description is required and must be 300 characters or fewer.');
  if (!input?.locationDescription?.trim() || input.locationDescription.length > 240) errors.push('Public location description is required.');
  if (!input?.objectionDeadline || !Number.isFinite(Date.parse(input.objectionDeadline))) errors.push('Objection deadline is required.');
  if (input?.objectionDeadline && input?.source?.publishedAt && Date.parse(input.objectionDeadline) < Date.parse(input.source.publishedAt)) errors.push('Objection deadline cannot be earlier than the notice publication date.');
  if ((input?.purpose || '').length > 300) errors.push('Stated purpose must be 300 characters or fewer.');
  errors.push(...validateTreeNoticeSource(input?.source));
  return [...new Set(errors)];
}

export function createTreeNotice(input, id = 'tree-notice-' + Date.now()) {
  const errors = validateTreeNotice(input);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    notice: {
      id,
      jurisdiction: input.jurisdiction.trim(),
      applicationReference: input.applicationReference.trim(),
      treeDescription: input.treeDescription.trim(),
      locationDescription: input.locationDescription.trim(),
      objectionDeadline: input.objectionDeadline,
      purpose: String(input.purpose || '').trim(),
      source: { ...input.source },
      revision: 1,
      amendmentHistory: [],
      recordOrigin: 'community-entered-notice',
      reviewStatus: 'pending-review',
      createdAt: new Date().toISOString(),
    },
  };
}

function utcDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime();
}

export function daysUntilDeadline(deadline, today = new Date().toISOString().slice(0, 10)) {
  const due = utcDay(deadline);
  const current = utcDay(today);
  if (due === null || current === null) return null;
  return Math.round((due - current) / 86400000);
}

export function getDeadlineState(deadline, today = new Date().toISOString().slice(0, 10)) {
  const days = daysUntilDeadline(deadline, today);
  if (days === null) return { status: 'unknown', label: 'Deadline unknown', days: null };
  if (days < 0) return { status: 'passed', label: 'Deadline passed', days };
  if (days === 0) return { status: 'today', label: 'Deadline is today', days };
  return { status: 'open', label: days + ' day(s) remaining', days };
}

export function amendTreeNotice(notice, amendment, id = 'tree-amendment-' + Date.now()) {
  if (!notice?.id) return { ok: false, error: 'Choose an existing notice.' };
  if (!amendment?.reason?.trim() || amendment.reason.length > 240) return { ok: false, error: 'Enter an amendment reason of 240 characters or fewer.' };
  if (amendment.objectionDeadline && !Number.isFinite(Date.parse(amendment.objectionDeadline))) return { ok: false, error: 'Amended deadline is invalid.' };
  if (amendment.objectionDeadline && amendment.objectionDeadline < notice.source.publishedAt) return { ok: false, error: 'Amended deadline cannot precede the notice publication date.' };
  const entry = {
    id,
    previousDeadline: notice.objectionDeadline,
    nextDeadline: amendment.objectionDeadline || notice.objectionDeadline,
    reason: amendment.reason.trim(),
    sourceUrl: amendment.sourceUrl || '',
    recordedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    notice: {
      ...notice,
      objectionDeadline: entry.nextDeadline,
      revision: notice.revision + 1,
      amendmentHistory: [...notice.amendmentHistory, entry],
    },
  };
}

export function findTreeNoticeConflicts(notices) {
  const groups = new Map();
  for (const notice of notices || []) {
    const key = normalizeTreeText(notice.jurisdiction) + '|' + normalizeTreeText(notice.applicationReference);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(notice);
  }
  const conflicts = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const deadlines = new Set(group.map((item) => item.objectionDeadline));
    const authorities = new Set(group.map((item) => normalizeTreeText(item.source?.authority)));
    if (deadlines.size > 1 || authorities.size > 1) {
      conflicts.push({ reference: group[0].applicationReference, noticeIds: group.map((item) => item.id), reason: 'Multiple records for the same reference disagree on deadline or authority.' });
    }
  }
  return conflicts;
}

export function createObjectionDraft(input) {
  if (!input?.noticeId) return { ok: false, error: 'Choose a notice.' };
  if (!input?.observations?.trim() || input.observations.length > 1200) return { ok: false, error: 'Enter factual observations (max 1,200 characters).' };
  if (!input?.requestedAction?.trim() || input.requestedAction.length > 500) return { ok: false, error: 'Enter the action or clarification requested.' };
  if ((input?.assumptions || '').length > 500) return { ok: false, error: 'Assumptions field must be 500 characters or fewer.' };
  const sensitive = /\b(?:phone number|aadhaar|house number|full name|personal address)\b/i;
  if (sensitive.test(input.observations) || sensitive.test(input.requestedAction) || sensitive.test(input.assumptions || '')) {
    return { ok: false, error: 'Remove personal names, identity details, phone numbers and private addresses.' };
  }
  return {
    ok: true,
    draft: {
      noticeId: input.noticeId,
      observations: input.observations.trim(),
      assumptions: String(input.assumptions || '').trim(),
      requestedAction: input.requestedAction.trim(),
      generatedAt: new Date().toISOString(),
      status: 'draft-not-submitted',
    },
  };
}

export function validateAttachmentFile(file) {
  if (!file) return { ok: false, error: 'Choose an image file.' };
  if (!SAFE_ATTACHMENT_TYPES.includes(file.type)) return { ok: false, error: 'Only JPEG, PNG and WebP images are accepted. SVG, PDF and other file types are not supported.' };
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MAX_ATTACHMENT_BYTES) return { ok: false, error: 'Image must be larger than zero and no more than 8 MB.' };
  return { ok: true };
}

export function getAttachmentPrivacyNotice() {
  return 'Images are re-encoded to PNG in the browser before export, which removes embedded EXIF metadata. Attachments remain in page memory and are not uploaded or saved in the notice workspace. Avoid including faces, vehicle plates, private property or personal documents.';
}

export function readTreeWorkspace(storage = globalThis.localStorage) {
  try {
    const value = JSON.parse(storage?.getItem(TREE_NOTICE_STORAGE_KEY) || '{}');
    return { notices: Array.isArray(value.notices) ? value.notices : [] };
  } catch {
    return { notices: [], error: 'Saved tree notice workspace could not be read.' };
  }
}

export function writeTreeWorkspace(workspace, storage = globalThis.localStorage) {
  try {
    storage?.setItem(TREE_NOTICE_STORAGE_KEY, JSON.stringify(workspace));
    return { ok: true };
  } catch {
    return { ok: false, message: 'Browser storage is unavailable. Export or copy notice references before leaving.' };
  }
}
