// Authored CPA TBS cases (Muse Ember batch 3b: slots 5-6, TCP/ISC/BAR).
// Inserted via scripts/insert-authored-cpa-questions.mts after validation.
export const TBS_BATCH_F = [
  {
    section: "TCP",
    topicTitle: "S-Corp Built-in Gains Tax",
    title: "Recognized Built-In Gain on Post-Conversion Asset Sale",
    scenario: `A corporation elected S status effective January 1, 2022. At conversion, it owned equipment with a fair market value of $900,000 and an adjusted basis of $400,000, a built-in gain of $500,000. The S corporation's taxable income limitation for the year of sale is $600,000. In 2026, still within the five-year built-in gains recognition period, the corporation sells the equipment for $950,000 cash. The sale closes this year, and the corporation has no other built-in gain items. The controller must compute recognized built-in gain, the entity-level built-in gains tax, and how the remaining amount of the sale result passes through to shareholders.`,
    tasks: [
      {
        prompt: "Compute the recognized built-in gain on the sale.",
        answer:
          "Realized gain is $950,000 − $400,000 = $550,000. Recognized built-in gain is the lesser of the realized gain ($550,000) and the built-in gain that existed at conversion ($500,000), or $500,000, subject to the $600,000 taxable income limitation, which does not reduce it here.",
      },
      {
        prompt: "Compute the entity-level built-in gains tax payable by the S corporation.",
        answer:
          "The built-in gains tax is imposed on the S corporation at the highest corporate rate of 21 percent: 21% × $500,000 = $105,000. This entity-level tax applies only because the appreciation accrued during C corporation years and is recognized within the five-year period.",
      },
      {
        prompt: "Explain the treatment of the remaining $50,000 of sale gain.",
        answer:
          "The excess of realized gain over recognized built-in gain ($550,000 − $500,000 = $50,000) is not subject to the entity-level built-in gains tax. It passes through to shareholders as part of the S corporation's normal income items (characterized according to the asset, e.g., Section 1231), increasing shareholder basis accordingly subject to the usual adjustments.",
      },
    ],
  },
  {
    section: "TCP",
    topicTitle: "Nonresident Aliens (NRAs)",
    title: "Withholding on U.S.-Source FDAP Income Paid to a Nonresident Alien",
    scenario: `A U.S. company pays the following amounts during 2025 to a nonresident alien individual who is not engaged in a U.S. trade or business and is resident in a treaty country: cash dividends of $50,000 from a U.S. corporation, interest of $20,000 on a registered U.S. corporate bond (the obligation qualifies as portfolio interest and all reporting requirements are met), and royalties of $10,000 for the use of intellectual property in the United States. The applicable treaty reduces withholding on dividends to 15 percent; it does not change the treatment of the interest or royalties. The company must determine withholding and reporting for each payment.`,
    tasks: [
      {
        prompt: "Compute withholding on the dividends, portfolio interest, and royalties, with reasons.",
        answer:
          "Dividends: 15% treaty rate × $50,000 = $7,500 withheld (the statutory 30% rate is reduced by treaty). Portfolio interest: $0 withheld, because qualifying portfolio interest paid to a foreign person is exempt from the 30% withholding tax when documentation requirements are met. Royalties: 30% × $10,000 = $3,000 withheld, no treaty reduction applying on these facts.",
      },
      {
        prompt: "State the total amount to withhold and remit on these payments.",
        answer:
          "Total withholding is $7,500 + $0 + $3,000 = $10,500, collected by the withholding agent from the payments and remitted with the required deposit and information reporting (Forms 1042/1042-S) for each income type.",
      },
      {
        prompt: "Explain how the result would differ if the income were effectively connected with a U.S. trade or business.",
        answer:
          "Effectively connected income is not subject to the 30% gross-basis withholding; instead it is taxed to the nonresident alien on a net basis at graduated U.S. rates, generally after filing a U.S. return, with withholding acting as a creditable prepayment. FDAP withholding, by contrast, is a flat tax on gross amounts for income not connected with a U.S. business.",
      },
    ],
  },
  {
    section: "ISC",
    topicTitle: "Network Security (Firewalls, VPNs, IDS/IPS)",
    title: "Layered Network Controls After a Perimeter Breach",
    scenario: `A regional bank's external penetration test shows that attackers walked in through a vendor VPN account that was exempt from multifactor authentication, moved laterally because the internal network has no segmentation between the corporate LAN and the core banking VLAN, and exfiltrated data over encrypted web traffic that monitoring tools passed without inspection. The bank's perimeter firewall blocks unsolicited inbound traffic, and an intrusion detection system alerts on known signatures, but nothing blocks sessions inline. The CISO must redesign network controls so that a single compromised credential cannot reach core systems and egress traffic is actually examined.`,
    tasks: [
      {
        prompt: "Specify the access controls that address the vendor VPN and lateral-movement failures.",
        answer:
          "Require phishing-resistant multifactor authentication for all remote and vendor access with no exemptions, and segment the network so the corporate LAN, vendor access zone, and core banking VLAN are separated by internal firewalls with default-deny rules. Least-privilege access through a jump host, with session recording, prevents a compromised vendor credential from reaching core systems directly.",
      },
      {
        prompt: "Explain how intrusion prevention changes the bank's posture versus detection alone.",
        answer:
          "An intrusion detection system only alerts on malicious traffic after it passes, relying on humans to respond. An inline intrusion prevention system sits in the traffic path and can block known-bad sessions and protocol anomalies in real time, converting detection into prevention while retaining alerting for investigation.",
      },
      {
        prompt: "State how encrypted egress exfiltration should be addressed without breaking legitimate encryption.",
        answer:
          "Terminate and inspect outbound web traffic at the perimeter proxy (TLS inspection where lawful and communicated, with certificate pinning exceptions documented), apply data-loss-prevention rules to sensitive data patterns, and alert on anomalous volume or destinations. Combined with egress filtering to an allow-list of destinations, this closes the unmonitored encrypted channel while preserving encryption to the proxy.",
      },
    ],
  },
  {
    section: "ISC",
    topicTitle: "Incident Response Lifecycle (Plan → Detect → Contain → Recover)",
    title: "Ransomware Detected in File Servers at 2 A.M.",
    scenario: `At 2:00 a.m. on a Sunday, monitoring alerts show mass file encryption beginning on three file servers at a midsize manufacturer. By 2:20 a.m., help-desk calls confirm users cannot open documents, and a ransom note is found on a domain controller share. The company has offline, immutable backups from the previous night and cyber insurance with a 24-hour notification requirement. The IT manager convenes the incident response team at 3:00 a.m. Production shipping systems share the same Active Directory domain, and the attackers may have operated undetected for days.`,
    tasks: [
      {
        prompt: "State the containment actions for the first operational period and why they come before eradication.",
        answer:
          "Isolate affected servers and network segments immediately, disable compromised accounts (including service accounts), block attacker infrastructure at the perimeter, and preserve volatile evidence (memory images and logs) before powering anything down. Containment stops ongoing encryption and spread while evidence is still available; eradication before containment would let the attacker operate during remediation.",
      },
      {
        prompt: "Describe eradication and recovery sequencing, including use of the backups.",
        answer:
          "Eradication identifies patient zero and persistence mechanisms, removes malware and compromised credentials, and patches the entry vector before any restore. Recovery then rebuilds from the verified immutable backups (tested offline first), restores in stages with monitoring, and resets credentials domain-wide, because restoring onto a still-compromised network reinfects clean systems.",
      },
      {
        prompt: "List the closing obligations when the incident ends.",
        answer:
          "Notify the cyber insurer within the policy window, preserve evidence for legal and law-enforcement decisions, assess notification duties if personal data was accessed, and complete lessons learned: how detection took until encryption began, which alerts were missed during dwell time, and corrective actions with owners and dates fed back into the response plan.",
      },
    ],
  },
  {
    section: "BAR",
    topicTitle: "Software Development Costs — Internal vs. External",
    title: "Capitalization Window for Software to Be Sold Externally",
    scenario: `A software company is developing a new product to be sold to customers. Costs incurred are: preliminary project stage activities (conceptual formulation and vendor selection) of $120,000 before March 1; application development costs of $380,000 incurred from March 1, when technological feasibility was established by a working model, through September 1, when the product was ready for general release; and postimplementation costs of $90,000 for training and data conversion after release. The capitalized-software amortization policy uses the greater of the straight-line method over the product's three-year economic life or the revenue-ratio method. First-year revenue from the product is $300,000 out of total expected revenue of $1,800,000 over its life.`,
    tasks: [
      {
        prompt: "Determine the amount capitalized as software development costs.",
        answer:
          "Only application development costs incurred after technological feasibility is established and before general release are capitalized: $380,000. The $120,000 preliminary-stage costs and the $90,000 postimplementation training and conversion costs are expensed as incurred.",
      },
      {
        prompt: "Compute first-year amortization under the greater-of test.",
        answer:
          "Straight-line amortization is $380,000 ÷ 3 years = $126,667 per year. Revenue-ratio amortization is $380,000 × ($300,000 ÷ $1,800,000) = $63,333. The greater amount, $126,667, is recorded for the first year, leaving a carrying amount of $253,333.",
      },
      {
        prompt: "Explain why the feasibility date controls capitalization for external-use software.",
        answer:
          "Before technological feasibility, the project's success is uncertain, so costs do not yet represent a probable future economic benefit that can be measured reliably. Once a working model proves the product can be completed, subsequent development costs meet the asset recognition criteria for external-use software until the product is ready for general release.",
      },
    ],
  },
  {
    section: "BAR",
    topicTitle: "Indirect & Mutual Holdings — Reduced Emphasis",
    title: "Parent Shares Held by a Subsidiary in Consolidation",
    scenario: `ParentCo owns 80 percent of SubCo. SubCo's equity at year-end is $2,000,000, which includes $250,000 of ParentCo voting shares that SubCo purchased on the open market two years ago for a total cost of $250,000; the shares' current market value is $310,000. ParentCo's consolidated balance sheet currently shows SubCo's investment in ParentCo shares inside consolidated assets at market value, and noncontrolling interest has been computed at 20 percent of SubCo's $2,000,000 reported equity. The controller must correct the presentation and the noncontrolling interest computation for the consolidated statements.`,
    tasks: [
      {
        prompt: "State the correct consolidated presentation of SubCo's holding of ParentCo shares.",
        answer:
          "Reciprocal (mutual) holdings of parent shares by a subsidiary are presented in consolidation as treasury stock at cost, reducing consolidated equity by $250,000. They are not an investment asset of the group at $310,000 market value, because a consolidated entity cannot report an asset representing ownership in itself.",
      },
      {
        prompt: "Compute noncontrolling interest correctly and explain the adjustment.",
        answer:
          "SubCo's equity for noncontrolling interest purposes excludes the ParentCo shares it holds: $2,000,000 minus the $250,000 treasury-stock carrying amount equals $1,750,000. Noncontrolling interest is 20 percent × $1,750,000 = $350,000, not 20 percent of the unadjusted $2,000,000.",
      },
      {
        prompt: "Describe the elimination effect on consolidated equity in total.",
        answer:
          "Consolidated equity is reduced by the $250,000 cost of the reciprocal holding presented as treasury stock; the $60,000 excess of market value over cost is never recognized, because gains on an entity's own shares are not recognized. Together with the corrected noncontrolling interest, total consolidated equity reflects only claims of outside investors in the group.",
      },
    ],
  },
];
