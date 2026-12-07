import { notFound } from "next/navigation";
import { isCatalogOnly } from "@/lib/site-mode";
import Link from "next/link";
import NextImage from "next/image";
import { prisma } from "@/lib/prisma";
import { getDealerSettings } from "@/lib/settings";
import { formatPrice } from "@/lib/pricing";
import { Button } from "@/components/ui/Button";
import { Pagination } from "@/components/ui/Pagination";
import { getPageParam, pageSlice, PER_PAGE } from "@/lib/pagination";
import "@/app/(marketing)/marketing.css";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || process.env.AUTH_URL || "http://localhost:3000";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { categorySlug } = await params;
  const { page } = await searchParams;
  const category = await prisma.productCategory.findUnique({
    where: { slug: categorySlug, active: true },
    select: { name: true },
  });

  if (!category) return { title: "Category Not Found" };

  // Page 2+ canonicalizes to itself (not page 1), so paginated product listings
  // aren't treated as duplicates of the first page.
  const pageNum = getPageParam(page);
  const path = pageNum > 1 ? `/products/${categorySlug}?page=${pageNum}` : `/products/${categorySlug}`;
  const description = `Browse our wholesale ${category.name.toLowerCase()} catalog.`;
  return {
    title: pageNum > 1 ? `${category.name} — Page ${pageNum}` : category.name,
    description,
    alternates: { canonical: path },
    openGraph: { title: category.name, description, url: path },
  };
}

export default async function CategoryProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ categorySlug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { categorySlug } = await params;
  const { page } = await searchParams;
  const settings = await getDealerSettings();

  if (!settings.showProductsToPublic) {
    return (
      <div className="public-login-prompt">
        <h1>Product Catalog</h1>
        <p>Please log in to browse our product catalog.</p>
        <Button href="/auth/login" style={{ marginTop: "1rem" }}>Login</Button>
      </div>
    );
  }

  const category = await prisma.productCategory.findUnique({
    where: { slug: categorySlug, active: true },
    select: { id: true, name: true, slug: true },
  });

  if (!category) notFound();

  const pageNum = getPageParam(page);
  const perPage = PER_PAGE.publicGrid;
  const productWhere = { categoryId: category.id, active: true };

  const totalCount = await prisma.product.count({ where: productWhere });
  const { meta: pageMeta, skip, take } = pageSlice(totalCount, pageNum, perPage);

  const products = await prisma.product.findMany({
    where: productWhere,
    // sortOrder/name can tie; id tiebreaker gives a stable order across pages.
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    skip,
    take,
    include: {
      variants: {
        where: { active: true },
        select: { baseRetailPrice: true },
        orderBy: { baseRetailPrice: "asc" },
      },
      images: {
        where: { isPrimary: true },
        select: { url: true },
        take: 1,
      },
    },
  });

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Products", item: `${SITE_URL}/products` },
      { "@type": "ListItem", position: 2, name: category.name, item: `${SITE_URL}/products/${category.slug}` },
    ],
  };

  return (
    <div className="container public-catalog">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <div className="public-catalog-breadcrumb">
        <Link href="/products">Products</Link>
        <span className="breadcrumb-sep">/</span>
        <span>{category.name}</span>
      </div>

      <h1>{category.name}</h1>
      <p style={{ color: "var(--color-text-muted)" }}>
        {totalCount} {totalCount === 1 ? "product" : "products"}
        {!settings.showPricesToPublic && !isCatalogOnly() && " — Log in for pricing and ordering."}
      </p>

      <div className="public-catalog-grid">
        {products.map((p) => {
          const prices = p.variants.map((v) => Number(v.baseRetailPrice));
          const minPrice = prices.length > 0 ? Math.min(...prices) : null;
          const maxPrice = prices.length > 0 ? Math.max(...prices) : null;

          return (
            <Link
              key={p.id}
              href={`/products/${category.slug}/${p.slug}`}
              className="public-product-card"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              {p.images[0] ? (
                <NextImage
                  src={p.images[0].url}
                  alt={p.name}
                  width={300}
                  height={180}
                  style={{ width: "100%", height: "180px", objectFit: "cover" }}
                />
              ) : (
                <div
                  className="category-card-placeholder"
                  style={{ width: "100%", height: "180px" }}
                  aria-hidden="true"
                >
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="M21 15l-5-5L5 21" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
              <div className="card-body">
                <div className="card-name">{p.name}</div>
                {settings.showPricesToPublic && minPrice !== null ? (
                  <div className="card-price">
                    {minPrice === maxPrice
                      ? formatPrice(minPrice, "CAD")
                      : `From ${formatPrice(minPrice, "CAD")}`}
                  </div>
                ) : !settings.showPricesToPublic ? (
                  <div className="card-price" style={{ color: "var(--color-text-muted)" }}>
                    Login for pricing
                  </div>
                ) : null}
              </div>
            </Link>
          );
        })}
      </div>

      <Pagination
        meta={{ ...pageMeta }}
        basePath={`/products/${category.slug}`}
        label="products"
      />
    </div>
  );
}
