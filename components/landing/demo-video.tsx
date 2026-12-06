import { existsSync } from "node:fs";
import path from "node:path";
import { Demo } from "@/components/landing/demo";

const DEMO_VIDEO_FILE = "product-tour.mp4";
const DEMO_VIDEO_SRC = `/demo/${DEMO_VIDEO_FILE}`;

/**
 * "See it in action" slot for the features page.
 *
 * Renders a real video player only when an actual recording exists at
 * public/demo/product-tour.mp4 (the product owner records a screen capture of the live app and
 * drops the file in). Until then it falls back to the labeled interactive AI-tutor demo — the
 * same "Curated sample" component the homepage uses — plus an honest note that the tour video
 * is pending. No placeholder footage or fake UI screenshots, per the no-fabrication policy.
 */
export function DemoVideo() {
  const hasVideo = existsSync(path.join(process.cwd(), "public", "demo", DEMO_VIDEO_FILE));

  return (
    <section className="py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">See it in action</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            A quick look at studying with Accora Academy
          </p>
        </div>

        {hasVideo ? (
          <div className="mt-12">
            {/* Actual product recording provided by the team. preload="metadata" shows the first
                frame without downloading the whole file. */}
            <video
              controls
              preload="metadata"
              src={DEMO_VIDEO_SRC}
              className="w-full rounded-2xl border bg-background shadow-sm"
            >
              Your browser doesn&apos;t support embedded video.{" "}
              <a href={DEMO_VIDEO_SRC}>Download the demo</a> instead.
            </video>
          </div>
        ) : (
          <>
            <div className="mt-12">
              <Demo />
            </div>
            <p className="mt-2 text-center text-sm text-muted-foreground">
              A full product tour video is on the way — in the meantime, try the tutor above.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
