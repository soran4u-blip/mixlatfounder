import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Private or one-time pages: accounts, admin, tickets, reset and invite links, the API.
      disallow: ["/api/", "/en/admin", "/ar/admin", "/en/account", "/ar/account", "/en/tickets/", "/ar/tickets/",
        "/en/reset/", "/ar/reset/", "/en/invite/", "/ar/invite/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
