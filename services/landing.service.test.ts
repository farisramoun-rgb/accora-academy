import { beforeEach, afterAll, expect, test } from "vitest";
import { prisma } from "@/lib/prisma";
import { getPageSections } from "@/services/landing.service";
import { HERO_DEFAULTS, TESTIMONIALS_DEFAULTS } from "@/components/landing/schemas";

const PAGE = "home";

beforeEach(async () => {
  await prisma.pageSection.deleteMany({ where: { page: PAGE } });
});

afterAll(async () => {
  await prisma.pageSection.deleteMany({ where: { page: PAGE } });
  await prisma.$disconnect();
});

test("auto-hides a visible testimonials section that has no items", async () => {
  await prisma.pageSection.create({
    data: { page: PAGE, type: "hero", order: 1, isVisible: true, content: HERO_DEFAULTS as object },
  });
  await prisma.pageSection.create({
    data: {
      page: PAGE,
      type: "testimonials",
      order: 2,
      isVisible: true,
      content: { ...TESTIMONIALS_DEFAULTS, items: [] } as object,
    },
  });

  const types = (await getPageSections(PAGE)).map((s) => s.type);

  expect(types).toContain("hero");
  expect(types).not.toContain("testimonials");
});

test("keeps a visible testimonials section that has at least one item", async () => {
  await prisma.pageSection.create({
    data: {
      page: PAGE,
      type: "testimonials",
      order: 1,
      isVisible: true,
      content: {
        heading: "What learners say",
        subtitle: "",
        items: [{ name: "A. Real", role: "CPA Candidate", content: "Genuinely helped.", rating: 5 }],
      } as object,
    },
  });

  const types = (await getPageSections(PAGE)).map((s) => s.type);

  expect(types).toContain("testimonials");
});
