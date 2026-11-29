import Link from "next/link";

export function StoreFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-base font-extrabold tracking-tight flex items-center gap-1.5">
              <span className="text-lg">🚲</span>
              <span>VELO</span><span className="text-primary font-black">PRESTIGE</span>
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              L&apos;atelier du cycle haut de gamme : 100 vélos d&apos;exception sélectionnés
              parmi les plus grandes marques mondiales. Paiement sécurisé par carte bancaire.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Gamme Vélos</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/products" className="hover:text-foreground">
                  Les 100 modèles
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/velos-electriques"
                  className="hover:text-foreground"
                >
                  Vélos Électriques (VAE)
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/vtt"
                  className="hover:text-foreground"
                >
                  VTT (Tout-Terrain)
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/velos-de-route"
                  className="hover:text-foreground"
                >
                  Vélos de Route & Course
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/gravel"
                  className="hover:text-foreground"
                >
                  Gravel & Aventure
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
