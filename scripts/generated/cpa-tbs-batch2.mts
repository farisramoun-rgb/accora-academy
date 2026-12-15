// Authored CPA TBS cases (Muse Ember batch 1b). Inserted via
// scripts/insert-authored-cpa-questions.mts after lib/generated-questions validation.
export const TBS_BATCH_B = [
  {
    section: "TCP",
    topicTitle: "Alternative Minimum Tax (AMT) – Full Computation",
    title: "AMT Computation With ISO Exercise and Private Activity Bond Interest",
    scenario: `For 2024, a single taxpayer reports regular taxable income of $210,000 before alternative minimum tax adjustments. During the year she exercised incentive stock options (ISOs) and realized a bargain element of $140,000, which is excluded from regular income when the shares are held. She also received $20,000 of tax-exempt interest from private activity bonds. Her regular tax liability before credits is $52,000. For 2024 the AMT exemption for a single filer is $85,700, phased out beginning at AMTI of $626,350, and the 26 percent AMT rate applies to the first $232,600 of AMT base, with 28 percent above that amount. She asks how much alternative minimum tax, if any, she owes for the year.`,
    tasks: [
      {
        prompt: "Compute alternative minimum taxable income (AMTI).",
        answer:
          "AMTI equals regular taxable income plus AMT adjustments and preferences: $210,000 + $140,000 ISO bargain element + $20,000 private activity bond interest = $370,000.",
      },
      {
        prompt: "Compute the AMT exemption and the AMT base.",
        answer:
          "AMTI of $370,000 is below the $626,350 phaseout threshold, so the full $85,700 exemption applies with no reduction. The AMT base is $370,000 − $85,700 = $284,300.",
      },
      {
        prompt: "Compute tentative minimum tax, AMT owed, and state the credit consequence of the ISO adjustment.",
        answer:
          "Tentative minimum tax is 26% × $232,600 = $60,476 plus 28% × ($284,300 − $232,600 = $51,700) = $14,476, for a total of $74,952. AMT owed is $74,952 − $52,000 regular tax = $22,952. Because the AMT is driven by the ISO timing adjustment, the taxpayer generally receives a minimum tax credit carryforward usable against future regular tax when the adjustment reverses.",
      },
    ],
  },
  {
    section: "TCP",
    topicTitle: "Executive Compensation Structuring",
    title: "Section 162(m) Deduction Limit for a Public Company CEO",
    scenario: `TechNova Corp. is a publicly held corporation. Its chief executive officer, a covered employee, received a salary of $700,000 and an annual cash bonus of $500,000 for 2025, for total compensation of $1,200,000 paid in 2025. The compensation committee asks whether the entire amount remains deductible, noting that half of the bonus was earned under a shareholder-approved performance plan with objective goals that were met. The committee also considers deferring $400,000 of future bonuses until after the CEO retires, hoping the deduction limit would no longer apply at payment. TechNova's controller must advise the committee before the 2025 return is filed.`,
    tasks: [
      {
        prompt: "Determine TechNova's compensation deduction for the CEO for 2025.",
        answer:
          "Under Section 162(m), publicly held corporations may deduct at most $1,000,000 of compensation paid to a covered employee. TechNova may deduct $1,000,000 of the $1,200,000 paid in 2025; the remaining $200,000 is nondeductible. The performance-based exception was repealed by the TCJA, so meeting the plan's objective goals does not preserve a deduction above $1 million.",
      },
      {
        prompt: "Would deferring $400,000 until after retirement restore the deduction for that amount?",
        answer:
          "No. Once an individual is a covered employee, that status generally persists, and amounts paid after retirement to a covered employee remain subject to the $1 million limit. Deferral changes timing but not deductibility, so the deferred amount would still produce a permanent book-tax difference when paid.",
      },
      {
        prompt: "State one structuring consideration the committee should weigh instead of deferral.",
        answer:
          "The committee should focus on total compensation design for non-covered executives, for whom the $1 million limit does not apply, and on the after-tax cost of CEO pay above the cap (each excess dollar costs the company the full dollar with no tax benefit). Equity or deferred arrangements do not circumvent Section 162(m) for covered employees.",
      },
    ],
  },
  {
    section: "ISC",
    topicTitle: "SDLC (System Development Life Cycle)",
    title: "Emergency Payroll Patch Deployed Without Testing",
    scenario: `On a Friday evening, a developer at a hospital group discovers a defect in the payroll tax calculation module and, under time pressure from payroll processing, deploys a fix directly to the production payroll system. No code review was performed, the change was not tested in the staging environment, and no change ticket was created until the following Monday, when it was backdated. The developer both wrote and deployed the code using her own administrative credentials. Over the next pay cycle, 140 employees were underpaid because the patch altered a withholding table incorrectly. Internal audit is reviewing the incident to determine which system development life cycle and change management controls failed and what evidence management must now produce.`,
    tasks: [
      {
        prompt: "Identify the SDLC phases and controls that failed in this incident.",
        answer:
          "Testing and implementation controls failed: the change bypassed quality assurance testing in a staging environment, formal change approval, and implementation procedures. Creating the ticket retroactively also defeated change documentation control, so there was no auditable record before deployment.",
      },
      {
        prompt: "Explain the segregation-of-duties failure and why it matters for payroll.",
        answer:
          "The same person developed and deployed the change with administrative access, eliminating independent review. For payroll, this violates segregation between development and production operations and creates fraud and error risk, because an unreviewed change to withholding logic can alter payments without detection.",
      },
      {
        prompt: "List the remediation steps management should implement and the evidence an auditor would expect.",
        answer:
          "Management should roll back or hotfix under emergency-change procedures, perform a root-cause review, recalculate and repay affected employees, and enforce a change advisory process requiring ticket, review, staging test evidence, and separate deployment approval (with a documented emergency path). The auditor would expect the approved ticket, test results, deployment logs, segregation records, and evidence of correction payments.",
      },
    ],
  },
  {
    section: "ISC",
    topicTitle: "Data Governance (Quality, Integrity, Lifecycle)",
    title: "Billing Master Data Quality Failure",
    scenario: `A regional distributor discovers that its customer billing master data contains 18,000 duplicate customer records, 9 percent of billing addresses are visibly malformed, and terminated customer accounts remain active for pricing discounts months after closure. Invoices have been issued to duplicate accounts, and credit memos were posted against the wrong customer records. There is no named data owner for customer master data, quality checks run only when a clerk notices a problem, and records are retained indefinitely with no archival or disposition rules. The CFO asks the IT manager to design a data governance remediation covering ownership, quality and integrity controls, and the data lifecycle.`,
    tasks: [
      {
        prompt: "Design the ownership and accountability structure for customer master data.",
        answer:
          "Management should name accountable data owners/stewards for customer master data (for example, the credit manager as business owner with IT as custodian), define who may create, approve, and modify records, and require independent approval for duplicate merges and reactivations so no single user controls a customer record end to end.",
      },
      {
        prompt: "Specify preventive and detective integrity controls for the billing data.",
        answer:
          "Preventive controls include mandatory field validation, duplicate-detection matching before a new customer is saved, and workflow approval for pricing terms. Detective controls include scheduled duplicate and dormant-account exception reports, reconciliation of invoices to master records, and periodic quality metrics (duplicate rate, malformed address rate) reviewed by the data owner.",
      },
      {
        prompt: "Address the data lifecycle problem in the current process.",
        answer:
          "Management should implement lifecycle rules: retention periods by record class, archival of inactive accounts, and secure disposition after retention expires, replacing indefinite retention. Dormant accounts should be deactivated automatically after a defined period without activity, with reactivation requiring approval, giving a complete lifecycle from creation through disposition.",
      },
    ],
  },
  {
    section: "BAR",
    topicTitle: "Cash Flow Analysis & Quality of Earnings",
    title: "Earnings Quality Review: Net Income Vastly Exceeds Operating Cash Flow",
    scenario: `For the year just ended, a specialty retailer reports net income of $520,000 and net cash provided by operating activities of only $210,000. Average total assets were $4,000,000. Revenue grew 8 percent while accounts receivable grew 31 percent, and inventory grew 22 percent. Net income includes a $90,000 one-time gain on the sale of a parcel of land, and operating cash flow reflects capital expenditures of $140,000 paid during the year. The audit committee asks the controller to evaluate earnings quality, quantify the accrual gap, and assess whether reported earnings are sustainable.`,
    tasks: [
      {
        prompt: "Compute total accruals and the accrual ratio, and interpret the result.",
        answer:
          "Total accruals equal net income minus operating cash flow: $520,000 − $210,000 = $310,000. The accrual ratio is $310,000 ÷ $4,000,000 average total assets = 7.75 percent. An accrual gap this large relative to assets indicates earnings heavily dependent on noncash accruals, a classic low earnings-quality signal warranting investigation.",
      },
      {
        prompt: "Compute free cash flow and explain what it adds to the analysis.",
        answer:
          "Free cash flow is operating cash flow minus capital expenditures: $210,000 − $140,000 = $70,000. Free cash flow of only $70,000 against net income of $520,000 shows the business generated little discretionary cash after maintaining its asset base, reinforcing that reported earnings overstate cash-generating performance.",
      },
      {
        prompt: "Identify the specific red flags in this fact pattern and state the conclusion for the audit committee.",
        answer:
          "Red flags are the $310,000 accrual gap, receivables growing 31 percent against 8 percent revenue growth (possible premature revenue recognition or channel stuffing), inventory growing 22 percent, and reliance on a $90,000 nonrecurring land-sale gain inside net income. The conclusion is low earnings quality: sustainable operating performance is well below reported net income, and revenue recognition and reserve estimates require heightened scrutiny.",
      },
    ],
  },
  {
    section: "BAR",
    topicTitle: "Regression Analysis & Forecasting",
    title: "Maintenance Cost Estimation by Regression",
    scenario: `A plant controller has twelve months of data on machine hours and total maintenance cost. Simple linear regression of maintenance cost (Y) on machine hours (X) produces the cost equation Y = $18,000 + $4.60X, with a coefficient of determination (r-squared) of 0.91. Observed machine hours ranged from 2,000 to 6,000 per month. Production planning expects 6,500 machine hours next month, above any level previously observed. The operations manager asks the controller for a maintenance cost budget for next month and for an assessment of how much reliance can be placed on the regression estimate. One data point shows unusually high cost at low hours, apparently from an emergency repair.`,
    tasks: [
      {
        prompt: "Interpret the regression coefficients for budgeting purposes.",
        answer:
          "The intercept of $18,000 is estimated fixed maintenance cost per month (cost at zero activity), and the slope of $4.60 is estimated variable cost per machine hour. The r-squared of 0.91 indicates hours explain about 91 percent of the variation in maintenance cost, so the fit is strong within the observed range.",
      },
      {
        prompt: "Compute the budget for 6,500 machine hours and state the key caveat.",
        answer:
          "Applying the equation: $18,000 + ($4.60 × 6,500) = $18,000 + $29,900 = $47,900. However, 6,500 hours lies outside the relevant range of 2,000 to 6,000 observed hours, so the estimate extrapolates beyond the data and fixed/variable behavior may not hold (step costs, overtime premiums, or capacity limits may change the relationship).",
      },
      {
        prompt: "State how the emergency-repair outlier should be handled before relying on the estimate.",
        answer:
          "The outlier should be investigated and, if it is a nonrecurring emergency repair unrelated to normal activity drivers, removed (or separately disclosed) and the regression re-run, because a single abnormal point can distort the slope and intercept. The controller should also confirm linearity visually before using the equation prospectively.",
      },
    ],
  },
];
