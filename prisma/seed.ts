import { PrismaClient, Prisma } from "@prisma/client";
import { hash } from "bcryptjs";
import { DEFAULT_HOME_SECTIONS } from "@/constants/landing";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create test users
  const adminPassword = await hash("Admin@123", 10);
  const editorPassword = await hash("Editor@123", 10);
  const supportPassword = await hash("Support@123", 10);
  const userPassword = await hash("User@123", 10);

  const admin = await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      email: "admin@example.com",
      name: "Admin User",
      password: adminPassword,
      role: "ADMIN",
      emailVerified: new Date(),
    },
  });

  const editor = await prisma.user.upsert({
    where: { email: "editor@example.com" },
    update: {},
    create: {
      email: "editor@example.com",
      name: "Editor User",
      password: editorPassword,
      role: "EDITOR",
      emailVerified: new Date(),
    },
  });

  const support = await prisma.user.upsert({
    where: { email: "support@example.com" },
    update: {},
    create: {
      email: "support@example.com",
      name: "Support Agent",
      password: supportPassword,
      role: "SUPPORT",
      emailVerified: new Date(),
    },
  });

  const student = await prisma.user.upsert({
    where: { email: "user@example.com" },
    update: {},
    create: {
      email: "user@example.com",
      name: "Student User",
      password: userPassword,
      role: "USER",
      emailVerified: new Date(),
    },
  });

  console.log("✓ Created test accounts:");
  console.log(`  Admin: ${admin.email} / Admin@123`);
  console.log(`  Editor: ${editor.email} / Editor@123`);
  console.log(`  Support: ${support.email} / Support@123`);
  console.log(`  User: ${student.email} / User@123`);

  // Create certifications
  const certifications = await Promise.all([
    prisma.certification.create({
      data: {
        name: "CPA",
        slug: "cpa",
        description: "Certified Public Accountant",
        icon: "Award",
        color: "#6366f1",
      },
    }),
    prisma.certification.create({
      data: {
        name: "CMA",
        slug: "cma",
        description: "Certified Management Accountant",
        icon: "TrendingUp",
        color: "#8b5cf6",
      },
    }),
    prisma.certification.create({
      data: {
        name: "ACCA",
        slug: "acca",
        description: "Association of Chartered Certified Accountants",
        icon: "Globe",
        color: "#06b6d4",
      },
    }),
  ]);

  // Create the default book for CPA
  const cpaBook = await prisma.book.upsert({
    where: { certificationId_slug: { certificationId: certifications[0].id, slug: "book-1" } },
    update: {},
    create: {
      certificationId: certifications[0].id,
      title: "Book 1",
      slug: "book-1",
      description: null,
      order: 1,
      isPublished: true,
    },
  });

  // Create chapters for CPA
  const chapters = await Promise.all([
    prisma.chapter.create({
      data: {
        certificationId: certifications[0].id,
        bookId: cpaBook.id,
        title: "Financial Accounting and Reporting (FAR)",
        slug: "far",
        description: "Financial accounting standards, reporting, and analysis",
        order: 1,
        isPublished: true,
      },
    }),
    prisma.chapter.create({
      data: {
        certificationId: certifications[0].id,
        bookId: cpaBook.id,
        title: "Auditing and Attestation (AUD)",
        slug: "aud",
        description: "Auditing procedures, standards, and professional responsibilities",
        order: 2,
        isPublished: true,
      },
    }),
    prisma.chapter.create({
      data: {
        certificationId: certifications[0].id,
        bookId: cpaBook.id,
        title: "Regulation (REG)",
        slug: "reg",
        description: "Taxation, business law, and ethics",
        order: 3,
        isPublished: true,
      },
    }),
  ]);

  // Create topics for FAR
  const topics = await Promise.all([
    prisma.topic.create({
      data: {
        chapterId: chapters[0].id,
        title: "Conceptual Framework",
        slug: "conceptual-framework",
        content: "The conceptual framework for financial reporting establishes the objectives and concepts for financial reporting. It provides the basis for developing accounting standards.",
        order: 1,
        isPublished: true,
      },
    }),
    prisma.topic.create({
      data: {
        chapterId: chapters[0].id,
        title: "Revenue Recognition",
        slug: "revenue-recognition",
        content: "Revenue recognition is the process of recording revenue when it is earned. Under ASC 606, revenue is recognized when control of goods or services transfers to the customer.",
        order: 2,
        isPublished: true,
        richContent: {
          objective:
            "Identify the 5-step model of revenue recognition and apply it to different scenarios.",
          examWeight: "HIGH",
          learningTimeMinutes: 18,
          questionsRange: "3-5",
          tbsChance: "HIGH",
          sectionTitle: "Why Revenue Recognition Matters",
          sectionBody:
            "Revenue is the lifeblood of any business. It shows how well a company is performing and drives key decisions for investors, lenders, and management.\n\nBut not all cash received is revenue. The timing of recognizing revenue is critical to ensure financial statements are accurate and comparable.",
          analogy:
            "Think of revenue recognition like baking a cake. You need to follow each step in order. If you skip a step, the cake (financials) won't turn out right.",
          cpaInsight:
            "The 5-step model is tested frequently in MCQs and TBS. Master the steps and you'll see the pattern in every question.",
          commonMistake:
            'Students often confuse "delivery" with "control transfer". Delivery is not enough — control must pass.',
          examInsight:
            "Expect 2-3 MCQs & 1 TBS on this topic in the actual exam. High probability!",
          quickCheck: [
            {
              question:
                "Under ASC 606, revenue should be recognized when:",
              options: [
                "Cash is received from the customer",
                "The contract is signed",
                "Control of goods or services transfers to the customer",
                "The invoice is issued",
              ],
              correctIndex: 2,
              explanation:
                "ASC 606 recognizes revenue when control — not just risk or possession — transfers to the customer.",
            },
            {
              question: "How many steps are in the ASC 606 revenue recognition model?",
              options: ["3", "4", "5", "6"],
              correctIndex: 2,
              explanation:
                "The 5-step model: identify the contract, identify performance obligations, determine the transaction price, allocate the price, and recognize revenue.",
            },
            {
              question:
                "A company delivers goods but the customer hasn't yet accepted them per the contract terms. Has control transferred?",
              options: [
                "Yes, delivery alone is sufficient",
                "Not necessarily — control depends on the specific transfer criteria in the contract",
                "Only if payment has been received",
                "Only at year-end",
              ],
              correctIndex: 1,
              explanation:
                "Control transfer depends on indicators like risk of loss, legal title, and acceptance — not delivery alone.",
            },
          ],
        },
      },
    }),
    prisma.topic.create({
      data: {
        chapterId: chapters[0].id,
        title: "Leases",
        slug: "leases",
        content: "Lease accounting involves recording the rights and obligations of lessees and lessors under lease agreements. ASC 842 requires most leases to be recognized on the balance sheet.",
        order: 3,
        isPublished: true,
      },
    }),
  ]);

  // Create lessons
  await Promise.all([
    prisma.lesson.create({
      data: {
        topicId: topics[0].id,
        title: "Introduction to the Conceptual Framework",
        content: "The conceptual framework is a set of interrelated objectives and fundamentals that are expected to lead to consistent standards. It serves as a guide to standard-setters and preparers of financial statements.",
        type: "TEXT",
        order: 1,
        duration: 600,
      },
    }),
    prisma.lesson.create({
      data: {
        topicId: topics[1].id,
        title: "ASC 606: Five-Step Model",
        content: "The five-step model for revenue recognition: 1) Identify the contract, 2) Identify performance obligations, 3) Determine the transaction price, 4) Allocate the transaction price, 5) Recognize revenue when performance obligations are satisfied.",
        type: "TEXT",
        order: 1,
        duration: 900,
      },
    }),
    prisma.lesson.create({
      data: {
        topicId: topics[2].id,
        title: "Operating vs Finance Leases",
        content: "Operating leases provide the right to use an asset without transferring ownership. Finance leases transfer substantially all risks and benefits of ownership.",
        type: "TEXT",
        order: 1,
        duration: 720,
      },
    }),
  ]);

  // Pricing plans (mirrors the hardcoded lib/stripe.ts PLANS)
  await prisma.pricingPlan.upsert({
    where: { planKey: "FREE" },
    update: {},
    create: {
      planKey: "FREE",
      name: "Free",
      description: "Try one section before you commit. No credit card, no time limit.",
      priceMonthly: 0,
      priceYearly: 0,
      features: ["1 section preview (first 5 topics)", "1 sample mock exam, no retakes", "English content only", "Basic practice questions"],
      isActive: true,
      isPopular: false,
      sortOrder: 0,
    },
  });

  await prisma.pricingPlan.upsert({
    where: { planKey: "STARTER" },
    update: {},
    create: {
      planKey: "STARTER",
      name: "Starter",
      description: "One full section, unlocked.",
      priceMonthly: 3900,
      priceYearly: 39000,
      features: ["1 section only (e.g. CPA FAR)", "Full section content", "English content only", "Basic practice questions", "Progress tracking"],
      isActive: true,
      isPopular: false,
      sortOrder: 1,
    },
  });

  await prisma.pricingPlan.upsert({
    where: { planKey: "PRO" },
    update: {},
    create: {
      planKey: "PRO",
      name: "Pro",
      description: "One full certification, fully unlocked. Everything you need to pass your next exam.",
      priceMonthly: 7900,
      priceYearly: 79000,
      features: ["1 full certification (all sections)", "Unlimited AI tutor", "Unlimited mock exams", "Custom quiz builder & problem review", "Predicted pass probability", "English content only"],
      isActive: true,
      isPopular: false,
      sortOrder: 2,
    },
  });

  await prisma.pricingPlan.upsert({
    where: { planKey: "ELITE" },
    update: {},
    create: {
      planKey: "ELITE",
      name: "Elite",
      description: "Any 3 certifications, full AI suite, English + Arabic content.",
      priceMonthly: 12900,
      priceYearly: 129000,
      features: ["Any 3 certifications, full access", "Unlimited AI tutor", "Unlimited mock exams", "English + Arabic content", "Offline access", "Priority support"],
      isActive: true,
      isPopular: true,
      sortOrder: 3,
    },
  });

  await prisma.pricingPlan.upsert({
    where: { planKey: "UNLIMITED" },
    update: {},
    create: {
      planKey: "UNLIMITED",
      name: "Unlimited",
      description: "Every certification we offer, current and future, in one subscription.",
      priceMonthly: 19900,
      priceYearly: 199000,
      features: ["All 9+ certifications, new ones auto-included", "Unlimited AI tutor", "Unlimited mock exams", "English + Arabic content, offline access", "Dedicated support agent"],
      isActive: true,
      isPopular: false,
      sortOrder: 4,
    },
  });

  console.log("✓ Created pricing plans: FREE, STARTER, PRO, ELITE, UNLIMITED");

  // Seed the landing page sections from the default config (only when empty, so we
  // don't overwrite edits made through the admin editor on a re-seed).
  const existingSections = await prisma.pageSection.count({ where: { page: "home" } });
  if (existingSections === 0) {
    await prisma.pageSection.createMany({
      data: DEFAULT_HOME_SECTIONS.map((s, i) => ({
        page: "home",
        type: s.type,
        order: i + 1,
        isVisible: true,
        content: s.content as Prisma.InputJsonValue,
      })),
    });
    console.log(`✓ Created ${DEFAULT_HOME_SECTIONS.length} landing page sections`);
  }

  // Seed the three original blog posts (only when the table is empty, so a re-seed doesn't
  // clobber real posts created through /admin/blog afterward).
  const existingPosts = await prisma.blogPost.count();
  if (existingPosts === 0) {
    const wordsPerMinute = 200;
    const readMinutesOf = (markdown: string) => Math.max(1, Math.round(markdown.trim().split(/\s+/).length / wordsPerMinute));

    const howToPassCpaContent = `Passing the CPA exam on your first attempt is realistic, but it takes a study approach built around how the exam is actually scored, not just how much content you cover.

## Start with the blueprint, not the textbook

Every CPA section is built from AICPA's published exam blueprint, which weights topics by how often they actually appear. Before you open a single lesson, skim the blueprint for your section and note which areas carry the most weight. Spending equal time on every topic feels thorough, but it means under-preparing for the topics that show up most and over-preparing for the ones that barely do.

## Practice questions teach faster than lectures

Watching a lecture on a topic and then answering questions about it are different skills. The exam only tests the second one. A useful rule of thumb: for every hour spent on new content, spend at least one more working practice questions and reading the explanations for the ones you got wrong — especially the ones you got wrong for the wrong reason (a careless read of the question) versus a real gap in understanding.

## Track your weak areas honestly

It's tempting to keep redoing the topics you're already good at, because it feels productive. The topics worth revisiting are the ones with the lowest accuracy, not the ones that are most comfortable. Keep a running list, however simple, of the specific concepts you keep missing, and review that list before you review anything else.

## Simulate real exam conditions before exam day

Timing is a real constraint on the CPA exam, not just a formality. Take at least one full timed mock exam under real testing conditions in the weeks before your exam date — no pausing, no notes, no phone — so the pacing itself isn't a surprise on the actual day.

## Common mistakes that cost a first attempt

- Treating every topic as equally important instead of weighting study time by blueprint frequency
- Moving to new content before reviewing why previous practice questions were missed
- Skipping timed mock exams and only doing untimed practice
- Under-preparing for task-based simulations, which are scored differently than multiple choice

None of this replaces putting in the study hours. But candidates who study strategically around the blueprint, weak areas, and realistic timing consistently outperform candidates who simply put in more hours without a plan.`;

    const cmaVsCpaContent = `CMA and CPA are both respected accounting certifications, but they're built for different career paths — the right choice depends more on where you want to end up than on which exam is "harder."

## What each certification actually covers

The CPA exam (AUD, FAR, REG, plus a Discipline section) is built around public accounting: audit, financial reporting, tax, and regulation. It's the certification required to sign audit opinions and is the standard path into public accounting firms.

The CMA exam (Part 1 and Part 2) is built around management accounting: financial planning, performance management, cost management, internal controls, and strategic financial decision-making. It's aimed at accountants working inside a company rather than auditing one from the outside.

## Career paths they lead toward

A CPA is typically the expected credential for public accounting, audit, and tax roles, and in the US it's legally required to perform certain functions like signing audit reports. A CMA is generally more aligned with corporate finance, FP&A, and controller-track roles inside a single organization.

Neither is strictly "better" — they're built for different day-to-day work.

## Eligibility and time commitment

CPA eligibility requirements vary by state but generally require a bachelor's degree plus 150 credit hours. CMA eligibility requires a bachelor's degree and two years of relevant professional experience, which can be completed before or after passing the exam.

The CMA exam has two parts; the CPA exam has four sections including a chosen discipline. Total study time varies a lot by candidate background, but CMA is generally the shorter path in terms of exam sections.

## Can you do both?

Some accountants do pursue both certifications over time, particularly if their career moves between public accounting and corporate finance. But most candidates are better served picking the one that matches where they actually want to work in the next few years, rather than collecting credentials for their own sake.

## A simple way to decide

If you picture yourself at a public accounting or audit firm, CPA is the more direct path. If you picture yourself in a corporate finance, planning, or strategy role inside a company, CMA lines up more closely with that day-to-day work.`;

    const studyTipsContent = `Good study habits matter more than raw hours for accounting certification exams. These ten habits consistently separate candidates who pass on schedule from candidates who don't.

## 1. Study the same time every day

Consistency builds a habit loop that willpower alone can't. A fixed study time, even a short one, is easier to sustain over months than an ambitious schedule you keep breaking.

## 2. Use active recall, not re-reading

Re-reading a chapter feels like studying but produces weak retention. Closing the material and trying to explain the concept from memory — or answering a practice question about it — builds much stronger recall.

## 3. Space your review out over time

Reviewing a topic once and moving on is the single biggest reason material gets forgotten by exam day. Revisit topics at increasing intervals (a day later, then a week later, then a month later) instead of studying each topic once and never returning to it.

## 4. Practice under timed conditions regularly

Working through problems with no time pressure builds a false sense of readiness. Timed practice, even in small doses, keeps your pacing realistic throughout your study period, not just in the final weeks.

## 5. Keep a running list of mistakes

A short log of exactly what you got wrong and why is more useful than a general sense of "I need to review more." Patterns show up quickly once you're tracking them.

## 6. Study the hardest topic first, not last

Willpower is highest early in a session. Save the topic you're avoiding for the start of your study block, not the end when you're tired and more likely to skip it.

## 7. Take real breaks

Studying in a depleted state is inefficient. Short, scheduled breaks — away from your phone — help you retain more per hour than pushing through fatigue.

## 8. Simulate exam-day conditions before exam day

The first time you sit for a full-length timed section shouldn't be the actual exam. Do at least one full run-through under realistic conditions beforehand.

## 9. Study with a plan, not a mood

Deciding what to study in the moment usually means gravitating toward comfortable material. A plan set the night before removes that decision fatigue.

## 10. Protect your sleep before exam day

Cramming through the night before an exam reliably lowers performance the next day. The marginal review gained rarely outweighs the cost of being tired during a multi-hour exam.

None of these habits are exotic. What separates candidates who pass on schedule is usually consistency in applying a few basics like these, not a secret technique.`;

    await prisma.blogPost.createMany({
      data: [
        {
          slug: "how-to-pass-cpa",
          title: "How to Pass the CPA Exam on Your First Try",
          excerpt: "Expert tips and strategies for CPA exam success.",
          content: howToPassCpaContent,
          category: "CPA",
          featured: true,
          published: true,
          publishedAt: new Date("2026-06-10T09:00:00Z"),
          readMinutes: readMinutesOf(howToPassCpaContent),
          authorName: "Accora Team",
        },
        {
          slug: "cma-vs-cpa",
          title: "CMA vs CPA: Which Certification Is Right for You?",
          excerpt: "A comprehensive comparison of these two popular certifications.",
          content: cmaVsCpaContent,
          category: "CMA",
          featured: false,
          published: true,
          publishedAt: new Date("2026-05-18T09:00:00Z"),
          readMinutes: readMinutesOf(cmaVsCpaContent),
          authorName: "Accora Team",
        },
        {
          slug: "study-tips",
          title: "10 Study Tips for Accounting Students",
          excerpt: "Proven strategies to maximize your study efficiency.",
          content: studyTipsContent,
          category: "STUDY_TIPS",
          featured: false,
          published: true,
          publishedAt: new Date("2026-04-22T09:00:00Z"),
          readMinutes: readMinutesOf(studyTipsContent),
          authorName: "Accora Team",
        },
      ],
    });
    console.log("✓ Created 3 blog posts");
  }

  console.log("Seed completed!");
  console.log(`Created ${certifications.length} certifications`);
  console.log(`Created ${chapters.length} chapters`);
  console.log(`Created ${topics.length} topics`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
