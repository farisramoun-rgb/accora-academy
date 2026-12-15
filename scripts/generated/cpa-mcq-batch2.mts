// Authored CPA MCQs (Muse Ember batch 2: slots 6-8 plus second questions on slots 1-2).
// Inserted via scripts/insert-authored-cpa-questions.mts after validation.
export const MCQ_BATCH_2 = [
  // ---- FAR ---------------------------------------------------------------------------
  {
    section: "FAR",
    topicTitle: "Leases (ASC 842): Lessor Accounting & Sale-Leasebacks",
    stem: "A lessor enters into a sales-type lease with a customer. At commencement, how does the lessor recognize income from the lease?",
    options: [
      "Selling profit at commencement plus interest income over the lease term",
      "Only rental income straight-line over the lease term",
      "Selling profit only at the end of the lease term",
      "No income until the underlying asset is sold to the lessee",
    ],
    correctIndex: 0,
    explanation:
      "In a sales-type lease the lessor effectively sells the asset, so selling profit (sales revenue minus carrying amount) is recognized at commencement and interest income on the net investment is recognized over the term. Straight-line rental income describes operating lease lessor accounting, not sales-type leases.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "FAR",
    topicTitle: "Nonreciprocal Transfers & Nonmonetary Exchanges",
    stem: "Which transaction is a nonreciprocal transfer?",
    options: [
      "A company exchanges equipment with another company to obtain similar productive equipment",
      "A government agency awards a grant to a nonprofit with no commensurate value received in return",
      "Two companies swap inventory of equal fair value",
      "A company sells equipment to a customer for cash",
    ],
    correctIndex: 1,
    explanation:
      "A nonreciprocal transfer occurs when one party gives value without receiving commensurate value directly in return, as with donations, contributions, and grants. Exchanges of similar productive assets and ordinary sales are reciprocal transactions measured at fair value with gain or loss recognition.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "FAR",
    topicTitle: "Modified Accrual vs. Full Accrual Accounting",
    stem: "Under modified accrual accounting for governmental fund revenues, revenue is recognized when it is:",
    options: [
      "Earned and measurable, regardless of when cash is received",
      "Measurable and available to finance current-period expenditures",
      "Collected in cash, even if not yet measurable",
      "Budgeted in the adopted appropriations",
    ],
    correctIndex: 1,
    explanation:
      "Governmental funds recognize revenue when it is both measurable and available, meaning collectible within the current period or soon enough thereafter to pay current liabilities. Earned-but-unavailable amounts are deferred as unavailable revenue rather than recognized, which distinguishes modified accrual from full accrual.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "FAR",
    topicTitle: "Recognition, Measurement, & Valuation Bases",
    stem: "Inventory costing $52 per unit (1,000 units on hand) has a net realizable value of $46 per unit. What write-down is required under lower of cost and net realizable value?",
    options: ["$0", "$4,000", "$6,000", "$46,000"],
    correctIndex: 2,
    explanation:
      "Lower of cost and net realizable value requires carrying inventory at $46 per unit because that is below the $52 cost. The write-down is the $6 per-unit difference multiplied by 1,000 units, or $6,000, recognized as a loss in the current period.",
    difficulty: "EASY",
    problemType: "CALCULATION",
  },
  {
    section: "FAR",
    topicTitle: "Statement of Cash Flows (Indirect Method Focus)",
    stem: "Which of the following is classified as a financing activity in the statement of cash flows?",
    options: [
      "Cash paid to suppliers for inventory",
      "Cash dividends paid to shareholders",
      "Cash collected from customers",
      "Cash paid for equipment",
    ],
    correctIndex: 1,
    explanation:
      "Obtaining and repaying capital from owners and lenders are financing activities, and dividends paid are distributions of capital to owners reported as financing outflows. Collections from customers and payments to suppliers are operating flows, while equipment purchases are investing outflows.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  // ---- AUD ---------------------------------------------------------------------------
  {
    section: "AUD",
    topicTitle: "Revenue, Expenditure, Inventory/Production, and Cash/Investing Cycles",
    stem: "Which control best addresses the risk that billing clerks create fictitious customers to divert receipts?",
    options: [
      "The billing clerk also approves credit memos for the same customers",
      "Segregation between customer setup approval and cash receipt handling, with independent review of new customer additions",
      "Year-end physical inventory observation by the audit team",
      "Reconciliation of the bank account performed by the cashier who receives checks",
    ],
    correctIndex: 1,
    explanation:
      "Fictitious-customer fraud requires collusion-resistant segregation: independent approval of customer setup separated from cash handling, so no one person can create a shell customer and divert its payments undetected. Combining incompatible duties in one person and self-reviewed reconciliations remove exactly the checks that would catch the scheme.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Unmodified (Standard) Opinion",
    stem: "In an unmodified audit opinion, responsibility for the financial statements themselves rests with:",
    options: [
      "The auditor, who prepares the statements as part of the audit",
      "Management, while the auditor expresses an opinion on whether they are fairly presented",
      "Those charged with governance, who draft the disclosures",
      "The predecessor auditor, who audited prior periods",
    ],
    correctIndex: 1,
    explanation:
      "Management is responsible for the financial statements and internal control; the auditor's responsibility is to express an opinion on whether the statements are presented fairly, in all material respects, based on the audit. The opinion section states that conclusion, while the management-responsibility section places preparation squarely with management.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Subsequent Discovery of Facts After Report Date",
    stem: "After the report date but before issuance, the auditor learns of a fact that existed at the report date and would have changed the report had it been known. The auditor should first:",
    options: [
      "Withdraw from the engagement immediately",
      "Discuss the matter with management and those charged with governance and determine whether the statements need revision",
      "Issue an explanatory paragraph without discussing it with management",
      "Wait until the next annual audit to correct it",
    ],
    correctIndex: 1,
    explanation:
      "The auditor discusses the newly discovered fact with management and those charged with governance, determines whether the financial statements require revision, and extends subsequent-events procedures to the new report date if they are amended. Immediate withdrawal and silent deferral to the next year both fail the obligation to address facts existing at the report date.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "SEC & PCAOB Independence Rules",
    stem: "A covered member of the audit team holds a direct financial interest in an SEC audit client through a brokerage account. What is the independence consequence?",
    options: [
      "None, if the holding is below a de minimis dollar amount",
      "Independence is impaired and the interest must be disposed of or the member removed",
      "Independence is impaired only if the holding exceeds 5 percent of the client's shares",
      "No impairment if the client audit committee is informed afterward",
    ],
    correctIndex: 1,
    explanation:
      "A direct financial interest in an audit client by a covered member creates a prohibited financial relationship that impairs independence for SEC engagements regardless of size, because the member shares in the client's financial success. Notification after the fact does not cure the interest, and no percentage threshold makes a direct interest permissible.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "AUD",
    topicTitle: "Engagement Acceptance & Continuance",
    stem: "A prospective client's management refuses to permit communication with the predecessor auditor. The successor auditor should generally:",
    options: [
      "Accept the engagement and note the refusal in the file",
      "Decline the engagement because a scope limitation on acceptance procedures prevents evaluating integrity",
      "Accept only if the fee is prepaid in full",
      "Communicate with the predecessor anyway without client permission",
    ],
    correctIndex: 1,
    explanation:
      "Predecessor communication is a required acceptance procedure for evaluating management integrity and the reasons for the auditor change. A refusal to permit it is a scope limitation that ordinarily prevents acceptance, because the successor cannot obtain essential evidence about integrity. Prepayment does not cure the information gap, and contacting the predecessor without permission breaches confidentiality duties.",
    difficulty: "HARD",
    problemType: "CONCEPTUAL",
  },
  // ---- REG ---------------------------------------------------------------------------
  {
    section: "REG",
    topicTitle: "Corporate Distributions (Earnings & Profits)",
    stem: "A corporation with current earnings and profits of $30,000 distributes $50,000 cash to a shareholder whose stock basis is $80,000. Ignoring accumulated earnings and profits, how is the distribution treated?",
    options: [
      "Entirely a dividend",
      "$30,000 dividend, remaining $20,000 taxed as capital gain",
      "$30,000 dividend, remaining $20,000 return of capital reducing basis",
      "Entirely a return of capital",
    ],
    correctIndex: 2,
    explanation:
      "Distributions are dividends to the extent of current and accumulated earnings and profits, here $30,000. The excess $20,000 is a nontaxable return of capital to the extent of the shareholder's $80,000 stock basis (reducing it to $60,000), with capital gain only after basis is exhausted.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "REG",
    topicTitle: "Partnership Transactions & Related Parties",
    stem: "A partner's outside basis in a partnership interest includes:",
    options: [
      "Only cash capital contributions",
      "The partner's share of partnership liabilities",
      "The partner's distributive share of partnership income only",
      "Guaranteed payments received by the partner",
    ],
    correctIndex: 1,
    explanation:
      "Outside basis starts with money and property contributed and is increased by the partner's share of partnership income and liabilities, and decreased by distributions and losses. A partner's share of partnership debt is treated as a contribution of money to the partner, which is why liability shares are part of basis.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "REG",
    topicTitle: "Negotiable Instruments (Checks & Notes)",
    stem: "To qualify as a holder in due course of a negotiable instrument, a holder must take the instrument:",
    options: [
      "For value, in good faith, and without notice of any claim or defense",
      "Only after maturity of the instrument",
      "With knowledge that it was overdue at transfer",
      "As a gift from the original payee",
    ],
    correctIndex: 0,
    explanation:
      "Holder-in-due-course status requires taking the instrument for value, in good faith, and without notice that it is overdue, dishonored, or subject to a claim or defense, which protects the holder against most personal defenses. Taking with notice or after maturity, or by gift without value, defeats that status.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "REG",
    topicTitle: "CPA Liability to Clients & Third Parties",
    stem: "Common-law fraud liability for an accountant requires proof of:",
    options: [
      "Ordinary negligence in performing the engagement",
      "Breach of contract damages exceeding actual losses",
      "Intent to deceive, or knowledge of falsity, inducing justifiable reliance",
      "Violation of an AICPA ethical ruling",
    ],
    correctIndex: 2,
    explanation:
      "Fraud requires a material misrepresentation made with scienter — knowledge of falsity or intent to deceive — with intent to induce reliance, justifiable reliance, and damages. Ordinary negligence supports a negligence claim but not fraud, and ethics violations alone do not establish the scienter element.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "REG",
    topicTitle: "Filing Status & Dependency Rules",
    stem: "A child can be a qualifying child for dependency purposes only if, among other tests, the child:",
    options: [
      "Is under age 24 and a full-time student, or under age 19",
      "Has gross income below the standard deduction for a single filer",
      "Lived with the taxpayer for more than half the year and is not claimed by another taxpayer",
      "Both the age-or-student test and the residency test are met (answers describing both conditions)",
    ],
    correctIndex: 3,
    explanation:
      "The qualifying child tests are cumulative: relationship, age (under 19, or under 24 if a full-time student), residency for more than half the year, support, and joint-return status must all be met. Gross income limits apply to the separate qualifying relative test, not to qualifying children, which is why relatives and children are tested differently.",
    difficulty: "HARD",
    problemType: "CONCEPTUAL",
  },
  // ---- TCP ---------------------------------------------------------------------------
  {
    section: "TCP",
    topicTitle: "Nonresident Aliens (NRAs)",
    stem: "U.S.-source fixed or determinable annual or periodical (FDAP) income paid to a nonresident alien is generally subject to withholding at what rate, absent a treaty?",
    options: ["15 percent", "21 percent", "30 percent", "37 percent"],
    correctIndex: 2,
    explanation:
      "FDAP income such as dividends, interest, rents, and royalties paid to a nonresident alien is generally withheld at 30 percent, subject to reduction by an applicable tax treaty. The corporate rate and top individual rate answer different taxes, and effectively connected income is instead taxed on a net basis at graduated rates.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "TCP",
    topicTitle: "Involuntary Conversions",
    stem: "A business's warehouse is destroyed by fire and insurance proceeds of $400,000 are received. The business reinvests the proceeds in qualifying replacement property costing $450,000 within the replacement period. The realized gain is $150,000 (proceeds exceeding adjusted basis). How much gain is recognized?",
    options: [
      "$150,000 recognized in full",
      "$0 recognized; the $150,000 gain is deferred into the new property's basis",
      "$50,000, equal to the excess reinvestment over proceeds",
      "$400,000, equal to the insurance proceeds",
    ],
    correctIndex: 1,
    explanation:
      "Under the involuntary conversion rules, gain is recognized only to the extent proceeds are not reinvested in qualifying replacement property within the prescribed period. Because the full $400,000 of proceeds was reinvested (indeed $450,000 was spent), none of the $150,000 realized gain is recognized currently; it is deferred by reducing the basis of the replacement property.",
    difficulty: "MEDIUM",
    problemType: "CALCULATION",
  },
  {
    section: "TCP",
    topicTitle: "IRS Penalties & Preparer Liability",
    stem: "To avoid the preparer penalty for an unreasonable tax return position (Section 6694(a)), the position must generally have:",
    options: [
      "A reasonable basis and be disclosed on the return",
      "Substantial authority or be disclosed with a reasonable basis",
      "A more-likely-than-not probability of success on the merits",
      "Client approval documented in the engagement letter",
    ],
    correctIndex: 1,
    explanation:
      "The Section 6694 unreasonable-position penalty is avoided when the position has substantial authority, or when it has a reasonable basis and is adequately disclosed (or meets the higher standards for tax shelters and reportable transactions). A realistic possibility of success is the older circular standard, and client sign-off does not substitute for the authority/disclosure safe harbors.",
    difficulty: "HARD",
    problemType: "CONCEPTUAL",
  },
  {
    section: "TCP",
    topicTitle: "Alternative Minimum Tax (AMT) – Full Computation",
    stem: "For AMT purposes, the bargain element from exercising an incentive stock option is generally treated as:",
    options: [
      "Excluded from AMTI entirely",
      "An adjustment added to AMTI in the year of exercise",
      "A preference added only when the stock is sold",
      "Eligible for the standard deduction in computing AMTI",
    ],
    correctIndex: 1,
    explanation:
      "The ISO bargain element (market value minus exercise price) is an AMT adjustment included in AMTI in the year of exercise even though it is excluded from regular taxable income. That timing difference is also what creates a minimum tax credit carryforward, since the same return of the adjustment occurs for regular tax purposes at disposition.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "TCP",
    topicTitle: "Executive Compensation Structuring",
    stem: "An individual who was a covered employee of a publicly held corporation in a prior year receives deferred compensation from that corporation after retirement. The Section 162(m) $1 million limit:",
    options: [
      "No longer applies once the individual retires",
      "Applies only while the individual remains an active officer",
      "Continues to apply because covered-employee status persists",
      "Applies only to cash salary, not deferred amounts",
    ],
    correctIndex: 2,
    explanation:
      "Once an individual is a covered employee of a publicly held corporation, that status generally continues for payments from the corporation, including deferred compensation paid after retirement, and the $1 million limit still caps the deduction. Deferral changes timing but not the covered-employee limitation, which is why structuring around retirement does not restore deductibility.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  // ---- ISC ---------------------------------------------------------------------------
  {
    section: "ISC",
    topicTitle: "Incident Response Lifecycle (Plan → Detect → Contain → Recover)",
    stem: "Immediately after a security incident is detected and declared, the next phase of the incident response lifecycle is:",
    options: ["Recovery", "Lessons learned", "Containment", "Eradication"],
    correctIndex: 2,
    explanation:
      "After detection and declaration, responders contain the incident to limit further damage while preserving evidence, then eradicate the root cause before recovery restores normal operations. Lessons learned closes the cycle after recovery, so containment is the immediate next phase.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "SOC 2 Trust Services Criteria (Security, Availability, Integrity, etc.)",
    stem: "In a SOC 2 examination, which trust services category addresses protection against unauthorized access?",
    options: [
      "Availability",
      "Confidentiality",
      "Security (common criteria)",
      "Processing integrity",
    ],
    correctIndex: 2,
    explanation:
      "The Security category (common criteria) covers protection of the system against unauthorized access, including logical access, change management, and risk mitigation controls. Availability addresses operational uptime, confidentiality protects designated information, and processing integrity addresses completeness, accuracy, and validity of processing.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "Exceptions & Management Responses",
    stem: "When a SOC examination identifies control exceptions (deviations), the service organization's report should include:",
    options: [
      "Only the auditor's opinion, with exceptions omitted",
      "A description of each exception and management's response",
      "Legal sanctions against responsible employees",
      "A restatement of all affected financial statements",
    ],
    correctIndex: 1,
    explanation:
      "SOC reports describe exceptions found during testing together with management's response explaining cause, effect, and remediation, so user entities can assess reliance. Exceptions affect the auditor's conclusions about criteria effectiveness; they are not legal penalties or financial statement restatements, and omitting them would misrepresent the examination.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "SDLC (System Development Life Cycle)",
    stem: "The primary purpose of the feasibility study at the start of a system development project is to determine:",
    options: [
      "Whether the proposed system is viable technologically, operationally, and economically",
      "The exact programming language for each module",
      "Which vendor will host the production environment",
      "The detailed test cases for user acceptance testing",
    ],
    correctIndex: 0,
    explanation:
      "Feasibility analysis in the planning phase evaluates technical, operational, and economic viability before committing development resources. Language selection, hosting decisions, and test case design belong to later design and testing phases, so treating feasibility as a detailed design step misplaces its decision purpose.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  {
    section: "ISC",
    topicTitle: "Data Governance (Quality, Integrity, Lifecycle)",
    stem: "Which practice best completes the data lifecycle for records that have reached the end of their retention period?",
    options: [
      "Retaining all records indefinitely in production databases",
      "Secure archival or disposition in accordance with the retention schedule",
      "Allowing business users to delete records ad hoc",
      "Backing up records annually without disposition rules",
    ],
    correctIndex: 1,
    explanation:
      "Lifecycle governance ends with archival or secure disposition once retention expires, balancing legal and business holding requirements against exposure from stale data. Indefinite production retention increases breach surface, ad hoc deletion destroys audit trails, and backups without disposition rules merely postpone the decision.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
  // ---- BAR ---------------------------------------------------------------------------
  {
    section: "BAR",
    topicTitle: "Indirect & Mutual Holdings — Reduced Emphasis",
    stem: "In consolidated financial statements, shares of the parent held by a subsidiary (a mutual or reciprocal holding) are generally presented as:",
    options: [
      "An investment asset of the subsidiary at fair value",
      "Treasury stock, reducing consolidated equity",
      "A receivable from the parent company",
      "Noncontrolling interest in the parent's equity",
    ],
    correctIndex: 1,
    explanation:
      "A subsidiary's holding of its parent's shares is reciprocal and is treated in consolidation like treasury stock: the shares are eliminated against consolidated equity at cost rather than shown as an investment asset, because a consolidated group cannot own itself as an external asset. Presenting them as an investment would overstate both assets and equity.",
    difficulty: "HARD",
    problemType: "CONCEPTUAL",
  },
  {
    section: "BAR",
    topicTitle: "Stock-Based Compensation — Graded Vesting & Options",
    stem: "For an award with graded vesting (different portions vesting in different years), using the accelerated attribution method results in:",
    options: [
      "Equal expense each year over the vesting period",
      "Front-loaded expense, because each tranche is treated as a separate award",
      "No expense until the final tranche vests",
      "Expense recognized only when options are exercised",
    ],
    correctIndex: 1,
    explanation:
      "Accelerated attribution treats each vesting tranche as a separate award with its own requisite service period, so tranches vesting earlier recognize their full cost sooner and total expense is front-loaded. Straight-line attribution spreads cost evenly, which is permitted as a policy election but produces a different pattern than accelerated attribution.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "BAR",
    topicTitle: "Budgetary Accounting & Encumbrances",
    stem: "When a government issues a purchase order for goods to be received next period, the budgetary entry recorded in the governmental fund is:",
    options: [
      "Debit Expenditures, credit Vouchers Payable",
      "Debit Encumbrances, credit Budgetary Fund Balance (Reserve for Encumbrances)",
      "Debit Inventory, credit Accounts Payable",
      "No entry until the goods are received",
    ],
    correctIndex: 1,
    explanation:
      "Issuing a purchase order creates an encumbrance: the budgetary account is debited and the reserve for encumbrances (within fund balance) is credited to reserve appropriations for the commitment. Expenditures and payables are recorded when goods are received, not when the order is placed.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "BAR",
    topicTitle: "Cash Flow Analysis & Quality of Earnings",
    stem: "Persistent operating cash flow materially above net income, driven by large noncash charges and working-capital releases, most likely indicates:",
    options: [
      "Low-quality earnings manufactured through accruals",
      "Conservative, cash-backed earnings whose accruals reverse favorably",
      "Certain fraud in revenue recognition",
      "An error in the indirect-method reconciliation",
    ],
    correctIndex: 1,
    explanation:
      "When operating cash flow persistently exceeds net income because expenses are noncash (depreciation) or working capital is released, earnings are backed by cash and accruals are conservative rather than aggressive. The classic low-quality pattern is the opposite gap — net income exceeding operating cash flow through growing accruals — while a single-period gap alone never proves fraud.",
    difficulty: "MEDIUM",
    problemType: "CONCEPTUAL",
  },
  {
    section: "BAR",
    topicTitle: "Regression Analysis & Forecasting",
    stem: "A regression of maintenance cost on machine hours yields an r-squared of 0.64. How should this be interpreted?",
    options: [
      "64 percent of the variation in machine hours explains maintenance cost",
      "64 percent of the variation in maintenance cost is explained by machine hours",
      "The prediction error is exactly 36 percent for every forecast",
      "The slope coefficient equals 0.64",
    ],
    correctIndex: 1,
    explanation:
      "The coefficient of determination measures the proportion of variance in the dependent variable explained by the independent variable, so machine hours explain 64 percent of maintenance cost variation here. It says nothing directly about slope magnitude or a fixed percentage forecast error for individual predictions.",
    difficulty: "EASY",
    problemType: "CONCEPTUAL",
  },
];
