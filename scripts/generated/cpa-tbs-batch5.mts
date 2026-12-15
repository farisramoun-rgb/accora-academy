// Authored CPA TBS cases (Muse Ember batch 3a: slots 5-6, FAR/AUD/REG).
// Inserted via scripts/insert-authored-cpa-questions.mts after validation.
export const TBS_BATCH_E = [
  {
    section: "FAR",
    topicTitle: "Postretirement Benefits & Compensated Absences",
    title: "Retiree Health Plan Obligation and Net Periodic Cost",
    scenario: `A manufacturer sponsors an unfunded retiree health care plan covering employees who retire at age 62 with ten years of service. At January 1, 2026, the accumulated postretirement benefit obligation (APBO) attributable to prior service is $1,200,000, measured using a 6 percent discount rate. During 2026, employees earn an additional $85,000 of APBO through current service, retirees receive benefit payments of $60,000 paid directly by the company, and updated health care trend assumptions increase the APBO by $40,000 as an actuarial loss. There are no plan amendments and no prior service cost amortization in 2026. The controller must compute interest cost, the ending APBO, and net periodic postretirement benefit cost for the year.`,
    tasks: [
      {
        prompt: "Compute the interest cost component for 2026.",
        answer:
          "Interest cost is the discount rate multiplied by the beginning APBO: 6 percent × $1,200,000 = $72,000. It represents the growth of the obligation from the passage of time, independent of service rendered or benefits paid during the year.",
      },
      {
        prompt: "Compute the APBO at December 31, 2026.",
        answer:
          "Ending APBO is $1,200,000 beginning balance, plus service cost of $85,000, plus interest cost of $72,000, minus benefits paid of $60,000, plus the $40,000 actuarial loss from updated trend assumptions, for a total of $1,337,000.",
      },
      {
        prompt: "Compute net periodic postretirement benefit cost for 2026 and identify its components.",
        answer:
          "Net periodic postretirement benefit cost is service cost of $85,000 plus interest cost of $72,000, totaling $157,000. Actuarial losses are not part of the current-year cost components above (they enter accumulated other comprehensive income, subject to amortization policy), and benefit payments reduce the obligation rather than constituting expense.",
      },
    ],
  },
  {
    section: "FAR",
    topicTitle: "Leases (ASC 842): Lessor Accounting & Sale-Leasebacks",
    title: "Sales-Type Lease: Selling Profit and Interest Income",
    scenario: `EquipmentNow, a dealer-lessor, leases equipment to a customer under a four-year sales-type lease commencing January 1, 2026. The equipment's carrying amount on EquipmentNow's books is $80,000 and its fair value (selling price) is $95,000.\u00a0The lease requires four year-end payments of $26,000, the present value of which at the rate implicit in the lease (7 percent) is $95,000, equal to fair value. There is no residual value, no unguaranteed residual, and no initial direct costs. Collectibility is probable and the lease transfers control of the asset. EquipmentNow's controller must record commencement-date accounting and first-year interest income.`,
    tasks: [
      {
        prompt: "Compute selling profit recognized at commencement and the initial net investment in the lease.",
        answer:
          "Selling profit is $95,000 fair value minus the $80,000 carrying amount, or $15,000, recognized at commencement because the lease is sales-type and transfers control. The initial net investment in the lease is the present value of the lease payments, $95,000.",
      },
      {
        prompt: "Compute interest income for the first year and the net investment balance at the end of year one.",
        answer:
          "Interest income is 7 percent of the beginning net investment: $95,000 × 7% = $6,650. After the $26,000 year-end receipt, the net investment balance is $95,000 + $6,650 − $26,000 = $75,650 (subject to rounding of the present value factor).",
      },
      {
        prompt: "Explain why no selling profit is recognized in a direct financing lease, for comparison.",
        answer:
          "In a direct financing lease the present value of payments equals the asset's carrying amount, so there is no dealer selling profit at commencement; the lessor earns only interest over the term. Selling profit arises in sales-type leases precisely because the dealer sells the asset at a price above its carrying amount.",
      },
    ],
  },
  {
    section: "AUD",
    topicTitle: "Compliance Audits, Single Audits (Uniform Guidance), & GAGAS Overview",
    title: "Single Audit Major Program Determination and Reporting Package",
    scenario: `A county government expended $1,350,000 in federal awards during its fiscal year, consisting of three programs: a public health grant under which it expended $900,000, a highway safety cluster expending $300,000, and a smaller education program expending $150,000. The $900,000 program is designated as a Type A program for the audit. The auditor identifies significant deficiencies in internal control over compliance for that program, and the county has not previously had a Single Audit. The fiscal year ended June 30, 2026, and the auditor's reports are dated September 20, 2026. The county's finance director asks what must be audited, reported, and submitted, and by when.`,
    tasks: [
      {
        prompt: "Explain what a Single Audit covers beyond the financial statement audit for this auditee.",
        answer:
          "In addition to auditing the financial statements, the auditor must audit compliance with requirements applicable to each major federal program, report on internal control over compliance, and follow up on prior findings. Because federal expenditures exceed the Single Audit threshold, the county must also prepare a schedule of expenditures of federal awards and a reporting package.",
      },
      {
        prompt: "Describe how major programs are identified for this county.",
        answer:
          "Programs are first divided into Type A and Type B based on expenditure size relative to total federal awards expended; the $900,000 program is Type A. The auditor then assesses risk (including prior audit findings and oversight results) and audits as major programs those Type A programs not qualifying as low risk notwithstanding, plus any Type B programs needed to meet the percentage-of-coverage rule for audited major programs.",
      },
      {
        prompt: "State the submission deadline for the reporting package and how the significant deficiencies are reported.",
        answer:
          "The reporting package and data collection form must be submitted to the Federal Audit Clearinghouse by the earlier of 30 days after receipt of the auditor's reports or nine months after the end of the audit period (here, by March 31, 2027). Significant deficiencies in internal control over compliance for a major program are reported in the auditor's compliance report, summarized in the schedule of findings and questioned costs, and require a corrective action plan from the county.",
      },
    ],
  },
  {
    section: "AUD",
    topicTitle: "Revenue, Expenditure, Inventory/Production, and Cash/Investing Cycles",
    title: "Fictitious Revenue Entries and Cutoff Control Failures",
    scenario: `During fieldwork on a distributor's audit, the engagement team finds that shipping logs show $180,000 of goods shipped on December 31, but invoices for those shipments were entered on January 2. Conversely, invoices totaling $65,000 dated December 29 correspond to goods that were not shipped until January 4. The billing department can both create manual journal entries to revenue and approve credit memos, and the warehouse supervisor can override shipment holds. Management explains that the December 31 shipments were recorded in December because the trucks left the dock before midnight, while the December 29 invoices were entered early because customers requested documents for their year-end cutoffs. Recorded revenue for the year is $12 million, and overall materiality is $240,000.`,
    tasks: [
      {
        prompt: "Analyze the two cutoff items and quantify the revenue misstatement each causes.",
        answer:
          "The December 31 shipments invoiced January 2 understate current-year revenue by $180,000 if title passed on shipment in December. The December 29 invoices for goods shipped January 4 overstate current-year revenue by $65,000. The net understatement is $115,000, but the gross misstatements in opposite directions each matter for cutoff evaluation and possible management bias assessment.",
      },
      {
        prompt: "Identify the control deficiencies that allowed both errors.",
        answer:
          "The billing function lacks segregation between manual journal entry creation and credit memo approval, and the warehouse supervisor can override shipment holds without independent review. There is evidently no effective three-way match among shipping documents, invoices, and recorded revenue, and no cutoff checklist requiring agreement of invoice dates to shipment dates around year-end.",
      },
      {
        prompt: "State the auditor's response, including the materiality evaluation.",
        answer:
          "The auditor must expand cutoff testing around year-end, evaluate whether the pattern indicates intentional earnings management, and assess uncorrected misstatements against materiality of $240,000 both individually and in aggregate, considering qualitative factors such as trend and covenant effects. The control deficiencies must be evaluated for severity and communicated to management and those charged with governance as appropriate.",
      },
    ],
  },
  {
    section: "REG",
    topicTitle: "Depreciation (MACRS, §179, Bonus)",
    title: "First-Year Cost Recovery With Section 179 and Bonus Depreciation",
    scenario: `A sole proprietor places new equipment costing $60,000 in service in 2025. The equipment is 5-year MACRS property. The proprietor elects Section 179 expensing of $20,000 for the property and claims bonus depreciation on the remaining basis; the applicable bonus percentage for 2025 is 40 percent. After Section 179 and bonus, the remaining basis is depreciated under the 200 percent declining-balance method with the half-year convention (first-year MACRS rate 20.00 percent). The proprietor has sufficient taxable income from the business to absorb the deductions. Compute the total first-year cost recovery and its components.`,
    tasks: [
      {
        prompt: "Compute the Section 179 portion and the basis remaining for bonus and MACRS.",
        answer:
          "The Section 179 election expenses $20,000 of the $60,000 cost in year one (subject to dollar and taxable-income limits, which are met here). Remaining basis for further cost recovery is $60,000 − $20,000 = $40,000.",
      },
      {
        prompt: "Compute the bonus depreciation amount and the basis then depreciated under MACRS.",
        answer:
          "Bonus depreciation at 40 percent of the remaining $40,000 basis is $16,000. Basis remaining for regular MACRS is $40,000 − $16,000 = $24,000, depreciated over five years under 200 percent declining balance with the half-year convention.",
      },
      {
        prompt: "Compute first-year MACRS depreciation and total first-year cost recovery.",
        answer:
          "First-year MACRS is 20.00 percent × $24,000 = $4,800. Total first-year recovery is $20,000 Section 179 + $16,000 bonus + $4,800 MACRS = $40,800, with the remaining $19,200 of basis recovered in years two through six under the MACRS schedule.",
      },
    ],
  },
  {
    section: "REG",
    topicTitle: "Corporate Distributions (Earnings & Profits)",
    title: "Dividend, Return of Capital, and Capital Gain Ordering",
    scenario: `A C corporation has current earnings and profits of $45,000 and accumulated earnings and profits of $5,000 for the year. It distributes $70,000 cash to its sole shareholder, whose stock basis before the distribution is $50,000. Later in the same year, after the corporation has no further earnings and profits, it distributes an additional $40,000 cash to the same shareholder. The shareholder asks how each distribution is treated and what the final stock basis is. There are no preferred shares, redemptions, or charitable contributions affecting earnings and profits.`,
    tasks: [
      {
        prompt: "Determine the treatment of the first $70,000 distribution.",
        answer:
          "Distributions are dividends to the extent of earnings and profits: current E&P of $45,000 first, then accumulated E&P of $5,000, for a $50,000 dividend. The remaining $20,000 is a nontaxable return of capital to the extent of stock basis, reducing basis from $50,000 to $30,000.",
      },
      {
        prompt: "Compute the shareholder's stock basis after the first distribution.",
        answer:
          "Basis after the first distribution is $50,000 original basis minus the $20,000 return of capital portion, or $30,000. The $50,000 dividend portion does not reduce basis, because dividend treatment reflects a distribution of earnings rather than a recovery of investment.",
      },
      {
        prompt: "Determine the treatment of the second $40,000 distribution.",
        answer:
          "With no remaining earnings and profits, the second distribution is a return of capital to the extent of the $30,000 remaining basis, reducing basis to zero, and the excess $10,000 is treated as gain from the sale of the stock (capital gain) in the year received.",
      },
    ],
  },
];
