import { notFound } from "next/navigation";
import { isCatalogOnly } from "@/lib/site-mode";
import Link from "next/link";
import { getDealerSettings } from "@/lib/settings";
import { getTheme } from "@/lib/theme";
import { getSiteSettings } from "@/lib/cms";
import { RegisterForm } from "./register-form";
import "./register.css";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  // Catalog-only sites have no dealer program (lib/site-mode.ts).
  if (isCatalogOnly()) notFound();
  const [dealerSettings, siteSettings] = await Promise.all([
    getDealerSettings(),
    getSiteSettings(),
  ]);
  const brandName = siteSettings?.siteTitle ?? getTheme().brand.name;

  return (
    <div className="login-page">
      <div className="login-card" style={{ maxWidth: "480px" }}>
        <div className="login-header">
          <h1>Create Account</h1>
          <p>Register your company for access to {brandName} wholesale ordering.</p>
        </div>

        {!dealerSettings.allowSelfRegistration ? (
          <div className="register-disabled">
            <p>
              Registration is not currently available. Please{" "}
              <Link href="/contact">contact us</Link> for access.
            </p>
          </div>
        ) : (
          <RegisterForm />
        )}

        <div className="login-links" style={{ marginTop: "1.5rem" }}>
          <Link href="/auth/login">Already have an account? Sign in</Link>
        </div>
      </div>
    </div>
  );
}
