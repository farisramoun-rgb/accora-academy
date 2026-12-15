// Authored CPA TBS cases (Muse Ember batch 1a). Inserted via
// scripts/insert-authored-cpa-questions.mts after lib/generated-questions validation.
export const TBS_BATCH_A = [
  {
    section: "FAR",
    topicTitle: "Recognition, Measurement, & Valuation Bases",
    title: "Present Value Measurements for a Note Receivable and a Lease",
    scenario: `Harborline Distribution, a private company, enters two transactions on January 1, 2026. First, Harborline accepts a $120,000 single-sum note receivable from a customer in exchange for equipment, collectible in full in exactly three years. The note carries no stated interest, and Harborline's incremental borrowing rate for a similar three-year instrument is 8 percent. Second, Harborline leases warehouse equipment, agreeing to pay $25,000 at the end of each year for five years. The rate implicit in the lease is not readily determinable, so Harborline uses its incremental borrowing rate of 8 percent. The present value of an ordinary annuity of $1 for five years at 8 percent is 3.99271, and the present value factor for a single sum in three years at 8 percent is 0.79383. Harborline's controller must measure both instruments initially at present value for the year-end reporting package.`,
    tasks: [
      {
        prompt: "Compute the initial measurement of the note receivable and state the discount that will be accreted as interest revenue.",
        answer:
          "Initial measurement is the present value of the single sum: $120,000 × 0.79383 = $95,260 (rounded). The $24,740 difference between the $120,000 face amount and the $95,260 initial carrying amount is the discount, accreted to interest revenue over the three-year term using the effective interest method.",
      },
      {
        prompt: "Compute the initial lease liability and right-of-use asset for the warehouse equipment lease.",
        answer:
          "The lease is measured at the present value of the lease payments: $25,000 × 3.99271 = $99,818. The lease liability and the right-of-use asset are initially recorded at $99,818 (assuming no initial direct costs, prepayments, or incentives).",
      },
      {
        prompt: "If the appropriate discount rate for the note were 10 percent instead of 8 percent, in what direction and by how much would its initial measurement change?",
        answer:
          "It would decrease. At 10 percent the three-year single-sum factor is 0.75131, giving $120,000 × 0.75131 = $90,157, which is $5,103 lower than the $95,260 measured at 8 percent. A higher discount rate produces a lower present value for a fixed future receipt.",
      },
    ],
  },
  {
    section: "FAR",
    topicTitle: "Statement of Cash Flows (Indirect Method Focus)",
    title: "Indirect Method Operating Cash Flow Reconciliation",
    scenario: `Meridian Components Inc. reports net income of $85,000 for the year ended December 31, 2025. During the year the company recorded depreciation expense of $12,000 and recognized a $4,000 gain on the sale of equipment with a carrying amount of $9,000; the equipment was sold for $13,000 cash. Accounts receivable increased by $6,000 during the year, accounts payable decreased by $3,000, and the warranty liability increased by $2,000. Meridian also purchased new equipment for $30,000 cash and repaid $10,000 of long-term debt principal. The controller is preparing the statement of cash flows using the indirect method and must present operating activities on the first page of the statement.`,
    tasks: [
      {
        prompt: "Compute cash flows from operating activities using the indirect method and list each adjustment.",
        answer:
          "Operating cash flow is $86,000: net income $85,000, plus depreciation $12,000 (noncash), less gain on sale of equipment $4,000 (investing), less increase in accounts receivable $6,000, less decrease in accounts payable $3,000, plus increase in warranty liability $2,000. Total: 85,000 + 12,000 − 4,000 − 6,000 − 3,000 + 2,000 = $86,000.",
      },
      {
        prompt: "Explain why the $4,000 gain is subtracted and where the related $13,000 of proceeds appears in the statement.",
        answer:
          "The gain is included in net income, but the entire $13,000 cash proceeds are an investing inflow, not operating. Subtracting the $4,000 gain removes the investing result from operating cash flow; the full $13,000 proceeds are reporting in investing activities.",
      },
      {
        prompt: "Classify the $30,000 equipment purchase and the $10,000 debt principal repayment.",
        answer:
          "Both are excluded from operating activities: the $30,000 equipment purchase is an investing outflow and the $10,000 repayment of debt principal is a financing outflow. Neither enters the indirect-method reconciliation of net income to operating cash flow.",
      },
    ],
  },
  {
    section: "AUD",
    topicTitle: "SEC & PCAOB Independence Rules",
    title: "Independence Threats in a New SEC Audit Client Relationship",
    scenario: `Brightpath Systems is an SEC registrant whose audit is performed by Caldwell & Rose LLP. During the year, Brightpath's chief financial officer asks the firm to (1) maintain Brightpath's general ledger and prepare its journal entries, (2) design and implement the financial information system that generates the accounting records, and (3) provide internal audit outsourcing for the treasury function. Separately, the engagement partner's spouse holds shares in Brightpath through a retirement account that the spouse manages personally. The firm also provided tax return preparation services to Brightpath during the year, and all audit and non-audit services were pre-approved by Brightpath's audit committee. The engagement quality reviewer has asked for a memo documenting whether the firm remains independent under SEC and PCAOB rules.`,
    tasks: [
      {
        prompt: "Evaluate the bookkeeping and financial information systems services under SEC independence rules.",
        answer:
          "Both are prohibited non-audit services for an SEC audit client. Bookkeeping and preparation of accounting records, and design or implementation of financial information systems, impair independence because the firm would be auditing its own work and functioning as management, regardless of audit committee pre-approval.",
      },
      {
        prompt: "Evaluate the internal audit outsourcing and the spouse's shareholding.",
        answer:
          "Internal audit outsourcing is also a prohibited service for an issuer audit client where the services relate to internal accounting controls or financial systems. The spouse's direct shareholding in Brightpath is a financial interest attributed to the partner, which impairs independence and must be eliminated; the partner must dispose of the interest (or the firm must remove the partner) before the audit period covered by the report.",
      },
      {
        prompt: "State the required conclusion and next steps for the engagement.",
        answer:
          "The firm is not independent and cannot issue the audit report until the impairing relationships and services are terminated. Management services must cease, the financial interest must be disposed of, and the matters must be communicated to the audit committee. Tax return preparation, by contrast, is a permitted non-audit service when pre-approved.",
      },
    ],
  },
  {
    section: "AUD",
    topicTitle: "Engagement Acceptance & Continuance",
    title: "Prospective Client Acceptance After Auditor Change",
    scenario: `Stonebridge Manufacturing, a private company with $40 million in revenue, approaches your firm to replace its current auditor. The predecessor auditor was dismissed two months ago after a disagreement over revenue recognition on long-term contracts. Stonebridge owes the predecessor $60,000 in unpaid fees, and its CFO has asked your firm for a fee quote 30 percent below the predecessor's fee while suggesting that the revenue issue was "just a timing difference." Stonebridge needs audited statements within six weeks for a bank financing. Your firm has no capacity conflict, but the signing partner has never communicated with the predecessor. The firm's acceptance checklist requires documentation of client integrity, predecessor communication, independence, competence, and fee arrangements.`,
    tasks: [
      {
        prompt: "Identify the acceptance procedures that must be completed before accepting this engagement and why the predecessor communication matters here.",
        answer:
          "The firm must communicate with the predecessor auditor (with the client's permission) about management integrity, disagreements over accounting principles or auditing procedures, communications to those charged with governance, and the reason for the change. The revenue-recognition disagreement and dismissal make this communication essential before acceptance; management's refusal to permit it would be a scope limitation on acceptance procedures.",
      },
      {
        prompt: "Evaluate the integrity and fee red flags in this scenario.",
        answer:
          "Red flags include dismissal after an accounting disagreement, unpaid predecessor fees, pressure for a sharply reduced fee, and minimization of the revenue issue. These indicators raise integrity and objectivity concerns and fee-dependence risk, and may indicate management bias toward aggressive reporting to obtain financing.",
      },
      {
        prompt: "State the appropriate acceptance decision framework and documentation required.",
        answer:
          "Acceptance is not automatic: the firm must conclude that management integrity is not in serious doubt, that independence and competence/capacity exist (including the six-week deadline), and that fee arrangements do not impair objectivity. The evaluation, predecessor response (or lack of response), and rationale must be documented before signing the engagement letter; if integrity concerns remain unresolved, the firm should decline.",
      },
    ],
  },
  {
    section: "REG",
    topicTitle: "CPA Liability to Clients & Third Parties",
    title: "Negligence Claim by a Client and a Lender",
    scenario: `Alvarez Tax Advisors prepared a business client's 2023 tax return claiming a research credit that the IRS later disallowed in full, assessing $180,000 of additional tax plus penalties. The client sues Alvarez for professional negligence, alleging the credit position lacked substantial authority and was taken without adequate documentation. Separately, a bank that lent $2 million to the client relied on financial statements prepared by Alvarez; the bank now sues Alvarez for negligent misrepresentation after the client defaults. Alvarez's engagement letter limited the tax engagement to return preparation and stated that Alvarez would not audit supporting documentation. There is no evidence Alvarez intended to deceive anyone, and the workpapers show the credit calculations were performed carelessly. The governing state recognizes near-privity claims by known third-party intended beneficiaries.`,
    tasks: [
      {
        prompt: "Analyze the client's negligence claim, including how the engagement letter affects it.",
        answer:
          "The client, in privity with the firm, may sue for professional negligence for failure to exercise due care. The engagement letter scope limits what Alvarez undertook (no audit of documentation), so liability turns on whether the return preparation itself fell below the standard of care — careless credit computations support breach — but Alvarez is not liable for services outside the agreed scope.",
      },
      {
        prompt: "Analyze the bank's claim under near-privity requirements.",
        answer:
          "A nonclient third party may recover for negligence only if Alvarez knew the statements would be relied on for a particular purpose by a known party (near-privity). If Alvarez knew the bank would receive the statements for the loan decision, the bank can pursue negligent misrepresentation; if the statements were provided without that knowledge, the bank's claim fails for lack of privity.",
      },
      {
        prompt: "Distinguish this fact pattern from fraud liability and state what would have to change.",
        answer:
          "Fraud requires scienter — an intent to deceive or reckless disregard for the truth — which is absent here; the facts support at most negligence. Had Alvarez knowingly fabricated the credit documentation, the firm would face fraud liability, under which third parties need not satisfy near-privity, plus potential criminal and licensing consequences.",
      },
    ],
  },
  {
    section: "REG",
    topicTitle: "Filing Status & Dependency Rules",
    title: "Head of Household and Qualifying Relative Determination",
    scenario: `Daniela Ruiz, unmarried, maintains a household in 2025 for her dependent mother, who lived with her all year. Daniela paid 80 percent of the household's upkeep costs. Her mother is a qualifying relative: her gross income was $4,600 for the year and Daniela provided more than half of her support. Daniela's brother also lived in the household for the full year; he is 26 years old, a full-time graduate student for part of the year, has gross income of $3,900, and Daniela provided more than half of his support. Daniela's adjusted gross income is $92,000. She asks which filing status she may use, how many dependents she may claim, and what dependent-related credits are available.`,
    tasks: [
      {
        prompt: "Determine whether Daniela's mother qualifies as a dependent and under which test.",
        answer:
          "The mother qualifies as a dependent under the qualifying relative test: she lives with Daniela all year, is not a qualifying child of anyone, has gross income of $4,600 below the 2025 threshold of $5,050, and receives more than half her support from Daniela.",
      },
      {
        prompt: "Determine whether the brother qualifies as a dependent and which credit applies to each dependent.",
        answer:
          "The brother, age 26, cannot be a qualifying child (over the age limit), but he qualifies as a dependent under the qualifying relative test on the same gross-income and support facts. Neither dependent generates the child tax credit (both are over 17); each may support the $500 credit for other dependents.",
      },
      {
        prompt: "Determine Daniela's filing status.",
        answer:
          "Daniela may file as head of household because she is unmarried and maintains a household that is the principal home of a qualifying relative dependent (her mother). Head of household status is available through a qualifying relative who lives with the taxpayer, and it generally produces lower tax than single status.",
      },
    ],
  },
];
