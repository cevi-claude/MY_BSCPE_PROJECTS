import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Setup wizard uploads two logos (max 2MB each) through a server action.
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
    // Revisit a tab within 30s and it shows instantly from the browser cache. Every write and
    // sign-in/out clears it (lib/fresh.ts refreshAll), so it never shows data older than a save.
    staleTimes: { dynamic: 30 },
  },
  redirects: async () => [{ source: "/", destination: "/dashboard", permanent: false }],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
