// Authored CPA MCQs (Muse Ember batch 1). Inserted via
// scripts/insert-authored-cpa-questions.mts after lib/generated-questions validation.
export const MCQ_BATCH_1 = [
  // ---- FAR ---------------------------------------------------------------------------
  {
    section: "FAR",
    topicTitle: "Recognition, Measurement, & Valuation Bases",
    stem: "A company will receive a single payment of $120,000 in exactly three years. Using an 8 percent discount rate (single-sum present value factor 0.79383), what is the present value of this receipt?",
    options: ["$95,260", "104,760", "$120,000", "$84,900"],
    correctIndex: 0,
    explanation:
      "Present value of a single sum is the future amount multiplied by the single-sum factor: $120,000 multiplied by 0.79383 equals $95,260. The remaining $24,740 is interest to be accreted over the three years, so face amount itself and higher amounts that discount too little are incorrect.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "FAR",
    topicTitle: "Statement of Cash Flows (Indirect Method Focus)",
    stem: "Using the indirect method, a company reports net income of $64,000, depreciation expense of $9,000, a loss on sale of equipment of $2,000, an increase in accounts receivable of $5,000, and an increase in accounts payable of $1,500. What is cash flow from operating activities?",
    options: ["$63,500", "$69,500", "$71,500", "$59,500"],
    correctIndex: 2,
    explanation:
      "Start with net income of $64,000, add back noncash depreciation of $9,000 and the $2,000 loss on sale (an investing result removed from operating cash flow), subtract the $5,000 increase in receivables, and add the $1,500 increase in payables. The sum is $71,500, so amounts that omit any adjustment are incorrect.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "FAR",
    topicTitle: "Financial Statements of Employee Benefit Plans",
    stem: "In measuring a defined benefit pension obligation for a participant's benefit plan financial statements, the projected benefit obligation differs from the accumulated benefit obligation because the projected obligation:",
    options: [
      "Reflects estimated future salary increases expected before retirement",
      "Is measured using the plan's funding discount rate only",
      "Excludes benefits attributable to prior service",
      "Is reported only for retired participants",
    ],
    correctIndex: 0,
    explanation:
      "The projected benefit obligation anticipates future pay increases that will raise the ultimate benefit, while the accumulated benefit obligation uses current salary levels. Both include benefits attributed to past service and both apply to active and retired participants, so those descriptions do not distinguish them.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "FAR",
    topicTitle: "PPE: Subsequent Costs, Disposals, & Impairment",
    stem: "A company replaces a major component of a machine (new motor) at a cost of $48,000. The old motor had a carrying amount of $6,000 and no salvage value. The replacement extends the machine's useful life by four years. How should the company account for this?",
    options: [
      "Expense the $48,000 as repairs and keep the old motor on the books",
      "Capitalize $48,000, remove the $6,000 carrying amount of the old motor, and depreciate the new motor over the extended life",
      "Capitalize $48,000 but also keep depreciating the old motor over four years",
      "Expense $48,000 and immediately impair the remaining machine balance",
    ],
    correctIndex: 1,
    explanation:
      "A major component replacement that extends useful life is a capital improvement: capitalize the $48,000 cost, derecognize the $6,000 carrying amount of the replaced motor, and depreciate the new component over its remaining useful life. Expensing misclassifies a betterment, and keeping the old motor double-counts its cost.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "FAR",
    topicTitle: "Postretirement Benefits & Compensated Absences",
    stem: "A company sponsors a retiree health plan. The accumulated postretirement benefit obligation at January 1 is $800,000 and the discount rate is 6 percent. Assuming no benefit payments or amendments, what is the interest cost component for the year?",
    options: ["$48,000", "$800,000", "$75,200", "$0"],
    correctIndex: 0,
    explanation:
      "Interest cost is the increase in the obligation from the passage of time, computed as the discount rate multiplied by the beginning obligation: 6 percent times $800,000 equals $48,000. The full obligation is the liability balance itself, not an annual cost component, and interest cost is recognized even absent payments.",
    difficulty: "EASY",
    problemType: "CALCULATION",
  },
  // ---- AUD ---------------------------------------------------------------------------
  {
    section: "AUD",
    topicTitle: "SEC & PCAOB Independence Rules",
    stem: "Which of the following services is prohibited for an auditor of an SEC registrant because it impairs independence?",
    options: [
      "Tax return preparation services pre-approved by the audit committee",
      "Bookkeeping services that maintain the client's general ledger",
      "Tax consulting on routine compliance matters",
      "Attestation services on internal control effectiveness",
    ],
    correctIndex: 1,
    explanation:
      "Maintaining the general ledger and preparing accounting records place the auditor in a management function and create a self-review threat, so bookkeeping is prohibited for SEC audit clients regardless of pre-approval. Routine tax services and the internal control attestation, by contrast, are permitted when properly pre-approved.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Engagement Acceptance & Continuance",
    stem: "Before accepting a new audit client that dismissed its predecessor auditor, the successor auditor is required to:",
    options: [
      "Review the predecessor's workpapers in full before signing the engagement letter",
      "Communicate with the predecessor regarding management integrity and the reason for the change",
      "Accept only if the predecessor's fees are paid in full by the client",
      "Notify the predecessor's regulators before accepting the engagement",
    ],
    correctIndex: 1,
    explanation:
      "Professional standards require the successor to communicate with the predecessor about matters bearing on acceptance, including management integrity, disagreements over accounting principles, and communications with those charged with governance. The successor does not automatically obtain workpaper access, predecessor fee disputes do not legally bar acceptance, and regulator notification is not the acceptance procedure.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Materiality (Overall, Performance, & Benchmarks)",
    stem: "When calculating overall materiality for a profitable, stable manufacturer, the most appropriate benchmark is generally:",
    options: [
      "Total assets, because assets are the largest account balance",
      "Normalized earnings before tax",
      "Cash and cash equivalents",
      "Total liabilities",
    ],
    correctIndex: 1,
    explanation:
      "For a profitable stable entity, normalized earnings before tax is the benchmark most relevant to users' economic decisions, applied with a percentage (commonly around 5 percent) adjusted for volatility. Asset or liability totals and cash balances are less representative of the performance measures users focus on for this entity.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Deficiency vs. Significant Deficiency vs. Material Weakness",
    stem: "A control deficiency that is less severe than a material weakness but important enough to merit attention by those charged with governance is classified as:",
    options: ["A material weakness", "An ordinary deficiency with no communication requirement", "A significant deficiency", "A scope limitation"],
    correctIndex: 2,
    explanation:
      "A significant deficiency is a deficiency, or combination of deficiencies, less severe than a material weakness yet important enough to merit attention by those charged with governance, and it must be communicated in writing. A material weakness is the more severe category involving a reasonable possibility of material misstatement, while scope limitations restrict the audit itself.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Compliance Audits, Single Audits (Uniform Guidance), & GAGAS Overview",
    stem: "A Single Audit engagement primarily consists of which combination of work?",
    options: [
      "An audit of the financial statements plus audit of compliance for each major federal program",
      "Only an audit of internal control design, with no financial statement audit",
      "A review engagement plus agreed-upon procedures on federal expenditures",
      "An examination of tax compliance for all federal transactions",
    ],
    correctIndex: 0,
    explanation:
      "A Single Audit under the Uniform Guidance combines an audit of the financial statements with an audit of compliance with requirements applicable to each major federal program, plus reporting on internal control over compliance. It is an audit, not a review, and its focus is federal program compliance rather than tax examination.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  // ---- REG ---------------------------------------------------------------------------
  {
    section: "REG",
    topicTitle: "CPA Liability to Clients & Third Parties",
    stem: "A third-party lender that is not in privity with an accounting firm may recover for negligence in most states only if:",
    options: [
      "The firm intended to deceive the lender",
      "The firm knew the work was intended for the lender's reliance for a particular purpose",
      "The lender paid a fee directly to the firm",
      "The firm violated a state registration statute",
    ],
    correctIndex: 1,
    explanation:
      "Under the near-privity doctrine, a known third party intended to benefit from the work may recover for negligence when the accountant knew the reports would be relied on for a particular purpose in a specific transaction. Intent to deceivehallmarks fraud rather than negligence, and direct fee payment is not the test.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "REG",
    topicTitle: "Filing Status & Dependency Rules",
    stem: "An unmarried taxpayer maintains a household that is the principal home of her qualifying relative mother, whom she supports. Which filing status may she generally use?",
    options: ["Single", "Married filing jointly", "Head of household", "Qualifying surviving spouse"],
    correctIndex: 2,
    explanation:
      "Head of household status is available to an unmarried taxpayer who maintains a household that is the principal home of a qualifying relative dependent, among other qualifying persons. Single status would apply without a qualifying person, married filing jointly requires a spouse, and qualifying surviving spouse requires a deceased spouse with a dependent child.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "REG",
    topicTitle: "AGI Calculation Flow & Significance",
    stem: "A taxpayer has an adjusted gross income of $120,000. ignoring any phaseouts, what is the maximum cash charitable contribution deduction (before considering the standard deduction) under the general percentage limit for individuals?",
    options: ["$36,000", "$60,000", "$72,000", "$120,000"],
    correctIndex: 2,
    explanation:
      "Cash contributions to public charities by individuals are generally limited to 60 percent of adjusted gross income contribution base. Sixty percent of $120,000 equals $72,000. Lower percentages apply to certain property contributions and private foundation gifts, and contributions are not deductible up to the full amount of income.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "REG",
    topicTitle: "Tax Rate Structure (Progressive vs. Flat)",
    stem: "A taxpayer's taxable income is $55,000. The rate schedule for this taxpayer is 10 percent on the first $10,000, 20 percent on income from $10,000 to $40,000, and 30 percent above $40,000. What is the tax liability and the effective rate?",
    options: [
      "$16,500 tax; 30.0% effective rate",
      "$11,500 tax; 20.9% effective rate",
      "$9,500 tax; 17.3% effective rate",
      "$13,000 tax; 23.6% effective rate",
    ],
    correctIndex: 1,
    explanation:
      "Apply the graduated rates: 10 percent of $10,000 is $1,000, 20 percent of the next $30,000 is $6,000, and 30 percent of the remaining $15,000 is $4,500, totaling $11,500. Dividing $11,500 by $55,000 of taxable income gives an effective rate of about 20.9 percent, well below the 30 percent marginal rate.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "REG",
    topicTitle: "Depreciation (MACRS, §179, Bonus)",
    stem: "A business places 5-year MACRS property costing $20,000 in service in 2025 and does not elect Section 179 or bonus depreciation. Using the 200 percent declining-balance method with the half-year convention, what is the first-year depreciation?",
    options: ["$2,000", "$4,000", "$6,667", "$1,000"],
    correctIndex: 1,
    explanation:
      "The first-year rate for 5-year property under 200 percent declining balance with the half-year convention is 20.00 percent, so first-year depreciation is 20 percent of the adjusted basis: $20,000 multiplied by 20 percent equals $4,000. Straight-line amounts and full-year convention amounts do not apply to this fact pattern.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  // ---- TCP ---------------------------------------------------------------------------
  {
    section: "TCP",
    topicTitle: "Alternative Minimum Tax (AMT) – Full Computation",
    stem: "A single taxpayer has AMTI of $700,000 for 2024. The exemption is $85,700, reduced by 25 percent of AMTI above $626,350. What is the taxpayer's AMT exemption amount?",
    options: ["$85,700", "$67,288", "$18,413", "$0"],
    correctIndex: 1,
    explanation:
      "The excess of AMTI over the $626,350 threshold is $73,650, and 25 percent of that excess is about $18,413. Subtracting from the full exemption gives $85,700 minus $18,413, or approximately $67,288. The full exemption applies only at or below the threshold, and the exemption is fully phased out only at much higher AMTI levels.",
    difficulty: "HARD",
    problemType: "CALCULATION",
  },
  {
    section: "TCP",
    topicTitle: "Executive Compensation Structuring",
    stem: "A publicly held corporation pays its CEO, a covered employee, a $650,000 salary and a $450,000 bonus for the year. Assuming no other compensation, how much may the corporation deduct for this CEO's compensation?",
    options: ["$1,100,000", "$1,000,000", "$650,000", "$450,000"],
    correctIndex: 1,
    explanation:
      "Section 162(m) limits the deduction for compensation paid to a covered employee of a publicly held corporation to $1,000,000 per year. Total paid here is $1,100,000, so only $1,000,000 is deductible and the remaining $100,000 produces a permanent difference. The former performance-based exception no longer increases the limit.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "TCP",
    topicTitle: "Trust & Estate Income Taxation (Form 1041)",
    stem: "On a fiduciary income tax return, distributable net income (DNI) primarily determines:",
    options: [
      "The amount of income taxed to the fiduciary entity itself",
      "The maximum amount of income taxable to beneficiaries, retaining its character",
      "The trust's exemption from AMT",
      "The generation-skipping transfer tax rate",
    ],
    correctIndex: 1,
    explanation:
      "Distributable net income caps the amount of income passed through and taxable to beneficiaries and preserves the character of that income in their hands. Income retained by the trust is taxed to the fiduciary at compressed rates, while DNI itself is an allocation ceiling rather than an AMT or transfer tax measure.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "TCP",
    topicTitle: "Accumulated Earnings Tax & PHC Tax",
    stem: "A corporation has $300,000 of personal holding company income. It pays qualifying dividends of $100,000 that are eligible for the dividends-paid deduction. At the 20 percent rate on undistributed personal holding company income, what is the personal holding company tax?",
    options: ["$60,000", "$40,000", "$20,000", "$0"],
    correctIndex: 1,
    explanation:
      "Undistributed personal holding company income is $300,000 of PHC income less the $100,000 dividends-paid deduction, or $200,000. Applying the 20 percent rate gives a tax of $40,000. Tax on the full $300,000 would apply only if no qualifying dividends were paid.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "TCP",
    topicTitle: "S-Corp Built-in Gains Tax",
    stem: "An S corporation that converted from a C corporation recognizes a built-in gain of $500,000 during the five-year recognition period. Its taxable income limitation does not reduce the amount subject to tax. At the 21 percent corporate rate, what is the built-in gains tax?",
    options: ["$0", "$50,000", "$105,000", "$185,000"],
    correctIndex: 2,
    explanation:
      "Net recognized built-in gain during the recognition period is taxed to the S corporation at the highest corporate rate of 21 percent. Twenty-one percent of $500,000 equals $105,000. The tax is entity-level only because the gain accrued during C corporation years; equivalent gain recognized after the five-year period would escape the tax entirely.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  // ---- ISC ---------------------------------------------------------------------------
  {
    section: "ISC",
    topicTitle: "SDLC (System Development Life Cycle)",
    stem: "In the system development life cycle, user acceptance testing is performed primarily during which phase, and by whom?",
    options: [
      "Design phase, by the programming team alone",
      "Testing phase, by end users validating against business requirements",
      "Maintenance phase, by external auditors",
      "Feasibility phase, by executive management",
    ],
    correctIndex: 1,
    explanation:
      "User acceptance testing occurs in the testing phase, where end users verify the system meets business requirements in conditions resembling production. Design decisions are made earlier by analysts and programmers, feasibility precedes development, and maintenance follows implementation, so those pairings misplace the activity.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "Data Governance (Quality, Integrity, Lifecycle)",
    stem: "Which practice best evidences effective data governance for master data?",
    options: [
      "A named data owner approves creation standards and reviews quality metrics such as duplicate rates",
      "Developers correct duplicate records whenever invoices fail to generate",
      "All employees may modify any master record and deletions are disabled permanently",
      "Data quality is checked once at initial migration and never again",
    ],
    correctIndex: 0,
    explanation:
      "Effective governance assigns an accountable data owner, defines creation and approval standards, and monitors quality metrics on an ongoing basis. Ad hoc fixes, unrestricted editing, and one-time migration checks provide no sustained ownership or integrity assurance over the data lifecycle.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "Inventory & Payroll System Integration",
    stem: "An interface feeds payroll disbursements from the payroll system into the general ledger. Which control best ensures the interface is complete and accurate?",
    options: [
      "Reconciling record counts and control totals between the payroll system and the ledger",
      "Allowing payroll clerks to post manual journals without review",
      "Backing up the payroll database annually",
      "Restricting the interface program to read-only access by auditors",
    ],
    correctIndex: 0,
    explanation:
      "Completeness and accuracy of an automated interface are evidenced by comparing record counts and control totals (such as gross and net pay sums) transmitted with amounts posted, with exceptions investigated. Manual unreviewed journals, backups, and access restrictions do not prove the transmitted population agrees to the ledger.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "Vulnerability Scanning vs. Penetration Testing",
    stem: "How does penetration testing differ from vulnerability scanning?",
    options: [
      "Scanning simulates real attacks to exploit weaknesses, while scanning tools catalog known vulnerabilities",
      "Scanning requires code review, while penetration testing uses only automated checklists",
      "Both are identical except for report formatting",
      "Penetration testing only checks configuration settings against a benchmark",
    ],
    correctIndex: 0,
    explanation:
      "Vulnerability scanning uses automated tools to identify known weaknesses against a database of issues, while penetration testing simulates adversary techniques to demonstrate exploitability and business impact. Benchmark configuration checks are a separate automated activity, and the two approaches are complementary rather than identical.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "Network Security (Firewalls, VPNs, IDS/IPS)",
    stem: "What is the primary purpose of a virtual private network (VPN) for remote employees?",
    options: [
      "To encrypt traffic over an untrusted network and extend the private network securely",
      "To detect intrusions by matching traffic signatures to known attacks",
      "To filter traffic between network zones based on rules",
      "To authenticate users to a single application portal",
    ],
    correctIndex: 0,
    explanation:
      "A VPN creates an encrypted tunnel over untrusted networks so remote users can access the private network securely. Intrusion detection and prevention systems match traffic against attack patterns, firewalls enforce zone-to-zone rules, and portals single-sign-on applications — related but distinct controls.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  // ---- BAR ---------------------------------------------------------------------------
  {
    section: "BAR",
    topicTitle: "Cash Flow Analysis & Quality of Earnings",
    stem: "A company reports net income of $400,000, operating cash flow of $250,000, and average total assets of $3,000,000. What is its accrual ratio?",
    options: ["1.67%", "5.00%", "8.33%", "13.33%"],
    correctIndex: 1,
    explanation:
      "Total accruals are net income minus operating cash flow: $400,000 minus $250,000 equals $150,000. Dividing by average total assets of $3,000,000 gives a 5.00 percent accrual ratio. Ratios computed against revenue or cash flow itself answer different questions and are not the accrual ratio.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "BAR",
    topicTitle: "Regression Analysis & Forecasting",
    stem: "A cost regression estimates monthly overhead as $5,000 plus $3.25 per machine hour. Machine hours are expected to be 4,000 next month. What is the budgeted overhead?",
    options: ["$13,000", "$18,000", "$21,250", "$8,250"],
    correctIndex: 1,
    explanation:
      "Substitute the expected activity into the cost equation: the $5,000 fixed component plus $3.25 multiplied by 4,000 hours ($13,000 variable) equals $18,000. The variable component alone and totals using other activity levels do not represent the full predicted cost.",
    difficulty: "EASY",
    problemType: "CALCULATION",
  },
  {
    section: "BAR",
    topicTitle: "Service Department Allocations — Direct vs. Step Method",
    stem: "Under the step method, Administration (service department 1) has $100,000 of cost allocated 20 percent to Maintenance (service department 2) and 80 percent directly to operating departments. Maintenance then allocates its own $60,000 cost plus any amount received from Administration to operating departments only. How much does Maintenance allocate to operating departments?",
    options: ["$60,000", "$72,000", "$80,000", "$100,000"],
    correctIndex: 2,
    explanation:
      "Administration allocates $20,000 (20 percent of $100,000) to Maintenance under the step method because Maintenance is recognized as a receiving department at that step. Maintenance therefore allocates its own $60,000 plus the $20,000 received, totaling $80,000, to the operating departments. Ignoring the step-down receipt understates the allocation base.",
    difficulty: "HARD",
    problemType: "CALCULATION",
  },
  {
    section: "BAR",
    topicTitle: "Performance Obligations, Contract Assets/Liabilities, Modifications & Principal vs. Agent",
    stem: "A retailer sells goods it controls before transferring them to the customer, sets the retail price, and bears inventory risk. In accounting for this sale the retailer is:",
    options: [
      "An agent recognizing only the commission earned",
      "A principal recognizing revenue gross",
      "Neither principal nor agent because the goods are tangible",
      "A principal only if it also performs installation services",
    ],
    correctIndex: 1,
    explanation:
      "Control of the specified good before transfer, pricing discretion, and inventory risk are indicators that the retailer is a principal, so revenue is recognized gross for the full consideration. Agent accounting (net of amounts passed to the supplier) applies when the entity arranges for another party to provide the good without controlling it first.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "BAR",
    topicTitle: "Software Development Costs — Internal vs. External",
    stem: "For software to be sold or marketed externally, development costs are capitalized only during which stage?",
    options: [
      "Preliminary project stage, from initial conception",
      "Application development stage after technological feasibility is established, until general release",
      "Postimplementation stage, for training and data conversion",
      "No costs may ever be capitalized for external-use software",
    ],
    correctIndex: 1,
    explanation:
      "External-use software costs are expensed as incurred except between establishment of technological feasibility (a working model or detail program design) and general release to customers, when qualifying costs are capitalized and later amortized. Preliminary-stage and postimplementation costs are expensed as incurred.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
];
