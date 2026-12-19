import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/billing", "/dashboard", "/children", "/series", "/stories"] },
    sitemap: "https://skazkids.ru/sitemap.xml"
  };
}
