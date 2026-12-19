import type { Metadata } from "next";
import Link from "next/link";
import { Play, Download, ArrowRight } from "lucide-react";
import { Breadcrumb } from "@/components/shared/breadcrumb";

const VIDEO_SRC = "/demo/product-tour.mp4";
const DOWNLOAD_SRC = "/demo/050505.mp4";

export const metadata: Metadata = {
  title: "Product Demo | Accora Academy",
  description: "See Accora Academy in action — a walkthrough of the AI tutor, concept simulators, and mock exams for CPA and CMA exam prep.",
  openGraph: {
    title: "Product Demo | Accora Academy",
    description: "See Accora Academy in action — AI tutor, concept simulators, and mock exams for CPA and CMA.",
    type: "website",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "Product Demo | Accora Academy",
    description: "See Accora Academy in action — AI tutor, concept simulators, and mock exams for CPA and CMA.",
    images: ["/logo.png"],
  },
};

export const dynamic = "force-dynamic";

export default function DemoPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-24 sm:px-6 lg:px-8">
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "Demo", href: "/demo" },
        ]}
      />

      <div className="mt-12 text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Product Demo</h1>
        <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
          A walkthrough of Accora Academy — the AI tutor, interactive concept simulators,
          timed mock exams, and progress tracking for CPA and CMA exam preparation.
        </p>
      </div>

      <section className="mt-16">
        <div className="rounded-3xl border bg-card p-4 shadow-sm">
          <video
            controls
            preload="metadata"
            src={VIDEO_SRC}
            className="w-full rounded-2xl block"
            poster="/logo.png"
          >
            Your browser doesn&apos;t support embedded video.{" "}
            <a href={DOWNLOAD_SRC} className="text-primary underline underline-offset-4">
              Download the video
            </a>{" "}
            instead.
          </video>
        </div>
        {/* VideoObject JSON-LD schema for video rich results (ACTIVE schema type per Claude SEO) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "VideoObject",
              name: "Accora Academy Product Demo",
              description:
                "A walkthrough of Accora Academy — the AI tutor, interactive concept simulators, timed mock exams (MOKA), and progress tracking for CPA and CMA exam preparation.",
              thumbnailUrl: "https://accoraacademy.com/logo.png",
              uploadDate: new Date().toISOString().split("T")[0],
              duration: "PT3M",
              contentUrl: "https://accoraacademy.com/demo/product-tour.mp4",
              embedUrl: "https://accoraacademy.com/demo",
              publisher: {
                "@type": "Organization",
                name: "Accora Academy",
                logo: {
                  "@type": "ImageObject",
                  url: "https://accoraacademy.com/logo.png",
                },
              },
            }),
          }}
        />
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-bold tracking-tight mb-6">What you&apos;ll see</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "AI tutor",
              description: "Instant explanations grounded in the real CPA/CMA curriculum.",
            },
            {
              title: "Concept simulators",
              description: "Step-by-step worked scenarios and formula-driven practice.",
            },
            {
              title: "Mock exams",
              description: "Timed MOKA exams with task-based simulations and full explanations.",
            },
          ].map((feature) => (
            <div key={feature.title} className="rounded-xl border bg-muted/50 p-6">
              <div className="inline-flex rounded-lg bg-primary/10 p-2 mb-3">
                <Play className="h-5 w-5 text-primary" aria-hidden="true" />
              </div>
              <h3 className="font-semibold">{feature.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-16 flex items-center gap-4 text-center">
        <Link
          href="/certifications"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium"
        >
          Browse certifications <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <a
          href={DOWNLOAD_SRC}
          download
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border bg-card text-foreground hover:bg-muted/100 transition-colors text-sm font-medium"
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Download video
        </a>
      </section>
    </div>
  );
}
