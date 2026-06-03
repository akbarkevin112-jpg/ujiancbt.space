import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/teacher", "/super-admin", "/exam", "/api", "/onboarding"],
    },
    sitemap: "https://ujiancbt.space/sitemap.xml",
    host: "https://ujiancbt.space",
  };
}
