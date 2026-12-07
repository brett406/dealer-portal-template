import { describe, it, expect, vi, beforeEach } from "vitest";

const theme = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/lib/theme", () => ({ getTheme: () => theme.value }));

import { getSiteMode, isCatalogOnly } from "@/lib/site-mode";

describe("site mode", () => {
  beforeEach(() => {
    theme.value = {};
  });

  it("defaults to the full dealer portal when theme.config.yaml has no site block", () => {
    expect(getSiteMode()).toBe("portal");
    expect(isCatalogOnly()).toBe(false);
  });

  it("is catalog-only when site.mode is catalog", () => {
    theme.value = { site: { mode: "catalog" } };
    expect(getSiteMode()).toBe("catalog");
    expect(isCatalogOnly()).toBe(true);
  });

  it("treats any other value as the full portal", () => {
    theme.value = { site: { mode: "Catalog " } };
    expect(isCatalogOnly()).toBe(false);
  });
});
