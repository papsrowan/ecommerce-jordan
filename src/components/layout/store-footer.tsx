import Link from "next/link";

export function StoreFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
              <span className="text-lg">🏷️</span>
              <span>DESTOCKAGE</span><span className="text-primary font-black">PRO</span>
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              Le spécialiste du déstockage multimarques et commerce général en Europe. Grandes marques
              neuves à prix cassés toute l&apos;année, Livraison Express Pro 48-72h gratuite.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Rayons & Arrivages</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/products" className="hover:text-foreground">
                  Tous les déstockages
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/high-tech-multimedia"
                  className="hover:text-foreground"
                >
                  High-Tech & Multimédia
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/electromenager"
                  className="hover:text-foreground"
                >
                  Électroménager
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/mobilite-velos"
                  className="hover:text-foreground"
                >
                  Mobilité & Vélos
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/maison-jardin"
                  className="hover:text-foreground"
                >
                  Maison & Jardin
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/outillage-bricolage"
                  className="hover:text-foreground"
                >
                  Outillage & Bricolage
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Espace Client</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/account" className="hover:text-foreground">
                  Mon profil
                </Link>
              </li>
              <li>
                <Link href="/account/orders" className="hover:text-foreground">
                  Suivi des commandes
                </Link>
              </li>
              <li>
                <Link
                  href="/account/addresses"
                  className="hover:text-foreground"
                >
                  Mes adresses
                </Link>
              </li>
              <li>
                <Link href="/account/wishlist" className="hover:text-foreground">
                  Mes favoris
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Paiements & Livraison</h3>
            <p className="mt-3 text-sm text-muted-foreground">
              Règlement sécurisé par virement bancaire via Wise avec confirmation par bordereau.
              Livraison Express Pro 48-72h gratuite sur tous les articles en Union européenne.
            </p>
          </div>
        </div>
        <div className="mt-10 border-t border-border pt-6 text-xs text-muted-foreground">
          © 2024 Destockage Pro. Tous droits réservés.
        </div>
      </div>
    </footer>
  );
}
