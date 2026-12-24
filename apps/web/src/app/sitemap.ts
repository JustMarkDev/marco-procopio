import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/content";
import { pagePath, pages } from "@/lib/copy";

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((page) => ({
    url: page === "index" ? SITE_URL : `${SITE_URL}${pagePath(page)}`,
  }));
}
