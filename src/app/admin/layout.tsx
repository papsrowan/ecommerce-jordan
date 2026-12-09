import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  BarChart3,
  Download,
  FolderTree,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  Users,
} from "lucide-react";
import { getSessionUser } from "@/modules/auth/session";
import { hasPermission } from "@/modules/auth/permissions";
import { Button } from "@/components/ui/button";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/fr/auth/login?next=/admin");
  }

  // Vérifier si l'utilisateur a au moins la permission de lire les analytics ou de gérer les produits
  const canAccess =
    hasPermission(user.roleCode, user.permissions, "analytics:read") ||
    hasPermission(user.roleCode, user.permissions, "products:manage");

  if (!canAccess) {
    redirect("/fr");
  }

  const navItems = [
    { href: "/admin", label: "Vue d'ensemble", icon: BarChart3 },
    { href: "/admin/products", label: "Catalogue Produits", icon: Package },
    { href: "/admin/categories", label: "Catégories", icon: FolderTree },
    { href: "/admin/orders", label: "Commandes", icon: ShoppingBag },
    { href: "/admin/inventory", label: "Stocks & Inventaire", icon: Truck },
    { href: "/admin/customers", label: "Clients", icon: Users },
    { href: "/admin/coupons", label: "Promotions & Coupons", icon: Tag },
    { href: "/admin/settings", label: "Paramètres boutique", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-secondary/30">
      {/* Sidebar Administrateur */}
      <aside className="w-64 border-r border-border bg-card hidden md:flex flex-col justify-between shrink-0">
        <div>
          {/* Logo & Titre */}
          <div className="p-6 border-b border-border">
            <Link href="/admin" className="flex items-center gap-2">
              <span className="font-extrabold tracking-tight text-foreground text-base">
                🏷️ DESTOCKAGE<span className="text-primary font-black">PRO</span>
              </span>
              <span className="rounded bg-foreground px-1.5 py-0.5 text-2xs font-bold text-background uppercase">
                Admin
              </span>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition"
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Profil et actions bas de page */}
        <div className="p-4 border-t border-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-secondary border flex items-center justify-center font-bold text-xs">
                {user.firstName[0]}
                {user.lastName[0]}
              </div>
              <div className="text-xs">
                <div className="font-semibold text-foreground truncate max-w-[110px]">
                  {user.firstName} {user.lastName}
                </div>
                <div className="text-muted-foreground text-2xs uppercase">
                  {user.roleCode}
                </div>
              </div>
            </div>

            <Button asChild variant="ghost" size="sm" className="h-8 w-8 p-0">
              <Link href="/fr" title="Retourner à la boutique">
                <ShoppingBag className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <Button asChild variant="outline" size="sm" className="w-full text-xs">
            <a href="/api/admin/reports/orders" download>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV Commandes
            </a>
          </Button>
        </div>
      </aside>

      {/* Contenu principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-border bg-card px-6 flex items-center justify-between md:justify-end">
          <div className="md:hidden">
            <Link href="/admin" className="font-bold text-foreground">
              Jordan Admin
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Accès Staff Certifié
            </span>
          </div>
        </header>

        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
