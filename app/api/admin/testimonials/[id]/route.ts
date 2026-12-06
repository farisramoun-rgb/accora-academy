import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { updateTestimonial, deleteTestimonial } from "@/services/testimonial.service";
import { logAudit } from "@/lib/audit-log";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const body = (await request.json()) as {
    name?: string;
    role?: string;
    quote?: string;
    rating?: number | null;
    approved?: boolean;
    order?: number;
  };

  try {
    const testimonial = await updateTestimonial(id, {
      name: body.name?.trim(),
      role: body.role?.trim(),
      quote: body.quote?.trim(),
      rating: body.rating,
      approved: body.approved,
      order: body.order,
    });

    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: body.approved === undefined ? "TESTIMONIAL_UPDATE" : body.approved ? "TESTIMONIAL_APPROVE" : "TESTIMONIAL_UNAPPROVE",
      targetLabel: testimonial.name,
    });

    return NextResponse.json({ data: testimonial });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update testimonial";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  try {
    const testimonial = await deleteTestimonial(id);
    await logAudit({
      actorId: session.user.id,
      actorName: session.user.name,
      action: "TESTIMONIAL_DELETE",
      targetLabel: testimonial.name,
    });
    return NextResponse.json({ data: { id } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete testimonial";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
