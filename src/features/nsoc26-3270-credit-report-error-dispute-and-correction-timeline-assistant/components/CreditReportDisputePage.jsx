/**
 * Credit Report Error Dispute and Correction Timeline Assistant
 * 
 * Feature #3270 | NSOC26 Level 2
 * 
 * Helps citizens understand how to obtain their credit report, identify
 * an incorrect entry, and raise a correction request with the relevant
 * credit information company and lender.
 * 
 * Keeps separate from banking ombudsman and unauthorized-debit workflows.
 * 
 * Strict Non-Inference Rule:
 * - Never request PAN, account credentials, full report uploads, or OTPs.
 * - All timeline defaults are based on current official regulations.
 * - Missing or stale data is flagged as unavailable, never inferred.
 */

import { useState, useMemo } from 'react'
import {
  EntityRole,
  DisputeStatus,
  ERROR_CHECKLIST,
  DISPUTE_TIMELINE,
  ESCALATION_ROUTES,
  getTotalTimeline,
  getTimelineStatusColor,
  getErrorCategoryName,
  getRoleDisplayName,
} from '../../features/nsoc26-3270-credit-report-error-dispute-and-correction-timeline-assistant/models.js'

/**
 * CreditReportDisputePage
 * 
 * Main page for the Credit Report Error Dispute and Correction Timeline Assistant.
 * 
 * User journey:
 * 1. Learn roles of lender and CIC
 * 2. Use private error-identification checklist (no full report upload)
 * 3. Follow dispute timeline based on official rules
 * 4. Access escalation routes and official links
 */

const DEFAULT_ROLE = EntityRole.CITIZEN

export default function CreditReportDisputePage({
  initialRole = DEFAULT_ROLE,
}) {
  const [role, setRole] = useState(initialRole)
  const [checklistItems, setChecklistItems] = useState(
    ERROR_CHECKLIST.map((item) => ({ ...item, selected: false }))
  )
  const showChecklist = true
  const showTimeline = true
  const showEscalation = true
  const disputeSteps = DISPUTE_TIMELINE

  // Compute total timeline text
  const totalTimeline = useMemo(() => getTotalTimeline(), [])

  // Filter selected errors
  const selectedErrors = useMemo(() => {
    return checklistItems.filter((item) => item.selected)
  }, [checklistItems])

  // Handle checklist toggle
  const handleCheckboxChange = (id) => {
    setChecklistItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item
      )
    )
  }

  // Handle role change
  const handleRoleChange = (newRole) => {
    setRole(newRole)
  }

  // Get role display name
  const roleDisplay = useMemo(() => getRoleDisplayName(role), [role])

  return (
    <div 
      className="pace-space min-h-screen"
      aria-labelledby="credit-report-dispute-title"
    >
      <header className="mb-8">
        <h1 id="credit-report-dispute-title" className="text-3xl font-bold mb-2">
          Credit Report Error Dispute & Correction Timeline Assistant
        </h1>
        <p className="text-lg text-muted-foreground">
          Understand your rights, identify errors, and navigate the dispute process
          per official RBI and Credit Information Company rules.
        </p>
      </header>

      {/* Role selector */}
      {role !== EntityRole.ADMIN && (
        <section className="mb-6 p-4 rounded bg-background">
          <h2 className="text-sm font-medium mb-3">Select Your Role</h2>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => handleRoleChange(EntityRole.CITIZEN)}
              className={`btn ${
                role === EntityRole.CITIZEN ? 'btn-primary' : 'outline'
              }`}
              aria-label="Citizen role selected"
            >
              Citizen
            </button>
            <button
              onClick={() => handleRoleChange(EntityRole.CREDIT_INFORMATION_COMPANY)}
              className={`btn ${
                role === EntityRole.CREDIT_INFORMATION_COMPANY ? 'btn-primary' : 'outline'
              }`}
              aria-label="CIC role selected"
            >
              CIC
            </button>
            <button
              onClick={() => handleRoleChange(EntityRole.LENDER)}
              className={`btn ${
                role === EntityRole.LENDER ? 'btn-primary' : 'outline'
              }`}
              aria-label="Lender role selected"
            >
              Lender
            </button>
          </div>
          <p className="text-caption text-muted-foreground mt-2">
            {roleDisplay} perspective selected.
          </p>
        </section>
      )}

      {/* Error Identification Checklist */}
      {showChecklist && (
        <section className="mb-8">
          <h2 className="text-2xl font-bold mb-4">
            Private Error Identification Checklist
          </h2>
          <p className="text-muted-foreground mb-4">
            Review the items below that may appear in your credit report. Select any
            entries you believe are incorrect. Your selections are private — no full
            report upload or OTP is required.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              // Compute summary of selected errors
              const active = selectedErrors.length
              if (active > 0) {
                alert(`You have selected ${active} error${active !== 1 ? 's' : ''}. Review the dispute timeline below.`)
              }
            }}
            className="space-y-4 max-w-2xl"
          >
            {ERROR_CHECKLIST.map((item) => (
              <div
                key={item.id}
                className="space-y-2"
              >
                <div className="flex items-start">
                  <input
                    type="checkbox"
                    id={`check-${item.id}`}
                    checked={item.selected}
                    onChange={() => handleCheckboxChange(item.id)}
                    className="w-4 h-4 rounded bg-primary text-primary-foreground shrink-0"
                  />
                  <label htmlFor={`check-${item.id}`} className="flex-1 ml-3 text-sm">
                    {item.question}
                  </label>
                </div>
                {item.category && (
                  <p
                    key="category"
                    className={`text-caption text-muted-foreground ${getTimelineStatusColor(DisputeStatus.PENDING)}`}
                  >
                    Category: {getErrorCategoryName(item.category)}
                  </p>
                )}
              </div>
            ))}
            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={selectedErrors.length === 0}
            >
              Continue to Dispute Timeline →
            </button>
          </form>
        </section>
      )}

      {/* Dispute Timeline */}
      {showTimeline && selectedErrors.length > 0 && (
        <section className="mb-8">
          <h2 className="text-2xl font-bold mb-4">
            Dispute Follow-up Timeline
          </h2>
          <p className="text-muted-foreground mb-4">
            Based on official RBI/CIC timelines. Your current selection:{" "}
            {selectedErrors.length} error{"s".repeat(selectedErrors.length !== 1)}.
          </p>
          <div className="space-y-4">
            {disputeSteps.map((step, index) => (
              <div
                key={index}
                className="p-4 rounded bg-border overflow-hidden"
              >
                <div className="flex justify-between items-start mb-3">
                  <h3 className="font-medium">
                    {step.step}
                  </h3>
                  <span className={getTimelineStatusColor(DisputeStatus.PENDING)}>
                    {typeof step.timelineDays === 'number'
                      ? `${step.timelineDays} days`
                      : step.timelineDays}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {step.action}
                </p>
                <p className="text-caption text-primary">
                  Role: {step.role === 'citizen'
                    ? 'You (citizen)'
                    : step.role === 'cic'
                    ? 'Credit Information Company'
                    : 'Lender'}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-6 p-4 rounded bg-background">
            <h3 className="font-medium mb-2">Total Expected Timeline</h3>
            <p className="text-lg font-bold">{totalTimeline}</p>
            <p className="text-caption text-muted-foreground">
              From dispute filing to expected resolution: approximately 6–7 weeks,
              per official timelines (30-day lender investigation + 5-day CIC
              communication + initial steps).
            </p>
          </div>
        </section>
      )}

      {/* Escalation Routes */}
      {showEscalation && (
        <section>
          <h2 className="text-2xl font-bold mb-4">
            Escalation Routes & Official Links
          </h2>
          <p className="text-muted-foreground mb-4">
            If your dispute is not resolved within the expected timeline, use these
            official escalation paths. Never pay any third party to file a dispute —
            the CIC and lender processes are free.
          </p>
          <div className="space-y-4">
            {ESCALATION_ROUTES.map((route) => (
              <div key={route.title} className="p-4 rounded bg-border">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-medium text-primary">
                    {route.title}
                  </h3>
                  <span className="text-sm text-muted-foreground">
                    {route.sourceDate}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {route.description}
                </p>
                <a
                  href={route.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline"
                >
                  {route.link}
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Information box - what NOT to share */}
      <section className="mb-8 p-4 rounded bg-warning/10 border-warning/20">
        <h2 className="font-medium mb-3">Important Privacy Notice</h2>
        <ul className="text-sm text-warning-foreground space-y-2">
          <li>
            • Never share your PAN, account credentials, full credit report, or OTP
              with anyone — including third-party "credit repair" services.
          </li>
          <li>
            • You can obtain your own credit report directly from each CIC's website
            (some may charge a fee; annual free reports are available under RBI
            guidelines).
          </li>
          <li>
            • Only mark entries you personally identify as incorrect in the checklist
            above. Do not upload or share your actual report within this assistant.
          </li>
          <li>
            • The dispute process through the CIC is free. You do not need to pay
              anyone to file or follow up on a dispute.
          </li>
        </ul>
      </section>
    </div>
  )
}