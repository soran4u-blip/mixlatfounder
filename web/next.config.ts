import type { NextConfig } from "next";

// Cache Components is turned off: most Mixlat pages read the session cookie
// or the database per request, so classic dynamic rendering is simpler.
// Security headers on every response (OWASP Secure Headers). A full script CSP is left out on purpose:
// Next.js inlines its own boot scripts, so it would need per-request nonces; these headers carry no such risk.
const securityHeaders = [
  // Nobody can show Mixlat inside a frame on another site (clickjacking); old and new browsers.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The camera is used only by Mixlat's own check-in scanner; nothing else needs device features.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
  // Always https once a browser has seen the site over https (2 years). Production only, so localhost keeps working.
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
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
