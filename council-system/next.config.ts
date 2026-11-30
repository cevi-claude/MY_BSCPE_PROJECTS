import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Setup wizard uploads two logos (max 2MB each) through a server action.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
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
