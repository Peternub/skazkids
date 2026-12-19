import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/pricing", "/about", "/reviews", "/contact"].map((path) => ({
    url: new URL(path, "https://skazkids.ru").href
  }));
}
