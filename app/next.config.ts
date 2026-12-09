import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // a build stamp: an open tab compares it with the server and reloads when a newer build is live
  env: { NEXT_PUBLIC_BUILD: String(Date.now()) },
  cacheComponents: true,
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
