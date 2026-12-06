import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  listApprovedTestimonials,
  listAllTestimonials,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
} from "@/services/testimonial.service";

describe("testimonial.service", () => {
  beforeEach(async () => {
    await prisma.testimonial.deleteMany();
  });

  afterAll(async () => {
    await prisma.testimonial.deleteMany();
    await prisma.$disconnect();
  });

  it("listApprovedTestimonials returns only approved ones", async () => {
    await createTestimonial({ name: "Approved", role: "CPA Candidate", quote: "q", approved: true });
    await createTestimonial({ name: "Pending", role: "CMA Candidate", quote: "q", approved: false });

    const approved = await listApprovedTestimonials();
    expect(approved).toHaveLength(1);
    expect(approved[0].name).toBe("Approved");
  });

  it("listApprovedTestimonials respects order", async () => {
    await createTestimonial({ name: "Second", role: "r", quote: "q", approved: true, order: 2 });
    await createTestimonial({ name: "First", role: "r", quote: "q", approved: true, order: 1 });

    const approved = await listApprovedTestimonials();
    expect(approved.map((t) => t.name)).toEqual(["First", "Second"]);
  });

  it("approving then unapproving toggles landing visibility", async () => {
    const t = await createTestimonial({ name: "A", role: "r", quote: "q", approved: false });
    expect(await listApprovedTestimonials()).toHaveLength(0);

    await updateTestimonial(t.id, { approved: true });
    expect(await listApprovedTestimonials()).toHaveLength(1);

    await updateTestimonial(t.id, { approved: false });
    expect(await listApprovedTestimonials()).toHaveLength(0);
  });

  it("returns an empty array (not an error) when nothing is approved", async () => {
    await createTestimonial({ name: "A", role: "r", quote: "q", approved: false });
    expect(await listApprovedTestimonials()).toEqual([]);
  });

  it("listAllTestimonials includes unapproved ones for the admin view", async () => {
    await createTestimonial({ name: "A", role: "r", quote: "q", approved: false });
    await createTestimonial({ name: "B", role: "r", quote: "q", approved: true });
    expect(await listAllTestimonials()).toHaveLength(2);
  });

  it("deleteTestimonial removes it from both views", async () => {
    const t = await createTestimonial({ name: "A", role: "r", quote: "q", approved: true });
    await deleteTestimonial(t.id);
    expect(await listAllTestimonials()).toHaveLength(0);
    expect(await listApprovedTestimonials()).toHaveLength(0);
  });
});
