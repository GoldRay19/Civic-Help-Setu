/** Expanded, structured scenario catalogue for Urban flood shelter accessibility and capacity information hub. */
export const EXPANDED_SCENARIOS = Object.freeze([
  {
    id: "official-shelter-listing-1",
    topic: "Official shelter listing",
    geography: "single facility or service point",
    purpose: "Review the published public information for official shelter listing in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "official-shelter-listing-2",
    topic: "Official shelter listing",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for official shelter listing in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "official-shelter-listing-3",
    topic: "Official shelter listing",
    geography: "district-wide public service area",
    purpose: "Review the published public information for official shelter listing in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "official-shelter-listing-4",
    topic: "Official shelter listing",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for official shelter listing in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "official-shelter-listing-5",
    topic: "Official shelter listing",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for official shelter listing in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-entrance-1",
    topic: "Accessible entrance",
    geography: "single facility or service point",
    purpose: "Review the published public information for accessible entrance in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-entrance-2",
    topic: "Accessible entrance",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for accessible entrance in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-entrance-3",
    topic: "Accessible entrance",
    geography: "district-wide public service area",
    purpose: "Review the published public information for accessible entrance in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-entrance-4",
    topic: "Accessible entrance",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for accessible entrance in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-entrance-5",
    topic: "Accessible entrance",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for accessible entrance in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "step-free-route-1",
    topic: "Step-free route",
    geography: "single facility or service point",
    purpose: "Review the published public information for step-free route in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "step-free-route-2",
    topic: "Step-free route",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for step-free route in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "step-free-route-3",
    topic: "Step-free route",
    geography: "district-wide public service area",
    purpose: "Review the published public information for step-free route in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "step-free-route-4",
    topic: "Step-free route",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for step-free route in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "step-free-route-5",
    topic: "Step-free route",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for step-free route in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-sanitation-1",
    topic: "Accessible sanitation",
    geography: "single facility or service point",
    purpose: "Review the published public information for accessible sanitation in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-sanitation-2",
    topic: "Accessible sanitation",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for accessible sanitation in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-sanitation-3",
    topic: "Accessible sanitation",
    geography: "district-wide public service area",
    purpose: "Review the published public information for accessible sanitation in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-sanitation-4",
    topic: "Accessible sanitation",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for accessible sanitation in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "accessible-sanitation-5",
    topic: "Accessible sanitation",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for accessible sanitation in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "public-capacity-notice-1",
    topic: "Public capacity notice",
    geography: "single facility or service point",
    purpose: "Review the published public information for public capacity notice in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "public-capacity-notice-2",
    topic: "Public capacity notice",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for public capacity notice in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "public-capacity-notice-3",
    topic: "Public capacity notice",
    geography: "district-wide public service area",
    purpose: "Review the published public information for public capacity notice in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "public-capacity-notice-4",
    topic: "Public capacity notice",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for public capacity notice in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "public-capacity-notice-5",
    topic: "Public capacity notice",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for public capacity notice in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "temporary-closure-1",
    topic: "Temporary closure",
    geography: "single facility or service point",
    purpose: "Review the published public information for temporary closure in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "temporary-closure-2",
    topic: "Temporary closure",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for temporary closure in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "temporary-closure-3",
    topic: "Temporary closure",
    geography: "district-wide public service area",
    purpose: "Review the published public information for temporary closure in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "temporary-closure-4",
    topic: "Temporary closure",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for temporary closure in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "temporary-closure-5",
    topic: "Temporary closure",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for temporary closure in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "pet-and-service-animal-policy-1",
    topic: "Pet and service animal policy",
    geography: "single facility or service point",
    purpose: "Review the published public information for pet and service animal policy in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "pet-and-service-animal-policy-2",
    topic: "Pet and service animal policy",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for pet and service animal policy in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "pet-and-service-animal-policy-3",
    topic: "Pet and service animal policy",
    geography: "district-wide public service area",
    purpose: "Review the published public information for pet and service animal policy in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "pet-and-service-animal-policy-4",
    topic: "Pet and service animal policy",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for pet and service animal policy in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "pet-and-service-animal-policy-5",
    topic: "Pet and service animal policy",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for pet and service animal policy in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "family-information-channel-1",
    topic: "Family information channel",
    geography: "single facility or service point",
    purpose: "Review the published public information for family information channel in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "family-information-channel-2",
    topic: "Family information channel",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for family information channel in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "family-information-channel-3",
    topic: "Family information channel",
    geography: "district-wide public service area",
    purpose: "Review the published public information for family information channel in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "family-information-channel-4",
    topic: "Family information channel",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for family information channel in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "family-information-channel-5",
    topic: "Family information channel",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for family information channel in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "medical-service-referral-1",
    topic: "Medical service referral",
    geography: "single facility or service point",
    purpose: "Review the published public information for medical service referral in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "medical-service-referral-2",
    topic: "Medical service referral",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for medical service referral in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "medical-service-referral-3",
    topic: "Medical service referral",
    geography: "district-wide public service area",
    purpose: "Review the published public information for medical service referral in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "medical-service-referral-4",
    topic: "Medical service referral",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for medical service referral in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "medical-service-referral-5",
    topic: "Medical service referral",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for medical service referral in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "drinking-water-availability-1",
    topic: "Drinking water availability",
    geography: "single facility or service point",
    purpose: "Review the published public information for drinking water availability in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "drinking-water-availability-2",
    topic: "Drinking water availability",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for drinking water availability in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "drinking-water-availability-3",
    topic: "Drinking water availability",
    geography: "district-wide public service area",
    purpose: "Review the published public information for drinking water availability in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "drinking-water-availability-4",
    topic: "Drinking water availability",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for drinking water availability in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "drinking-water-availability-5",
    topic: "Drinking water availability",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for drinking water availability in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "power-and-lighting-status-1",
    topic: "Power and lighting status",
    geography: "single facility or service point",
    purpose: "Review the published public information for power and lighting status in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "power-and-lighting-status-2",
    topic: "Power and lighting status",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for power and lighting status in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "power-and-lighting-status-3",
    topic: "Power and lighting status",
    geography: "district-wide public service area",
    purpose: "Review the published public information for power and lighting status in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "power-and-lighting-status-4",
    topic: "Power and lighting status",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for power and lighting status in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "power-and-lighting-status-5",
    topic: "Power and lighting status",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for power and lighting status in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "transport-access-1",
    topic: "Transport access",
    geography: "single facility or service point",
    purpose: "Review the published public information for transport access in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "transport-access-2",
    topic: "Transport access",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for transport access in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "transport-access-3",
    topic: "Transport access",
    geography: "district-wide public service area",
    purpose: "Review the published public information for transport access in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "transport-access-4",
    topic: "Transport access",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for transport access in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "transport-access-5",
    topic: "Transport access",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for transport access in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "shelter-location-correction-1",
    topic: "Shelter location correction",
    geography: "single facility or service point",
    purpose: "Review the published public information for shelter location correction in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "shelter-location-correction-2",
    topic: "Shelter location correction",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for shelter location correction in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "shelter-location-correction-3",
    topic: "Shelter location correction",
    geography: "district-wide public service area",
    purpose: "Review the published public information for shelter location correction in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "shelter-location-correction-4",
    topic: "Shelter location correction",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for shelter location correction in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "shelter-location-correction-5",
    topic: "Shelter location correction",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for shelter location correction in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "capacity-update-request-1",
    topic: "Capacity update request",
    geography: "single facility or service point",
    purpose: "Review the published public information for capacity update request in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "capacity-update-request-2",
    topic: "Capacity update request",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for capacity update request in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "capacity-update-request-3",
    topic: "Capacity update request",
    geography: "district-wide public service area",
    purpose: "Review the published public information for capacity update request in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "capacity-update-request-4",
    topic: "Capacity update request",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for capacity update request in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "capacity-update-request-5",
    topic: "Capacity update request",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for capacity update request in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "privacy-safe-feedback-1",
    topic: "Privacy-safe feedback",
    geography: "single facility or service point",
    purpose: "Review the published public information for privacy-safe feedback in this single facility or service point.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "privacy-safe-feedback-2",
    topic: "Privacy-safe feedback",
    geography: "multiple wards in one city",
    purpose: "Review the published public information for privacy-safe feedback in this multiple wards in one city.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "privacy-safe-feedback-3",
    topic: "Privacy-safe feedback",
    geography: "district-wide public service area",
    purpose: "Review the published public information for privacy-safe feedback in this district-wide public service area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "privacy-safe-feedback-4",
    topic: "Privacy-safe feedback",
    geography: "state-delegated disaster management area",
    purpose: "Review the published public information for privacy-safe feedback in this state-delegated disaster management area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  },
  {
    id: "privacy-safe-feedback-5",
    topic: "Privacy-safe feedback",
    geography: "inter-district coordination area",
    purpose: "Review the published public information for privacy-safe feedback in this inter-district coordination area.",
    sourceRequirements: [
      "Use a current publication from the responsible public authority.",
      "Record the issuing office and the exact public reference.",
      "Capture the publication date and the date it was checked.",
      "Prefer a stable official HTTPS source over an unattributed repost."
    ],
    jurisdictionChecks: [
      "Confirm the facility lies within the stated administrative boundary.",
      "Check whether the district or local body has delegated responsibility.",
      "Do not infer jurisdiction from a nearby landmark alone.",
      "Record the authority that accepts corrections or service reports."
    ],
    accessibilityChecks: [
      "Check whether step-free access is explicitly documented.",
      "Check accessible toilet information only where an official source confirms it.",
      "Record whether the access information has a review date.",
      "Do not assume a facility is accessible when details are absent."
    ],
    statusDefinitions: [
      "Confirmed means supported by a dated official source.",
      "Reported update means a change has been submitted but not verified.",
      "Temporary interruption means the authority has published a time-bounded notice.",
      "Outdated means the source review date has passed or a newer notice exists.",
      "Unavailable means no current reliable public source was found."
    ],
    evidenceChecklist: [
      "Official listing URL and issuing authority",
      "Publication or update date",
      "Facility or service identifier",
      "Administrative area and ward if officially published",
      "Accessible service details from the official record",
      "Acknowledgement reference for a correction request"
    ],
    privacyRules: [
      "Do not publish names or phone numbers of people using the facility.",
      "Do not collect medical histories or identity document numbers.",
      "Do not expose household addresses or identifiable occupancy lists.",
      "Use a public facility reference instead of a person's identity."
    ],
    safeActions: [
      "Check the latest official public notice before travel.",
      "Use a published authority channel to report a stale listing.",
      "For immediate danger use the locally published emergency channel.",
      "Keep a copy of the acknowledgement for follow-up."
    ],
    limitations: [
      "This entry is guidance and is not a live dispatch or capacity feed.",
      "A directory entry does not guarantee that a service is operating now.",
      "Unverified user observations must not be represented as official findings.",
      "Confirm urgent information with the responsible authority."
    ]
  }
]);
export const SCENARIO_INDEX = Object.freeze(EXPANDED_SCENARIOS.reduce((index, item) => {
  const key = item.topic.toLowerCase();
  if (!index[key]) index[key] = [];
  index[key].push(item);
  return index;
}, {}));
export function getScenariosByTopic(topic) {
  return SCENARIO_INDEX[String(topic || "").toLowerCase()] || [];
}
export function searchScenarios(query, geography) {
  const q = String(query || "").trim().toLowerCase();
  const area = String(geography || "").trim().toLowerCase();
  return EXPANDED_SCENARIOS.filter(item =>
    (!q || [item.topic, item.purpose, ...item.evidenceChecklist].join(" ").toLowerCase().includes(q)) &&
    (!area || item.geography.toLowerCase().includes(area))
  );
}
export function scenarioQualitySummary() {
  return {
    total: EXPANDED_SCENARIOS.length,
    uniqueIds: new Set(EXPANDED_SCENARIOS.map(item => item.id)).size,
    topics: new Set(EXPANDED_SCENARIOS.map(item => item.topic)).size,
    geographies: new Set(EXPANDED_SCENARIOS.map(item => item.geography)).size
  };
}
