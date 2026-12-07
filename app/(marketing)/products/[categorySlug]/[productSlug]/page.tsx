import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getDealerSettings } from "@/lib/settings";
import { getSiteSettings } from "@/lib/cms";
import { getTheme } from "@/lib/theme";
import { isCatalogOnly } from "@/lib/site-mode";
import { formatPrice } from "@/lib/pricing";
import { Button } from "@/components/ui/Button";
import { ImageLightbox } from "@/components/marketing/ImageLightbox";
import "@/app/(marketing)/marketing.css";

export const dynamic = "force-dynamic";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || process.env.AUTH_URL || "http://localhost:3000";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categorySlug: string; productSlug: string }>;
}) {
  const { categorySlug, productSlug } = await params;
  const product = await prisma.product.findUnique({
    where: { slug: productSlug, active: true },
    select: { name: true, description: true },
  });

  if (!product) return { title: "Product Not Found" };

  const description = product.description?.substring(0, 160) || `${product.name} — available for wholesale ordering.`;

  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${categorySlug}/${productSlug}` },
    openGraph: {
      title: product.name,
      description,
      url: `/products/${categorySlug}/${productSlug}`,
    },
  };
}

export default async function PublicProductDetailPage({
  params,
}: {
  params: Promise<{ categorySlug: string; productSlug: string }>;
}) {
  const { categorySlug, productSlug } = await params;
  const settings = await getDealerSettings();

  const product = await prisma.product.findUnique({
    where: { slug: productSlug, active: true },
    include: {
      category: { select: { name: true, slug: true } },
      variants: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      },
      images: { orderBy: { sortOrder: "asc" } },
      accessories: {
        orderBy: { sortOrder: "asc" },
        include: {
          accessory: {
            select: {
              name: true,
              slug: true,
              variants: { take: 1, orderBy: { sortOrder: "asc" }, select: { sku: true, baseRetailPrice: true } },
            },
          },
        },
      },
    },
  });

  if (!product || product.category.slug !== categorySlug) notFound();

  const siteSettings = await getSiteSettings();
  const catalogOnly = isCatalogOnly();
  const brand = siteSettings?.siteTitle ?? getTheme().brand.name;
  const productUrl = `${SITE_URL}/products/${product.category.slug}/${product.slug}`;
  const primaryImage = product.images[0]?.url;

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    image: primaryImage ? `${SITE_URL}${primaryImage}` : undefined,
    brand: { "@type": "Brand", name: brand },
    url: productUrl,
    ...(product.variants.length > 0 && {
      offers: product.variants.map((v) => ({
        "@type": "Offer",
        sku: v.sku,
        name: v.name,
        availability: "https://schema.org/InStock",
        ...(settings.showPricesToPublic && { price: Number(v.baseRetailPrice) }),
      })),
    }),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Products", item: `${SITE_URL}/products` },
      { "@type": "ListItem", position: 2, name: product.category.name, item: `${SITE_URL}/products/${product.category.slug}` },
      { "@type": "ListItem", position: 3, name: product.name, item: productUrl },
    ],
  };

  return (
    <div className="container" style={{ padding: "32px 16px", maxWidth: "900px", margin: "0 auto" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <div className="public-catalog-breadcrumb">
        <Link href="/products">Products</Link>
        <span className="breadcrumb-sep">/</span>
        <Link href={`/products/${product.category.slug}`}>{product.category.name}</Link>
        <span className="breadcrumb-sep">/</span>
        <span>{product.name}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px", marginTop: "24px" }}>
        {/* Images */}
        <div>
          {product.images.length > 0 ? (
            <ImageLightbox
              images={product.images.map((img) => ({ url: img.url, alt: img.altText ?? product.name }))}
            />
          ) : (
            <div style={{ width: "100%", aspectRatio: "4/3", background: "var(--color-surface)", borderRadius: "var(--radius-lg)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--color-text-muted)", fontSize: "14px" }}>
              No image available
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          <div style={{ fontSize: "12px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--color-primary)", marginBottom: "4px" }}>
            {product.category.name}
          </div>
          <h1 style={{ fontSize: "24px", marginBottom: "12px" }}>{product.name}</h1>

          {product.description && (
            <p style={{ color: "var(--color-text-muted)", fontSize: "15px", lineHeight: 1.7, marginBottom: "24px" }}>
              {product.description}
            </p>
          )}

          {/* Standard Features */}
          {product.features.length > 0 && (
            <div style={{ marginBottom: "24px" }}>
              <h2 style={{ fontSize: "15px", marginBottom: "8px" }}>Standard Features</h2>
              <ul style={{ margin: 0, paddingLeft: "20px", fontSize: "14px", lineHeight: 1.7, color: "var(--color-text-muted)" }}>
                {product.features.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Options / Accessories */}
          {product.accessories.length > 0 && (
            <div style={{ marginBottom: "24px" }}>
              <h2 style={{ fontSize: "15px", marginBottom: "8px" }}>Options</h2>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--color-border)" }}>
                    <th style={{ textAlign: "left", padding: "6px 8px 6px 0", color: "var(--color-text-muted)", fontWeight: 500 }}>Part #</th>
                    <th style={{ textAlign: "left", padding: "6px 0", color: "var(--color-text-muted)", fontWeight: 500 }}>Name</th>
                    {settings.showPricesToPublic && (
                      <th style={{ textAlign: "right", padding: "6px 0", color: "var(--color-text-muted)", fontWeight: 500 }}>Price</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {product.accessories.map(({ accessory }) => {
                    const v = accessory.variants[0];
                    return (
                      <tr key={accessory.slug} style={{ borderBottom: "1px solid var(--color-border)" }}>
                        <td style={{ padding: "6px 8px 6px 0" }}>{v?.sku ?? "—"}</td>
                        <td style={{ padding: "6px 0" }}>{accessory.name}</td>
                        {settings.showPricesToPublic && (
                          <td style={{ padding: "6px 0", textAlign: "right" }}>
                            {v ? formatPrice(Number(v.baseRetailPrice), "CAD") : "—"}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Catalog-only sites (lib/site-mode.ts): options as chips, no SKUs, no ordering */}
          {catalogOnly && product.variants.length > 1 && (
            <div style={{ marginBottom: "24px" }}>
              <div style={{ fontWeight: 600, fontSize: "14px", marginBottom: "8px" }}>Available options</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {product.variants.map((v) => (
                  <span
                    key={v.id}
                    style={{ border: "1px solid var(--color-border)", borderRadius: "999px", padding: "4px 12px", fontSize: "13px" }}
                  >
                    {v.name}
                    {settings.showPricesToPublic && ` — ${formatPrice(Number(v.baseRetailPrice), "CAD")}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Variants & Pricing */}
          {!catalogOnly && product.variants.length > 0 && (
            <div style={{ marginBottom: "24px" }}>
              {product.variants.map((v) => (
                <div key={v.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid var(--color-border)" }}>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: "14px" }}>{v.name}</div>
                    <div style={{ fontSize: "12px", color: "var(--color-text-muted)" }}>SKU: {v.sku}</div>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: "15px" }}>
                    {settings.showPricesToPublic
                      ? formatPrice(Number(v.baseRetailPrice), "CAD")
                      : <span style={{ color: "var(--color-text-muted)", fontWeight: 400, fontSize: "13px" }}>Login for pricing</span>
                    }
                  </div>
                </div>
              ))}
            </div>
          )}

          {catalogOnly ? (
            <>
              <Button href={`/contact?product=${encodeURIComponent(product.slug)}`} size="lg" style={{ width: "100%" }}>
                Ask about this product
              </Button>
              <p style={{ textAlign: "center", marginTop: "12px", fontSize: "13px", color: "var(--color-text-muted)" }}>
                {siteSettings?.contactPhone
                  ? <>Call <a href={`tel:${siteSettings.contactPhone.replace(/[^0-9+]/g, "")}`}>{siteSettings.contactPhone}</a> or send us a message for pricing and availability.</>
                  : "Send us a message for pricing and availability."}
              </p>
            </>
          ) : (
            <>
              <Button href="/auth/login" size="lg" style={{ width: "100%" }}>
                Login to Order
              </Button>

              <p style={{ textAlign: "center", marginTop: "12px", fontSize: "13px", color: "var(--color-text-muted)" }}>
                Sign in or create an account to place orders.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
