import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Default is 1MB, which is below our own upload limits (10MB for
      // employee documents, 2MB for logos/avatars) — raise it to match,
      // with headroom above the app's own 10MB cap (multipart form
      // overhead plus the other metadata fields in the same request). Set
      // exactly to 10mb, a file legitimately at or near that limit could
      // trip this framework-level cutoff before our own server actions'
      // graceful MAX_DOCUMENT_FILE_SIZE_BYTES check ever runs, surfacing
      // as a raw "Unexpected end of form" crash instead of a normal error
      // message (client-side pre-checks catch most of this earlier, but
      // this margin is what lets the server's own check actually execute
      // for anything that gets past them).
      bodySizeLimit: "12mb",
    },
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
