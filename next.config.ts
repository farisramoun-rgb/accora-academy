import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["http://localhost:3000", "http://localhost:3001"],
  images: {
    // Cloudflare's free tier gives each request 10 ms of CPU. The Next.js image optimiser runs
    // in the Worker and is far too expensive for that budget (and sharp can't run there anyway),
    // so images are served as-is from the assets binding instead.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
    // Rewrites barrel-file imports to deep imports so each server bundle only pulls the icons
    // and chart modules it actually uses — smaller cold starts, less parse-time CPU.
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },
};

export default nextConfig;
