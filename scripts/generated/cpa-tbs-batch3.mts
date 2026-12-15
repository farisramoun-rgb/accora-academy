// Authored CPA TBS cases (Muse Ember batch 2a: slots 3-4, FAR/AUD/REG).
// Inserted via scripts/insert-authored-cpa-questions.mts after validation.
export const TBS_BATCH_C = [
  {
    section: "FAR",
    topicTitle: "Financial Statements of Employee Benefit Plans",
    title: "Defined Benefit Plan Net Assets Available for Benefits",
    scenario: `The Harborview Manufacturing Pension Plan is a defined benefit plan whose financial statements are prepared for participants. At December 31, 2025, plan investments measured at fair value total $2,450,000. Employer contributions receivable are $90,000, and benefits payable to participants who have terminated with elected distributions are $35,000. During 2025 the plan received employer contributions of $180,000 and participant contributions of $95,000, earned net investment income of $110,000, paid benefits of $210,000 to retirees, and incurred administrative expenses of $15,000 paid from plan assets. Net assets available for benefits at January 1, 2025 were $2,345,000. The plan administrator must present the statement of changes in net assets available for benefits.`,
    tasks: [
      {
        prompt: "Compute net assets available for benefits at December 31, 2025 and show its components.",
        answer:
          "Net assets available for benefits equals plan assets minus plan liabilities: investments at fair value $2,450,000 plus employer contributions receivable $90,000, minus benefits payable $35,000, equals $2,505,000. Participant-directed and pooled investments are measured at fair value in the plan statements.",
      },
      {
        prompt: "Compute the net increase in net assets available for benefits for 2025, separately identifying additions and deductions.",
        answer:
          "Additions are employer contributions of $180,000, participant contributions of $95,000, and net investment income of $110,000, totaling $385,000. Deductions are benefits paid of $210,000 and administrative expenses of $15,000, totaling $225,000. The net increase is $385,000 minus $225,000 equals $160,000, which reconciles: $2,345,000 beginning plus $160,000 equals the $2,505,000 ending balance.",
      },
      {
        prompt: "Explain why these measurements differ from the amounts the sponsor reports in its own financial statements.",
        answer:
          "Plan statements report net assets available for benefits and changes therein from the plan's perspective for participants, with investments at fair value. The sponsor instead reports its funded status (plan assets at fair value compared with the projected benefit obligation) and net periodic pension cost under the employer accounting standards, so the two measures answer different questions and are not expected to tie directly.",
      },
    ],
  },
  {
    section: "FAR",
    topicTitle: "PPE: Subsequent Costs, Disposals, & Impairment",
    title: "Major Overhaul Capitalization and Component Replacement",
    scenario: `A manufacturer carries a production machine at $132,000 (cost $300,000 less accumulated depreciation of $168,000; no salvage value; remaining life was five years before the overhaul described below). During the year the company spends $75,000 replacing the machine's main motor in a major overhaul that extends the machine's total remaining life to eight years from the overhaul date. The replaced motor had a carrying amount of $12,000 included in the $132,000 machine balance. Routine maintenance of $6,000 was also performed during the year and keeps the machine operating at its originally assessed standard. The controller must determine the machine's carrying amount after the overhaul, the depreciation charge for the next year, and the treatment of the routine maintenance.`,
    tasks: [
      {
        prompt: "Compute the machine's carrying amount immediately after the overhaul.",
        answer:
          "Derecognize the replaced motor: $132,000 carrying amount minus $12,000 old motor equals $120,000. Capitalize the $75,000 overhaul because it extends useful life and replaces a major component. The carrying amount after the overhaul is $120,000 + $75,000 = $195,000.",
      },
      {
        prompt: "Compute annual depreciation for the next year assuming straight-line depreciation over the extended eight-year life with no salvage value.",
        answer:
          "The $195,000 carrying amount (including the new motor) is depreciated over the revised eight-year remaining life: $195,000 ÷ 8 = $24,375 per year. The old motor's $12,000 is removed from the depreciable base and any remaining unamortized balance does not continue to depreciate.",
      },
      {
        prompt: "State how the $6,000 of routine maintenance is treated and why it differs from the overhaul.",
        answer:
          "Routine maintenance that merely maintains operating efficiency at the originally assessed standard is expensed as incurred ($6,000 to repairs expense). Unlike the overhaul, it does not extend useful life or replace a major component, so it provides no future economic benefit beyond the current period and must not be capitalized.",
      },
    ],
  },
  {
    section: "AUD",
    topicTitle: "Materiality (Overall, Performance, & Benchmarks)",
    title: "Materiality Benchmarks for a Volatile Manufacturer",
    scenario: `Your firm is auditing a profitable but cyclical manufacturer with revenue of $80 million, total assets of $60 million, and pretax income that has swung between $1 million and $5 million over the past three years due to commodity prices. Normalized pretax income (excluding a one-time gain and a strike year) is $4.2 million. The audit committee asks how overall materiality, performance materiality, and the clearly trivial threshold were determined, and whether an uncorrected depreciation understatement of $95,000 discovered near the end of fieldwork should force restatement-level action. Prior-year materiality was based on revenue because earnings were near breakeven.`,
    tasks: [
      {
        prompt: "Select the benchmark and compute overall materiality, explaining why it is preferable here.",
        answer:
          "Normalized earnings before tax is the appropriate benchmark for this profitable entity because users focus on earnings trends once one-time items are removed. At a customary 5 percent of normalized pretax income, overall materiality is 5% × $4,200,000 = $210,000. Revenue or asset benchmarks ($800,000 at 1 percent of revenue) would be far less sensitive to the performance measure users actually watch.",
      },
      {
        prompt: "Determine performance materiality and the clearly trivial threshold, stating the rationale.",
        answer:
          "Performance materiality is set below overall materiality to reduce the risk that uncorrected and undetected misstatements aggregate to a material amount; at 60 percent, it is $126,000. The clearly trivial threshold is commonly about 5 percent of overall materiality, or roughly $10,500, below which misstatements are accumulatively inconsequential and need not be recorded on the summary of unadjusted differences.",
      },
      {
        prompt: "Evaluate the $95,000 uncorrected depreciation understatement.",
        answer:
          "Quantitatively, $95,000 is below overall materiality of $210,000 but is about 45 percent of it and approaches performance materiality, so it must be accumulated and evaluated rather than dismissed. The auditor should consider quantitative size relative to materiality, whether it indicates bias or a pattern, and qualitative factors (covenant compliance, earnings trend) before concluding it is immaterial; correction should be requested.",
      },
    ],
  },
  {
    section: "AUD",
    topicTitle: "Deficiency vs. Significant Deficiency vs. Material Weakness",
    title: "Segregation Failure in Purchasing and Payables",
    scenario: `During an integrated audit, you find that one clerk in purchasing can create vendors, approve purchase orders, and release payments, and that independent reconciliations of the vendor master file have not been performed for fourteen months. An unauthorized disbursement of $38,000 to a fictitious vendor was made and went undetected by the control system for nine months, discovered only through a whistleblower tip. Revenue-cycle controls operated effectively, and no misstatement of the financial statements has been identified beyond the $38,000 loss, which management recorded when found. Senior management has not overridden controls, and the audit committee meets quarterly but received no reporting on the purchasing function.`,
    tasks: [
      {
        prompt: "Classify the purchasing control deficiency and justify the severity conclusion.",
        answer:
          "This is at least a significant deficiency and, on these facts, a material weakness: the complete absence of segregation over vendor creation, approval, and payment, combined with fourteen months without reconciliation, creates a reasonable possibility that a material misstatement would not be prevented or detected timely. Severity considers both likelihood and magnitude; the actual fictitious-vendor disbursement demonstrates the deficiency operated in practice.",
      },
      {
        prompt: "Identify the factors that could change the severity conclusion.",
        answer:
          "Severity would be mitigated if effective compensating controls operated at a precise level (for example, a genuinely independent detective review that would catch material errors) and if quarterly audit committee oversight actually functioned over purchasing. Conversely, evidence of management override, fraud by senior management, or ineffective governance would confirm material weakness even if the dollar loss were smaller.",
      },
      {
        prompt: "State the communication and reporting consequences for each classification level.",
        answer:
          "A material weakness must be reported in the auditor's report on internal control over financial reporting (adverse opinion on ICFR) and communicated in writing to management and those charged with governance. A significant deficiency must be communicated in writing to governance but does not by itself preclude an unmodified ICFR opinion. Ordinary deficiencies are communicated to management as appropriate and do not affect either opinion.",
      },
    ],
  },
  {
    section: "REG",
    topicTitle: "AGI Calculation Flow & Significance",
    title: "Adjusted Gross Income Computation With Above-the-Line Adjustments",
    scenario: `An individual taxpayer reports 2025 salary of $145,000, interest income of $2,000, and a net Schedule C profit of $18,000 from a side consulting business. Self-employment tax on the consulting profit is $2,543, of which one-half is deductible. The taxpayer contributes $6,000 to a traditional IRA and pays $4,150 of family health savings account premiums through payroll. No other income or adjustments apply. The taxpayer's CPA must compute adjusted gross income (AGI) and identify two tax benefits whose limits are keyed to AGI.`,
    tasks: [
      {
        prompt: "Compute gross income and adjusted gross income step by step.",
        answer:
          "Gross income is salary $145,000 plus Schedule C profit $18,000 plus interest $2,000, totaling $165,000. Above-the-line adjustments are the deductible half of self-employment tax ($2,543 ÷ 2 = $1,272), the $6,000 traditional IRA contribution, and the $4,150 HSA premiums, totaling $11,422. AGI is $165,000 − $11,422 = $153,578.",
      },
      {
        prompt: "Explain why Schedule C profit appears in gross income rather than as an above-the-line adjustment.",
        answer:
          "Business profit is an inclusion in gross income under the gross income definition; only specified deductions (for example, one-half of self-employment tax, IRA contributions, and HSA premiums) are adjustments to arrive at AGI. Treating the Schedule C profit itself as an adjustment would understate gross income and distort every AGI-based limit downstream.",
      },
      {
        prompt: "Name two AGI-sensitive provisions relevant to this taxpayer and why AGI accuracy matters.",
        answer:
          "The deduction for traditional IRA contributions phases out by modified AGI for taxpayers covered by an employer plan, and the child tax credit and several education and health provisions phase in or out by AGI. Because thresholds are cliffs or phaseout ranges measured from AGI, a computation error changes not only the taxpayer's bracket income but eligibility amounts throughout the return.",
      },
    ],
  },
  {
    section: "REG",
    topicTitle: "Tax Rate Structure (Progressive vs. Flat)",
    title: "Marginal Versus Effective Rates Under a Graduated Schedule",
    scenario: `For 2025, a single taxpayer has taxable income of $86,000 after the standard deduction. The applicable rate schedule is 10 percent on the first $11,925 of taxable income, 12 percent on income between $11,925 and $48,475, and 22 percent on income above $48,475. The taxpayer is deciding whether to accept a $1,000 year-end bonus paid in cash this year or defer it to January. She asks for her current federal tax liability, her marginal and effective rates, and the incremental tax cost of receiving the bonus this year.`,
    tasks: [
      {
        prompt: "Compute the taxpayer's federal income tax liability.",
        answer:
          "Tax is $1,192.50 (10% × $11,925) plus $4,386.00 (12% × $36,550) plus $8,255.50 (22% × $37,525), for a total liability of $13,834.",
      },
      {
        prompt: "State the marginal rate and the effective rate and explain the difference.",
        answer:
          "The marginal rate is 22 percent, the bracket applicable to the last dollar of income and to the next dollar earned. The effective (average) rate is $13,834 ÷ $86,000, or about 16.1 percent, because the lower brackets tax earlier dollars at 10 and 12 percent. Progressive schedules always produce an effective rate below the top marginal rate.",
      },
      {
        prompt: "Compute the incremental tax if the $1,000 bonus is received this year and state the planning implication.",
        answer:
          "The entire $1,000 falls in the 22 percent bracket, so it costs $220 of additional tax this year. Deferring the bonus to January does not change the 22 percent marginal rate if next year's income is similar, so timing matters only if next year's bracket or standard deduction use would differ.",
      },
    ],
  },
];
