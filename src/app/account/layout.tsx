import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Bell, Heart, MapPin, Package, User } from "lucide-react";
import { StoreFooter } from "@/components/layout/store-footer";
import { StoreHeader } from "@/components/layout/store-header";
import { requirePageAuth } from "@/modules/auth/guards";

async function AccountAuthGate({ children }: { children: ReactNode }) {
  const user = await requirePageAuth("/auth/login");

  const navItems = [
    { href: "/account", label: "Profil & Sécurité", icon: User },
    { href: "/account/orders", label: "Mes commandes", icon: Package },
    { href: "/account/addresses", label: "Adresses de livraison", icon: MapPin },
    { href: "/account/wishlist", label: "Liste de favoris", icon: Heart },
    { href: "/account/notifications", label: "Notifications", icon: Bell },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">
          Bonjour, {user.firstName} {user.lastName}
        </h1>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </div>
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside>
          <nav
            aria-label="Menu compte client"
            className="flex flex-row gap-1 overflow-x-auto rounded-xl border border-border bg-card p-2 lg:flex-col"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-16 border-b border-border bg-card" />}>
        <StoreHeader />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
            <div className="h-12 w-64 animate-pulse rounded-md bg-muted" />
            <div className="mt-8 h-80 animate-pulse rounded-xl bg-muted" />
          </div>
        }
      >
        <AccountAuthGate>{children}</AccountAuthGate>
      </Suspense>
      <StoreFooter />
    </div>
  );
}
