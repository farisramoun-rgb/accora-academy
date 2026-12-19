import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { visibleCertificationWhere } from "@/lib/certifications";
import { CertificationsExplorer, type CertData } from "@/components/landing/certifications-explorer";
import { Breadcrumb } from "@/components/shared/breadcrumb";

const TITLE = "Certifications | Accora Academy";
const DESCRIPTION = "Browse our comprehensive certification courses";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", images: ["/logo.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/logo.png"] },
};

// Force-dynamic: the persistent ISR cache would otherwise keep serving pages rendered
// before a certification was hidden (see lib/certifications.ts).
export const dynamic = "force-dynamic";

export default async function CertificationsPage() {
  const certs = await prisma.certification.findMany({
    where: visibleCertificationWhere,
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      color: true,
      studyHours: true,
      difficulty: true,
      passRate: true,
      eligibility: true,
      examSections: true,
      // Real curriculum size: published books → chapters → topics, counted per certification.
      books: {
        where: { isPublished: true },
        select: {
          chapters: {
            where: { isPublished: true },
            select: { _count: { select: { topics: { where: { isPublished: true } } } } },
          },
        },
      },
    },
  });

  // Questions carry a direct certificationId, so one grouped count covers every cert.
  const [questionGroups] = await Promise.all([
    prisma.question.groupBy({
      by: ["certificationId"],
      where: { isPublished: true, certificationId: { not: null } },
      _count: { _all: true },
    }),
  ]);
  const questionsByCert = new Map(questionGroups.map((g) => [g.certificationId as string, g._count._all]));

  const data: CertData[] = certs.map((cert) => {
    const chapters = cert.books.flatMap((b) => b.chapters);
    const topicCount = chapters.reduce((n, c) => n + c._count.topics, 0);
    return {
      id: cert.id,
      name: cert.name,
      slug: cert.slug,
      description: cert.description,
      icon: cert.icon,
      color: cert.color,
      studyHours: cert.studyHours,
      difficulty: cert.difficulty,
      passRate: cert.passRate,
      eligibility: cert.eligibility,
      examSections: cert.examSections,
      bookCount: cert.books.length,
      chapterCount: chapters.length,
      topicCount,
      questionCount: questionsByCert.get(cert.id) ?? 0,
    };
  });

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-24">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Certifications", href: "/certifications" },
        ]}
      />

      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">Certifications</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Choose your path to accounting excellence
        </p>
      </div>

      <CertificationsExplorer certifications={data} />
    </div>
  );
}
