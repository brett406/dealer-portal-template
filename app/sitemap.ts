import { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { isCatalogOnly } from "@/lib/site-mode";

// Generated at request time, not build time: the sitemap queries the database
// (products/categories/blog), and DATABASE_URL is not available during the
// Docker `next build`. lib/prisma now throws (by design) when DATABASE_URL is
// unset, so a build-time prerender would fail. force-dynamic defers it to
// runtime, where the DB is connected.
export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || process.env.AUTH_URL || "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // Static marketing pages (catalog-only sites have no dealer pages)
  const dealerOnly = new Set(["/become-a-dealer", "/find-a-dealer"]);
  const allStaticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${BASE_URL}/products`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/become-a-dealer`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/find-a-dealer`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/contact`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
  const staticPages = isCatalogOnly()
    ? allStaticPages.filter((p) => !dealerOnly.has(p.url.slice(BASE_URL.length)))
    : allStaticPages;

  // Only advertise /blog once it has something on it. Listing an empty
  // "No posts yet" page as weekly-updated content is thin content on a new
  // domain, and most forks never use the blog at all.
  const blogPosts = await prisma.collectionItem.count({
    where: { collectionKey: "blog", published: true },
  }).catch(() => 0);
  if (blogPosts > 0) {
    staticPages.push({
      url: `${BASE_URL}/blog`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  // Dynamic product pages
  let productPages: MetadataRoute.Sitemap = [];
  try {
    const products = await prisma.product.findMany({
      where: { active: true },
      select: { slug: true, updatedAt: true, category: { select: { slug: true } } },
    });
    productPages = products.map((product) => ({
      url: `${BASE_URL}/products/${product.category.slug}/${product.slug}`,
      lastModified: product.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));
  } catch {
    // DB may not be available during build — skip dynamic pages
  }

  // Dynamic category pages
  let categoryPages: MetadataRoute.Sitemap = [];
  try {
    const categories = await prisma.productCategory.findMany({
      where: { active: true },
      select: { slug: true, updatedAt: true },
    });
    categoryPages = categories.map((cat) => ({
      url: `${BASE_URL}/products/${cat.slug}`,
      lastModified: cat.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    }));
  } catch {
    // DB may not be available during build — skip dynamic pages
  }

  // Dynamic blog posts
  let blogPages: MetadataRoute.Sitemap = [];
  try {
    const posts = await prisma.collectionItem.findMany({
      where: { collectionKey: "blog", published: true, slug: { not: null } },
      select: { slug: true, updatedAt: true },
    });
    blogPages = posts.map((post) => ({
      url: `${BASE_URL}/blog/${post.slug!}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));
  } catch {
    // DB may not be available during build — skip dynamic pages
  }

  return [...staticPages, ...categoryPages, ...productPages, ...blogPages];
}
