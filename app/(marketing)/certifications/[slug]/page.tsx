import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  GraduationCap,
  Award,
  TrendingUp,
  Globe,
  Calculator,
  Landmark,
  Scale,
  Briefcase,
  ChevronRight,
  Clock,
  BarChart3,
  Target,
  BookOpen,
  Layers,
  type LucideIcon,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isHiddenCertificationSlug, visibleCertificationWhere } from "@/lib/certifications";
import { PLANS } from "@/lib/plan-config";
import { certAccessLabel } from "@/lib/plan-labels";
import { CertificationStartCta } from "@/components/landing/certification-start-cta";
import { Check, Lock } from "lucide-react";

const SITE_URL = process.env.NEXTAUTH_URL || "https://accoraacademy.com";

// Force-dynamic: the persistent ISR cache would otherwise keep serving pages rendered
// before a certification was hidden (see lib/certifications.ts).
export const dynamic = "force-dynamic";

const ICON_MAP: Record<string, LucideIcon> = {
  Award,
  TrendingUp,
  Globe,
  Calculator,
  Landmark,
  Scale,
  Briefcase,
  GraduationCap,
};

async function getCertification(slug: string) {
  if (isHiddenCertificationSlug(slug)) return null;
  return prisma.certification.findUnique({
    where: { slug },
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
      books: {
        where: { isPublished: true },
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          description: true,
          chapters: {
            where: { isPublished: true },
            orderBy: { order: "asc" },
            select: {
              id: true,
              title: true,
              description: true,
              topics: {
                where: { isPublished: true },
                orderBy: { order: "asc" },
                select: { id: true, title: true },
              },
            },
          },
        },
      },
    },
  });
}

/** Sibling certifications for cross-navigation (name/slug/icon/color only — light query). */
async function getOtherCertifications(excludeId: string) {
  return prisma.certification.findMany({
    where: { id: { not: excludeId }, ...visibleCertificationWhere },
    orderBy: { name: "asc" },
    select: { name: true, slug: true, icon: true, color: true, description: true },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cert = await getCertification(slug);
  if (!cert) return { title: "Certification | Accora Academy" };
  const title = `${cert.name} | Accora Academy`;
  const description = cert.description ?? `Prepare for the ${cert.name} certification with Accora Academy.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", images: ["/logo.png"] },
    twitter: { card: "summary_large_image", title, description, images: ["/logo.png"] },
  };
}

function difficultyTone(d: string | null) {
  if (d === "Very Hard") return "text-destructive";
  if (d === "Hard") return "text-amber-600 dark:text-amber-500";
  return "text-muted-foreground";
}

export default async function CertificationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // Hidden certifications must not be reachable by direct URL either.
  if (isHiddenCertificationSlug(slug)) redirect("/certifications");
  const cert = await getCertification(slug);
  if (!cert) notFound();
  const otherCerts = await getOtherCertifications(cert.id);

  const Icon = (cert.icon && ICON_MAP[cert.icon]) || GraduationCap;
  const chapters = cert.books.flatMap((b) => b.chapters);
  const topicCount = chapters.reduce((n, c) => n + c.topics.length, 0);
  const chapterCount = chapters.length;
  const bookCount = cert.books.length;

  // Which plan unlocks this certification fully: a one-section certification is fully covered
  // by Starter's "any 1 section" access; multi-section certifications need a FULL_CERT plan.
  const fullFromPlan =
    cert.examSections.length <= 1 ? PLANS.STARTER : PLANS.PRO;

  // Real fields only — no invented `timeRequired`/rating properties. studyHours/passRate are
  // already shown to users as "approximate published figures" (see the disclaimer below), so
  // they're left out of the structured data rather than presented to search engines as precise.
  const courseJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: cert.name,
    description: cert.description ?? `Prepare for the ${cert.name} certification with Accora Academy.`,
    url: `${SITE_URL}/certifications/${cert.slug}`,
    provider: { "@type": "EducationalOrganization", name: "Accora Academy", url: SITE_URL },
    ...(cert.eligibility ? { coursePrerequisites: cert.eligibility } : {}),
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd) }} />

      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/certifications" className="hover:text-foreground hover:underline">
          Certifications
        </Link>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="text-foreground">{cert.name}</span>
      </nav>

      <div className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-primary/[0.07] via-background to-accent/[0.06] p-6 sm:p-10">
        <div
          className="inline-flex w-fit rounded-lg border p-3"
          style={{
            backgroundColor: cert.color ? `${cert.color}1a` : undefined,
            borderColor: cert.color ? `${cert.color}33` : undefined,
          }}
          aria-hidden="true"
        >
          <Icon className="h-7 w-7" style={{ color: cert.color ?? undefined }} />
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{cert.name}</h1>
        {cert.description && <p className="mt-3 max-w-2xl text-lg text-muted-foreground">{cert.description}</p>}

        {cert.examSections.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {cert.examSections.map((s) => (
              <span key={s} className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                {s}
              </span>
            ))}
          </div>
        )}

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {cert.studyHours !== null && (
            <div className="rounded-lg border bg-card/70 p-3 backdrop-blur-sm">
              <div className="inline-flex rounded-md bg-primary/10 p-1.5">
                <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-sm font-semibold">~{cert.studyHours.toLocaleString()} hrs</p>
              <p className="text-xs text-muted-foreground">Study time</p>
            </div>
          )}
          {cert.difficulty !== null && (
            <div className="rounded-lg border bg-card/70 p-3 backdrop-blur-sm">
              <div className="inline-flex rounded-md bg-primary/10 p-1.5">
                <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className={`mt-1.5 text-sm font-semibold ${difficultyTone(cert.difficulty)}`}>{cert.difficulty}</p>
              <p className="text-xs text-muted-foreground">Difficulty</p>
            </div>
          )}
          {cert.passRate !== null && (
            <div className="rounded-lg border bg-card/70 p-3 backdrop-blur-sm">
              <div className="inline-flex rounded-md bg-primary/10 p-1.5">
                <Target className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-1.5 text-sm font-semibold">~{cert.passRate}%</p>
              <p className="text-xs text-muted-foreground">Pass rate</p>
            </div>
          )}
          <div className="rounded-lg border bg-card/70 p-3 backdrop-blur-sm">
            <div className="inline-flex rounded-md bg-primary/10 p-1.5">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-sm font-semibold">{topicCount.toLocaleString()} topics</p>
            <p className="text-xs text-muted-foreground">Curriculum</p>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Study time, difficulty, and pass rate are approximate published figures and vary by section or sitting.
        </p>

        {cert.eligibility && (
          <div className="mt-6 rounded-lg border border-primary/20 bg-primary/[0.04] p-4">
            <p className="text-sm font-medium text-primary">Eligibility</p>
            <p className="mt-1 text-sm text-muted-foreground">{cert.eligibility}</p>
          </div>
        )}
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold">Curriculum</h2>
            <p className="text-sm text-muted-foreground">
              <Layers className="mr-1 inline h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {bookCount} section{bookCount === 1 ? "" : "s"} · {chapterCount} chapter{chapterCount === 1 ? "" : "s"} ·{" "}
              {topicCount} topic{topicCount === 1 ? "" : "s"}
            </p>
          </div>

          {chapters.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed p-6 text-center">
              <p className="font-medium">Curriculum in production</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {cert.name} is being added section by section. The structure below will fill in as
                each part is published — create your free account now and you&apos;ll see new
                chapters the moment they land.
              </p>
              <div className="mx-auto mt-4 max-w-xs">
                <CertificationStartCta slug={cert.slug} label="Get notified & start free" />
              </div>
            </div>
          ) : (
            <div className="mt-4 divide-y rounded-xl border bg-card">
              {cert.books.map((book) => (
                <div key={book.id} className="border-l-2 border-l-primary/40 p-4 sm:p-5">
                  <h3 className="font-semibold">{book.title}</h3>
                  {book.description && <p className="mt-1 text-sm text-muted-foreground">{book.description}</p>}
                  <div className="mt-3 space-y-2">
                    {book.chapters.map((chapter, chapterIndex) => (
                      <details
                        key={chapter.id}
                        open={chapterIndex === 0 && book === cert.books[0]}
                        className="group rounded-lg border bg-muted/30 open:border-primary/30 open:bg-primary/[0.04]"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-3 text-sm font-medium">
                          <span>{chapter.title}</span>
                          <span className="flex shrink-0 items-center gap-2 text-xs font-normal text-muted-foreground">
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">
                              {chapter.topics.length} topic{chapter.topics.length === 1 ? "" : "s"}
                            </span>
                            <ChevronRight className="h-4 w-4 text-primary transition-transform group-open:rotate-90" aria-hidden="true" />
                          </span>
                        </summary>
                        {chapter.description && (
                          <p className="border-t px-3 pb-2 pt-2 text-xs text-muted-foreground">{chapter.description}</p>
                        )}
                        {chapter.topics.length > 0 && (
                          <ul className="border-t divide-y">
                            {chapter.topics.map((topic) => (
                              <li key={topic.id} className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground">
                                <BookOpen className="h-3.5 w-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                                {topic.title}
                              </li>
                            ))}
                          </ul>
                        )}
                      </details>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Lesson content, practice questions, and mock exams unlock once you start learning — how much of the
            curriculum you get depends on your plan.
          </p>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/[0.08] to-accent/[0.08] p-5 shadow-sm">
            <p className="text-sm font-medium">Ready to start?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a free account and get instant access to a preview of {cert.name}.
            </p>
            <div className="mt-4">
              <CertificationStartCta slug={cert.slug} />
            </div>
            <Link href="/pricing" className="mt-3 block text-center text-xs text-muted-foreground hover:text-primary hover:underline">
              Compare plans
            </Link>
          </div>

          {/* Plan access for THIS certification — derived from the same PLANS config that
              entitlement enforcement uses, so marketing and enforcement can never drift. */}
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <p className="text-sm font-medium">Available on all plans</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Full access to {cert.name} starts at{" "}
              <span className="font-semibold text-primary">{fullFromPlan.name}</span>.
            </p>
            <ul className="mt-3 space-y-2 text-xs">
              {(["FREE", "STARTER", "PRO", "ELITE", "UNLIMITED"] as const).map((key) => {
                const plan = PLANS[key];
                const full = plan === fullFromPlan || (key === "ELITE" || key === "UNLIMITED") ? true : false;
                return (
                  <li key={key} className="flex items-start gap-2">
                    {full ? (
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/50" aria-hidden="true" />
                    )}
                    <span>
                      <span className="font-medium">{plan.name}</span>
                      <span className="text-muted-foreground"> — {certAccessLabel(key)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      </div>

      {/* Other certification paths */}
      {otherCerts.length > 0 && (
        <div className="mt-14">
          <h2 className="text-lg font-semibold">Other certification paths</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {otherCerts.map((other) => {
              const OtherIcon = (other.icon && ICON_MAP[other.icon]) || GraduationCap;
              return (
                <Link
                  key={other.slug}
                  href={`/certifications/${other.slug}`}
                  className="group flex items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:shadow-md"
                >
                  <div
                    className="inline-flex shrink-0 rounded-lg p-2.5"
                    style={{ backgroundColor: other.color ? `${other.color}1a` : undefined }}
                    aria-hidden="true"
                  >
                    <OtherIcon className="h-5 w-5" style={{ color: other.color ?? undefined }} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium group-hover:text-primary">{other.name}</p>
                    {other.description && (
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">{other.description}</p>
                    )}
                  </div>
                  <ChevronRight className="ml-auto mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
