import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Default is 1MB, which is below our own upload limits (10MB for
      // employee documents, 2MB for logos/avatars) — raise it to match.
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
