export const ACCESSIBILITY_REVIEW_AREAS = Object.freeze([
  { id: 'approach', title: 'Approach to the building', checks: ['Is the public approach route clearly identified?', 'Is the route free from temporary obstruction?', 'Is accessible drop-off information published?'], evidence: 'Describe the public approach and any obstruction without identifying individual visitors.' },
  { id: 'entrance', title: 'Public entrance', checks: ['Is an accessible public entrance identified?', 'Is the entrance information available in an accessible format?', 'Is there a public contact if the entrance is unavailable?'], evidence: 'Record the entrance sign or public notice and the date checked.' },
  { id: 'vertical-movement', title: 'Vertical movement', checks: ['Is public lift availability information provided?', 'Is an alternative arrangement explained if the lift is unavailable?', 'Is the assistance request process clear?'], evidence: 'Ask for the public-facing contingency guidance; do not request lift control or maintenance security details.' },
  { id: 'horizontal-route', title: 'Public corridors and routes', checks: ['Are public routes identified in visitor guidance?', 'Is the route information current and readable?', 'Is there a channel for reporting an obstruction?'], evidence: 'Describe only the public-area barrier and do not enter restricted zones.' },
  { id: 'exit-information', title: 'Public exit information', checks: ['Are visitor-facing exit instructions available?', 'Are accessible exit arrangements described?', 'Can visitors identify whom to contact for assistance?'], evidence: 'Request public instructions, not detailed internal security floor plans.' },
  { id: 'assembly-guidance', title: 'Public assembly guidance', checks: ['Is public assembly information available where appropriate?', 'Is accessible participation addressed?', 'Is the information suitable for visitors?'], evidence: 'Ask for general public guidance without disclosing sensitive assembly logistics.' },
  { id: 'communication', title: 'Emergency communication', checks: ['Are public announcements or alerts explained?', 'Are visual and audible information alternatives considered?', 'Is an accessible information format available?'], evidence: 'Request a public summary; do not seek alarm-system configurations.' },
  { id: 'assistance', title: 'Assistance request process', checks: ['Is there a public-facing way to request assistance?', 'Is the responsible role or help point identified?', 'Can the information be provided without collecting diagnosis details?'], evidence: 'Ask about the process, not named staff or individual assistance rosters.' },
  { id: 'signage', title: 'Public information and signage', checks: ['Are public notices readable and current?', 'Is information understandable without colour alone?', 'Is there a reporting channel for missing signage?'], evidence: 'Record sign title, public location and date; avoid photographing people.' },
  { id: 'reporting', title: 'Issue reporting and follow-up', checks: ['Is the facility manager identified?', 'Is an official safety/accessibility reporting channel published?', 'Can an acknowledgement reference be retained?'], evidence: 'Keep reference numbers privately and avoid uploading personal documents.' },
]);

export function scoreAccessibilityReview(answers = {}) {
  const total = ACCESSIBILITY_REVIEW_AREAS.reduce((count, area) => count + area.checks.length, 0);
  const completed = ACCESSIBILITY_REVIEW_AREAS.reduce((count, area) => count + area.checks.filter((_, index) => answers[`${area.id}:${index}`] === true).length, 0);
  return { total, completed, percentage: total ? Math.round(completed / total * 100) : 0 };
}

export function buildAccessibilityReviewSummary(answers = {}) {
  return ACCESSIBILITY_REVIEW_AREAS.map((area) => {
    const checked = area.checks.map((check, index) => ({ check, done: answers[`${area.id}:${index}`] === true }));
    return {
      id: area.id,
      title: area.title,
      completed: checked.filter((item) => item.done).length,
      total: checked.length,
      openQuestions: checked.filter((item) => !item.done).map((item) => item.check),
      evidencePrompt: area.evidence,
    };
  });
}

export function buildAccessibilityEnquiry(summary, facilityName = '') {
  const lines = [
    'Subject: Request for public accessibility and evacuation information',
    '',
    `Facility: ${String(facilityName || '[Public facility]').replace(/[<>]/g, '').slice(0, 180)}`,
    '',
    'Please provide visitor-facing information about accessible public routes, exit arrangements and the general process for requesting assistance.',
    '',
    'Review areas and questions still requiring clarification:',
  ];
  for (const area of summary) {
    if (!area.openQuestions.length) continue;
    lines.push(`- ${area.title}`);
    for (const question of area.openQuestions) lines.push(`  - ${question}`);
    lines.push(`  Evidence prompt: ${area.evidencePrompt}`);
  }
  lines.push('', 'Please share only information suitable for public disclosure. I am not requesting security-sensitive layouts, access codes, staff deployment details or personal records.', '', 'Regards,', '[Sender to complete]');
  return lines.join('\n');
}
