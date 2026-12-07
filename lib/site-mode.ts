import { getTheme } from "./theme";

/**
 * Site mode, set per fork in theme.config.yaml:
 *
 *   site:
 *     mode: catalog   # public product catalog only
 *
 * "portal" (the default) is the full dealer portal. "catalog" is for a
 * customer with no dealer network — a business that sells direct and wants a
 * product catalog it can edit: the public site hides every dealer surface
 * (Dealers / Find a Dealer / Login links, the dealer application, the dealer
 * locator, self-registration and "Login to order"), and product pages send
 * visitors to the contact form instead. Admins still sign in at /auth/login.
 */
export type SiteMode = "portal" | "catalog";

export function getSiteMode(): SiteMode {
  return getTheme().site?.mode === "catalog" ? "catalog" : "portal";
}

export function isCatalogOnly(): boolean {
  return getSiteMode() === "catalog";
}
