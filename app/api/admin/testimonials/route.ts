import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { listAllTestimonials, createTestimonial } from "@/services/testimonial.service";
import { logAudit } from "@/lib/audit-log";

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const testimonials = await listAllTestimonials();
  return NextResponse.json({ data: testimonials });
}

export async function POST(request: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await request.json()) as {
    name?: string;
    role?: string;
    quote?: string;
    rating?: number | null;
    approved?: boolean;
    order?: number;
  };

  if (!body.name?.trim() || !body.role?.trim() || !body.quote?.trim()) {
    return NextResponse.json(
      { error: "Name, role, and quote are required" },
      { status: 400 }
    );
  }

  const testimonial = await createTestimonial({
    name: body.name.trim(),
    role: body.role.trim(),
    quote: body.quote.trim(),
    rating: body.rating ?? null,
    approved: body.approved ?? false,
    order: body.order ?? 0,
  });

  await logAudit({
    actorId: session.user.id,
    actorName: session.user.name,
    action: "TESTIMONIAL_CREATE",
    targetLabel: testimonial.name,
    metadata: { approved: testimonial.approved },
  });

  return NextResponse.json({ data: testimonial }, { status: 201 });
}
