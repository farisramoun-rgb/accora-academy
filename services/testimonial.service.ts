import { prisma } from "@/lib/prisma";

/**
 * Single behavioral seam for testimonials. The landing shows only approved testimonials
 * (ADR 0001 — honest, admin-approved proof only); the admin dashboard manages all of them.
 */

export interface TestimonialInput {
  name: string;
  role: string;
  quote: string;
  rating?: number | null;
  approved?: boolean;
  order?: number;
}

/** Approved testimonials, ordered — used by the marketing landing. Empty when none approved. */
export async function listApprovedTestimonials() {
  return prisma.testimonial.findMany({
    where: { approved: true },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

/** All testimonials (approved or not), ordered — used by the admin dashboard. */
export async function listAllTestimonials() {
  return prisma.testimonial.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

export async function createTestimonial(input: TestimonialInput) {
  return prisma.testimonial.create({
    data: {
      name: input.name,
      role: input.role,
      quote: input.quote,
      rating: input.rating ?? null,
      approved: input.approved ?? false,
      order: input.order ?? 0,
    },
  });
}

/** Partial update. Undefined fields are left unchanged; `approved` toggles landing visibility. */
export async function updateTestimonial(id: string, patch: Partial<TestimonialInput>) {
  return prisma.testimonial.update({
    where: { id },
    data: {
      name: patch.name,
      role: patch.role,
      quote: patch.quote,
      rating: patch.rating,
      approved: patch.approved,
      order: patch.order,
    },
  });
}

export async function deleteTestimonial(id: string) {
  return prisma.testimonial.delete({ where: { id } });
}
