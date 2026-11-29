import Link from "next/link";

export function StoreFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-base font-bold tracking-tight">
              JORDAN<span className="text-accent">.</span>STORE
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              Sélection authentifiée de sneakers, streetwear et accessoires
              premium. Expédition rapide et suivi en temps réel.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Boutique</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/products" className="hover:text-foreground">
                  Tous les produits
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/sneakers"
                  className="hover:text-foreground"
                >
                  Sneakers
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/streetwear"
                  className="hover:text-foreground"
                >
                  Streetwear
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/accessoires"
                  className="hover:text-foreground"
                >
                  Accessoires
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
            <h3 className="text-sm font-semibold">Paiements & Sécurité</h3>
            <p className="mt-3 text-sm text-muted-foreground">
              Orange Money, MTN Mobile Money, Carte Bancaire et Paiement à la
              livraison. Transactions vérifiées côté serveur.
            </p>
          </div>
        </div>
        <div className="mt-10 border-t border-border pt-6 text-xs text-muted-foreground">
          © 2026 Jordan Store. Tous droits réservés.
        </div>
      </div>
    </footer>
  );
}
