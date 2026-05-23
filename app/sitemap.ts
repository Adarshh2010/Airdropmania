import type { MetadataRoute } from "next";

const baseUrl = "https://amotcx.com";

const publicRoutes = [
  {
    path: "",
    changeFrequency: "daily",
    priority: 1,
  },
  {
    path: "/terms",
    changeFrequency: "monthly",
    priority: 0.5,
  },
  {
    path: "/privacy",
    changeFrequency: "monthly",
    priority: 0.5,
  },
] satisfies Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}>;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
