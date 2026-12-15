// Authored CPA TBS cases (Muse Ember batch 2b: slots 3-4, TCP/ISC/BAR).
// Inserted via scripts/insert-authored-cpa-questions.mts after validation.
export const TBS_BATCH_D = [
  {
    section: "TCP",
    topicTitle: "Trust & Estate Income Taxation (Form 1041)",
    title: "DNI Allocation to a Beneficiary of a Complex Trust",
    scenario: `A complex trust has distributable net income (DNI) of $36,000 for the year, consisting of $31,000 of taxable dividends and $5,000 of tax-exempt interest. The trust is required to distribute $18,000 of income currently to its sole income beneficiary, and it retains the remaining income. The trustee also allocates $2,000 of fiduciary accounting fees against taxable income in computing DNI, and the trust agreement requires distributions to be made pro rata across income classes. The beneficiary's CPA must determine how much income the beneficiary includes, its character, and how much income remains taxable to the trust.`,
    tasks: [
      {
        prompt: "Compute the amount of DNI the beneficiary includes in income.",
        answer:
          "The beneficiary includes the lesser of the amount required to be distributed ($18,000) and DNI ($36,000), or $18,000. DNI caps the pass-through amount; the trust cannot shift more income to the beneficiary than DNI allows, and the remaining $18,000 of DNI is generally retained and taxed to the trust.",
      },
      {
        prompt: "Determine the character of the beneficiary's inclusion.",
        answer:
          "Character is preserved pro rata: $18,000 × ($31,000 ÷ $36,000) = $15,500 is taxable dividends, and $18,000 × ($5,000 ÷ $36,000) = $2,500 is tax-exempt interest. The beneficiary therefore includes $15,500 of taxable dividend income and excludes the $2,500 tax-exempt portion.",
      },
      {
        prompt: "Explain the rate consequence of the income retained by the trust.",
        answer:
          "Retained income is taxed to the trust at compressed fiduciary brackets, reaching the top 37 percent rate at roughly $15,650 of taxable income (2025), far below individual thresholds. This compression makes distributing income to lower-bracket beneficiaries valuable, but DNI limits how much income can be shifted out of the trust each year.",
      },
    ],
  },
  {
    section: "TCP",
    topicTitle: "Accumulated Earnings Tax & PHC Tax",
    title: "Personal Holding Company Tax Computation and Accumulated Earnings Exposure",
    scenario: `Holdings Corporation is closely held with five individual shareholders. For 2025 it reports personal holding company income of $260,000 (dividends, interest, and rents from passive investments) and allocable deductions of $60,000, for net personal holding company income of $200,000. The corporation paid qualifying dividends of $80,000 during the year. Separately, the corporation has accumulated earnings and profits of $1,800,000. Management has documented reasonable business needs (a planned warehouse expansion and a litigated claim reserve) totaling $900,000, but no documentation supports retaining the remaining $900,000, which management concedes was accumulated partly to defer shareholder tax on dividends. Accumulated earnings generated in prior years are unaffected by the current-year personal holding company computation.`,
    tasks: [
      {
        prompt: "Compute the personal holding company tax for 2025.",
        answer:
          "Undistributed personal holding company income is $200,000 of net PHC income minus the $80,000 dividends-paid deduction, or $120,000. At the 20 percent rate, the personal holding company tax is $24,000. Paying the qualifying dividends reduced the tax base dollar for dollar.",
      },
      {
        prompt: "Analyze the accumulated earnings tax exposure on the $1,800,000 balance.",
        answer:
          "The accumulated earnings tax applies at 20 percent only to accumulated earnings and profits beyond the reasonable needs of the business. Documentation supports $900,000 of the balance (expansion and claim reserve); the remaining $900,000 accumulated to defer shareholder-level tax is exposed, indicating an accumulated earnings tax of up to $180,000 (20% × $900,000) unless the corporation establishes another reasonable need or pays dividends.",
      },
      {
        prompt: "State how the two penalty taxes interact and what planning action reduces both exposures.",
        answer:
          "They are alternative regimes: a corporation subject to the personal holding company tax is generally not also subject to the accumulated earnings tax for the same year, and the PHC tax computation already credits dividends paid. Paying additional qualifying dividends reduces undistributed PHC income and simultaneously reduces accumulated earnings, which is the single action that mitigates both exposures.",
      },
    ],
  },
  {
    section: "ISC",
    topicTitle: "Inventory & Payroll System Integration",
    title: "Interface Reconciliation Failures Between Subsystems and the General Ledger",
    scenario: `A distributor's inventory system transmits receipts and issues to the general ledger through a nightly interface, and its payroll system transmits net pay registers to the general ledger weekly. Over the past quarter, inventory relief postings lagged receipts by one day, leaving a growing balance in the inventory clearing account, and duplicate pay records for fourteen employees were transmitted twice after a payroll rerun, overstating wages expense and payroll liabilities. No record-count or control-total reconciliation is performed on either interface; differences are investigated only when a clerk notices an out-of-balance suspense account. The controller asks for the interface controls that should exist and the remediation steps required.`,
    tasks: [
      {
        prompt: "Specify the completeness and accuracy controls required on each interface.",
        answer:
          "Each interface should transmit record counts and control totals (quantities and amounts for inventory; gross-to-net pay totals for payroll), which the receiving system reperforms before posting. Sequence and hash-total checks, duplicate-record edit checks, and rejection of out-of-sequence reruns prevent both omissions and duplicates.",
      },
      {
        prompt: "Explain the accounting consequence of the one-day inventory lag and the duplicate payroll transmission.",
        answer:
          "The lag leaves goods received unrelieved in clearing while the related liability is recorded, understating inventory expense recognition timing and leaving a stale clearing balance that can mask errors indefinitely. Duplicate payroll transmissions overstate wages expense and accrued payroll liabilities and would overpay employees if the duplicate register drove disbursement.",
      },
      {
        prompt: "List the remediation and evidence requirements for each interface.",
        answer:
          "Management should clear and age the suspense/clearing accounts, reverse duplicate payroll postings and confirm no duplicate disbursements occurred, and implement daily subledger-to-ledger reconciliations signed off by someone independent of operations. Evidence includes interface control reports, reconciliation sign-offs, exception logs showing disposition, and rerun protections in the job scheduler.",
      },
    ],
  },
  {
    section: "ISC",
    topicTitle: "Vulnerability Scanning vs. Penetration Testing",
    title: "Clean Scans but Successful Penetration Test",
    scenario: `A financial services firm runs weekly automated vulnerability scans across its external attack surface; the last four quarters reported no critical findings. A newly engaged penetration testing firm, operating under written authorization and rules of engagement, then simulated an attacker: it phished an employee's credentials, chained them through an unpatched VPN appliance to reach the internal network, and escalated privileges to a domain administrator using a misconfigured service account. No ransomware or data changes were made, and all activity was logged. The CISO asks why the scanning program missed this path and how the security testing program should change.`,
    tasks: [
      {
        prompt: "Explain why vulnerability scanning did not detect this attack path.",
        answer:
          "Scanners identify known vulnerabilities by matching banners and signatures against vulnerability databases; they do not chain weaknesses, simulate credential theft, or test business-logic and configuration flaws end to end. The unpatched appliance should have been flagged if in scope, but credential misuse, privilege escalation paths, and human-factor entry points are outside scanner capability.",
      },
      {
        prompt: "State how penetration testing differs in scope, authorization, and objective.",
        answer:
          "Penetration testing is an authorized, human-led simulation of real adversary behavior performed under defined rules of engagement that specify target systems, allowed techniques, hours, and stop conditions. Its objective is demonstrating exploitability and business impact (for example, domain administrator access), not merely cataloging weaknesses, and findings are validated by attempted exploitation.",
      },
      {
        prompt: "Recommend program changes, including validation of remediation.",
        answer:
          "Management should keep routine scanning for coverage and trending, add periodic penetration tests (at least annually and after major changes), patch and harden the VPN appliance, enforce phishing-resistant multifactor authentication, constrain service accounts, and then retest the same attack path to confirm remediation. Scan reports alone should never be represented as proof that exploitation is impossible.",
      },
    ],
  },
  {
    section: "BAR",
    topicTitle: "Service Department Allocations — Direct vs. Step Method",
    title: "Step-Down Allocation of Administration and Maintenance Costs",
    scenario: `A manufacturer allocates support department costs to two operating departments, X and Y. Administration costs are $120,000 and are allocated first under the step method: 10 percent to Maintenance (the other service department), 60 percent to X, and 30 percent to Y, based on headcount. Maintenance has its own costs of $70,000 and allocates its total accumulated cost to the operating departments based on machine hours: 40 percent to X and 60 percent to Y. Administration provides no service to itself, and Maintenance provides no service back to Administration. The controller must compute each operating department's fully allocated support cost under the step method.`,
    tasks: [
      {
        prompt: "Allocate Administration's cost under the step method and state Maintenance's accumulated cost pool.",
        answer:
          "Administration allocates $12,000 (10% × $120,000) to Maintenance, $72,000 (60%) to X, and $36,000 (30%) to Y. Maintenance's pool becomes its own $70,000 plus the $12,000 received from Administration, totaling $82,000 to allocate to operating departments.",
      },
      {
        prompt: "Compute the total support cost assigned to departments X and Y.",
        answer:
          "Maintenance allocates $32,800 to X (40% × $82,000) and $49,200 to Y (60% × $82,000). Totals: X receives $72,000 + $32,800 = $104,800; Y receives $36,000 + $49,200 = $85,200. The $190,000 combined total agrees to the $120,000 plus $70,000 of service department costs.",
      },
      {
        prompt: "Contrast this with the direct method result for department X and explain the difference.",
        answer:
          "Under the direct method, Administration's $120,000 would be allocated only to operating departments (60/(60+30) to X = $80,000) and Maintenance's $70,000 likewise disregarding the Administration-to-Maintenance service, changing X's total. The step method is more accurate when service departments consume each other's services, because it recognizes the $12,000 of Administration effort consumed by Maintenance before Maintenance allocations are made.",
      },
    ],
  },
  {
    section: "BAR",
    topicTitle: "Performance Obligations, Contract Assets/Liabilities, Modifications & Principal vs. Agent",
    title: "Principal-Versus-Agent and Contract Modification Analysis",
    scenario: `NovaMart operates two sales channels. In its own stores, NovaMart buys appliances from manufacturers, holds them in inventory, sets retail prices, and bears the risk of unsold merchandise; annual sales through this channel are $500,000 with related cost of goods sold of $380,000. Online, NovaMart lists third-party sellers' products: the sellers hold inventory, set their own prices, and ship directly to customers, while NovaMart earns a 12 percent commission on $200,000 of marketplace sales and never controls the goods before transfer. Separately, NovaMart has a $900,000 fixed-price contract to deliver equipment over three years; at the start of year two, the customer agrees to add distinct equipment for an additional $150,000 priced at its standalone selling price.`,
    tasks: [
      {
        prompt: "Determine gross versus net revenue for each channel and compute the amounts.",
        answer:
          "The store channel is principal activity: NovaMart controls the appliances before transfer, bears inventory risk, and sets prices, so revenue is reported gross at $500,000 with $380,000 of cost of goods sold. The marketplace is agent activity: NovaMart never controls the goods, so revenue is the net commission of 12% × $200,000 = $24,000.",
      },
      {
        prompt: "Evaluate the year-two contract addition and state its accounting treatment.",
        answer:
          "The added equipment is distinct from the equipment remaining under the original contract, and the $150,000 additional price reflects its standalone selling price. The conditions for prospective accounting are met: the remaining goods are distinct and the price increase reflects standalone selling price, so the modification is accounted for as a separate contract going forward with no cumulative catch-up adjustment to revenue already recognized.",
      },
      {
        prompt: "Explain what would change if NovaMart controlled marketplace goods before transfer.",
        answer:
          "Control before transfer (for example, taking title and inventory risk, or directing the use of the goods) would make NovaMart the principal for those sales even in the online channel. Revenue would then be reported gross at the full $200,000 customer price with the amount payable to sellers as cost, rather than netting to the $24,000 commission.",
      },
    ],
  },
];
