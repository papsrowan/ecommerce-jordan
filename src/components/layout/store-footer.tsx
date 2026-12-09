"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function StoreFooter() {
  const t = useTranslations("footer");

  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
              <span className="text-lg">🏷️</span>
              <span>DESTOCKAGE</span>
              <span className="text-primary font-black">PRO</span>
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              {t("description")}
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">{t("departments")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/products" className="hover:text-foreground">
                  {t("allDeals")}
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/high-tech-multimedia"
                  className="hover:text-foreground"
                >
                  {t("highTech")}
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/electromenager"
                  className="hover:text-foreground"
                >
                  {t("appliances")}
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/mobilite-velos"
                  className="hover:text-foreground"
                >
                  {t("mobility")}
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/maison-jardin"
                  className="hover:text-foreground"
                >
                  {t("homeGarden")}
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/outillage-bricolage"
                  className="hover:text-foreground"
                >
                  {t("tools")}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">{t("customerArea")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/account" className="hover:text-foreground">
                  {t("profile")}
                </Link>
              </li>
              <li>
                <Link href="/account/orders" className="hover:text-foreground">
                  {t("orderTracking")}
                </Link>
              </li>
              <li>
                <Link
                  href="/account/addresses"
                  className="hover:text-foreground"
                >
                  {t("addresses")}
                </Link>
              </li>
              <li>
                <Link
                  href="/account/wishlist"
                  className="hover:text-foreground"
                >
                  {t("wishlist")}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">{t("paymentAndShipping")}</h3>
            <p className="mt-3 text-sm text-muted-foreground">
              {t("paymentText")}
            </p>
          </div>
        </div>
        <div className="mt-10 border-t border-border pt-6 text-xs text-muted-foreground">
          {t("copyright")}
        </div>
      </div>
    </footer>
  );
}
