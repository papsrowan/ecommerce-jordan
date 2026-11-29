import { test, expect } from "@playwright/test";

test.describe("E2E - Parcours Catalogue, Filtres et Recherche", () => {
  test("affiche la page d'accueil avec les bannières, nouveautés et vedettes", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Jordan Store/i);

    // Vérification du Header, du Hero et des rubriques clés
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("text=/AIR JORDAN|COLLECTION|NOUVEAUTÉS/i").first()).toBeVisible();

    // Au moins une carte produit présente sur l'accueil
    const productCards = page.locator("article, div[data-testid='product-card'], a[href*='/products/']");
    await expect(productCards.first()).toBeVisible();
  });

  test("navigue vers le catalogue complet et applique un filtre de recherche", async ({ page }) => {
    await page.goto("/products");
    await expect(page).toHaveURL(/\/products/);

    // Vérifier la présence du champ de recherche
    const searchInput = page.locator("input[placeholder*='Rechercher']").first();
    await expect(searchInput).toBeVisible();

    // Recherche de 'Chicago'
    await searchInput.fill("Chicago");
    await page.waitForTimeout(600); // Debounce de l'instant search

    // Vérifier les résultats filtrés
    await expect(page.locator("text=/Air Jordan 1 Retro High OG/i").first()).toBeVisible();
  });

  test("affiche la fiche détaillée d'un produit avec la galerie et le sélecteur de pointure", async ({ page }) => {
    await page.goto("/products/air-jordan-1-retro-high-og-chicago");

    // Titre et prix
    await expect(page.locator("h1")).toContainText(/Air Jordan 1/i);
    await expect(page.locator("text=/FCFA|XAF/i").first()).toBeVisible();

    // Sélecteur de pointure / variante
    const sizeButtons = page.locator("button:has-text('EU'), button:has-text('42'), button:has-text('43')");
    await expect(sizeButtons.first()).toBeVisible();

    // Bouton d'ajout au panier disponible
    const addToCartBtn = page.locator("button:has-text('Ajouter au panier')");
    await expect(addToCartBtn).toBeVisible();
    await expect(addToCartBtn).toBeEnabled();
  });
});
