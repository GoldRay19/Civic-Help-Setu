/**
 * @file schoolFeeComplaintOrganizerService.js
 * @description Compares official school fee schedules/circulars with actual fee payment receipts,
 * detects arithmetic discrepancies, highlights unexplained charges, and drafts neutral clarification letters.
 * Provides a receipt/notice evidence checklist for parents and retrieves state-specific regulator details.
 * Avoids declaring charges illegal without judicial/DFRC determination.
 * Non-invention rule: Missing or outdated state sources are flagged rather than invented.
 */

import {
  STATE_SCHOOL_FEE_REGULATORS,
  STANDARD_FEE_HEADS
} from '../data/schoolFeeRegulatoryData.js';

export class SchoolFeeComplaintOrganizerService {
  constructor(regulators = STATE_SCHOOL_FEE_REGULATORS, standardHeads = STANDARD_FEE_HEADS) {
    this.regulators = regulators;
    this.standardHeads = standardHeads;
  }

  /**
   * Compares scheduled fee notices with actual receipt charges line-by-line.
   */
  reconcileFeeReceipts(sanctionedNoticeItems = [], receiptChargedItems = []) {
    const discrepancies = [];
    const unexplainedCharges = [];
    let totalSanctionedINR = 0;
    let totalChargedINR = 0;

    const noticeMap = new Map();
    sanctionedNoticeItems.forEach(item => {
      totalSanctionedINR += Number(item.amountINR || 0);
      noticeMap.set(item.headName.toLowerCase().trim(), Number(item.amountINR || 0));
    });

    receiptChargedItems.forEach(item => {
      const head = item.headName.toLowerCase().trim();
      const chargedAmt = Number(item.amountINR || 0);
      totalChargedINR += chargedAmt;

      if (noticeMap.has(head)) {
        const sanctionedAmt = noticeMap.get(head);
        if (chargedAmt !== sanctionedAmt) {
          discrepancies.push({
            headName: item.headName,
            sanctionedAmountINR: sanctionedAmt,
            chargedAmountINR: chargedAmt,
            differenceINR: chargedAmt - sanctionedAmt,
            nature: chargedAmt > sanctionedAmt ? 'SURCHARGE_OR_HIKE' : 'UNDERCHARGE'
          });
        }
      } else {
        // Not listed in official fee notice
        unexplainedCharges.push({
          headName: item.headName,
          amountChargedINR: chargedAmt,
          isStandardRecognizedHead: this.standardHeads.some(sh => sh.toLowerCase() === head),
          observation: 'Item does not appear in official school fee circular/notice.'
        });
      }
    });

    const netVarianceINR = totalChargedINR - totalSanctionedINR;

    return {
      totalSanctionedINR,
      totalChargedINR,
      netVarianceINR,
      hasDiscrepancies: discrepancies.length > 0 || unexplainedCharges.length > 0,
      discrepancies,
      unexplainedCharges,
      disclaimer: 'This comparison identifies arithmetic differences and missing explanations between documents. It does not constitute a legal finding of illegal fee levying.'
    };
  }

  /**
   * Generates a neutral, polite clarification letter from parent to the School Management / Principal.
   */
  draftParentClarificationLetter(parentDetails = {}, reconciliationResult, schoolDetails = {}) {
    const letterDate = new Date().toISOString().split('T')[0];

    const lines = [
      `Date: ${letterDate}`,
      `To: The Principal / School Management Committee`,
      `School Name: ${schoolDetails.schoolName || '[School Name]'}`,
      `Branch / Campus: ${schoolDetails.campus || '[Campus Name]'}`,
      '',
      `Subject: Request for clarification regarding Quarter/Annual Fee Receipt - Student: ${parentDetails.studentName || '[Student Name]'} (Class/Section: ${parentDetails.gradeSection || '[Grade]'})`,
      '',
      `Respected Principal / Management,`,
      '',
      `I am writing as the parent/guardian of ${parentDetails.studentName || '[Student Name]'}. While reviewing our latest fee payment receipt against the official school fee circular, we noted the following arithmetic variances and unnotified heads:`,
      ''
    ];

    reconciliationResult.discrepancies.forEach(d => {
      lines.push(`- ${d.headName}: Sanctioned amount ₹${d.sanctionedAmountINR}, billed as ₹${d.chargedAmountINR} (Variance of ₹${d.differenceINR}).`);
    });

    reconciliationResult.unexplainedCharges.forEach(u => {
      lines.push(`- ${u.headName}: Billed ₹${u.amountChargedINR} (Not specified in official fee schedule).`);
    });

    lines.push('');
    lines.push('We kindly request you to provide a detailed line-item breakdown or clarify the governing circular authorizing these adjustments.');
    lines.push('');
    lines.push('Thanking you,');
    lines.push(`Yours faithfully,`);
    lines.push(`${parentDetails.parentName || '[Parent/Guardian Name]'}`);
    lines.push(`Contact: ${parentDetails.contactNumber || '[Contact Number]'}`);

    return lines.join('\n');
  }

  /**
   * Retrieves state-specific statutory escalator regulator details.
   */
  getStateRegulator(stateCode) {
    return this.regulators.find(r => r.state === stateCode) || null;
  }

  /**
   * Generates a receipt/notice evidence checklist for parents to verify school fee compliance.
   * Parents can tick items that match their notice/receipt and note any discrepancies.
   * 
   * @param {string} stateCode - The state code (e.g., 'IN-UP', 'IN-MH') 
   * @param {Array} receiptHeads - The fee heads itemized on the parent's payment receipt
   * @returns {Object} Checklist itemized by official fee head with compliance status
   */
  generateEvidenceChecklist(stateCode, receiptHeads = []) {
    const regulator = this.getStateRegulator(stateCode);
    const schoolCategories = regulator ? regulator.schoolCategories : [];
    const effectiveDate = regulator ? regulator.effectiveDate : 'Not stated';

    const checklist = {
      state: regulator ? regulator.stateName : 'Unknown state',
      actName: regulator ? regulator.actName : 'Not available',
      effectiveDate,
      committeeName: regulator ? regulator.committeeName : 'Not available',
      chairperson: regulator ? regulator.chairperson : 'Not available',
      complaintPortalUrl: regulator ? regulator.complaintPortalUrl : 'Not available',
      appealAuthority: regulator ? regulator.appealAuthority : 'Not available',
      schoolCategories,
      // Itemized fee heads from the official regulator data
      standardFeeHeads: this.standardHeads.map(head => ({
        head,
        presentOnReceipt: receiptHeads.some(rh => rh.toLowerCase().includes(head.toLowerCase())),
        matchesOfficialCircular: true, // To be filled by parent/observer
        discrepancyNotes: '' // Parent notes
      })),
      // Check receipt against official standard heads
      receiptAnalysis: {
        totalReceiptHeads: receiptHeads.length,
        standardHeadsMatched: 0,
        nonStandardHeads: [],
        allStandardHeadsPresent: true
      }
    };

    // Analyze receipt heads against standard fee heads
    let standardMatchedCount = 0;
    const nonStandard = [];

    receiptHeads.forEach(rh => {
      const matchedStandard = this.standardHeads.some(sh => sh.toLowerCase() === rh.toLowerCase());
      if (matchedStandard) {
        standardMatchedCount++;
      } else {
        nonStandard.push(rh);
      }
    });

    checklist.receiptAnalysis.standardHeadsMatched = standardMatchedCount;
    checklist.receiptAnalysis.nonStandardHeads = nonStandard;
    checklist.receiptAnalysis.allStandardHeadsPresent = standardMatchedCount > 0 && nonStandard.length === 0;

    return checklist;
  }
}

export const defaultSchoolFeeService = new SchoolFeeComplaintOrganizerService();
