import { NextRequest, NextResponse } from "next/server";
import { getCertifications, getCertificationBySlug } from "@/services/study.service";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");

    if (slug) {
      const certification = await getCertificationBySlug(slug);
      if (!certification) {
        return NextResponse.json(
          { error: "Certification not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({ data: certification });
    }

    const certifications = await getCertifications();
    return NextResponse.json({ data: certifications });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to fetch certifications";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
