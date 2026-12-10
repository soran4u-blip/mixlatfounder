import type { NextConfig } from "next";

// Cache Components is turned off: most Mixlat pages read the session cookie
// or the database per request, so classic dynamic rendering is simpler.
const nextConfig: NextConfig = {
  cacheComponents: false,
  partialPrefetching: false,
  serverExternalPackages: ["qrcode"],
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
