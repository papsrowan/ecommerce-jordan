import { test, expect } from "@playwright/test";

test.describe("E2E - Dashboard Administrateur et Gestion Boutique", () => {
  test("redirige les visiteurs non authentifiés tentant d'accéder à /admin", async ({ page }) => {
    // Tentative d'accès direct sans session
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/auth\/login/, { timeout: 10000 });
  });

  test("permet à l'administrateur de se connecter et d'accéder aux statistiques", async ({ page }) => {
    // Connexion admin
    await page.goto("/auth/login");
    await page.fill("input[name='email'], input#email", "admin@jordandemo.cm");
    await page.fill("input[name='password'], input#password", "AdminJordan2026!");
    await page.click("button[type='submit']");

    // Aller sur /admin
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin/);

    // Vérifier les blocs KPI clés
    await expect(page.locator("text=/Chiffre d'affaires|Commandes|Clients|Taux de conversion/i").first()).toBeVisible();
    await expect(page.locator("text=/Graphique des ventes/i").first()).toBeVisible();
    await expect(page.locator("text=/Top 5 Produits Ventes/i").first()).toBeVisible();
  });

  test("navigue dans la gestion des produits et des stocks", async ({ page }) => {
    // Connexion admin
    await page.goto("/auth/login");
    await page.fill("input[name='email'], input#email", "admin@jordandemo.cm");
    await page.fill("input[name='password'], input#password", "AdminJordan2026!");
    await page.click("button[type='submit']");

    // Accès aux produits
    await page.goto("/admin/products");
    await expect(page).toHaveURL(/\/admin\/products/);
    await expect(page.locator("h1")).toContainText(/Catalogue & Produits/i);
    await expect(page.locator("button:has-text('Nouveau produit')")).toBeVisible();

    // Accès aux stocks
    await page.goto("/admin/inventory");
    await expect(page).toHaveURL(/\/admin\/inventory/);
    await expect(page.locator("h1")).toContainText(/Gestion des Stocks/i);
    await expect(page.locator("text=/Air Jordan/i").first()).toBeVisible();
  });

  test("permet l'export des commandes en CSV", async ({ page }) => {
    // Connexion admin
    await page.goto("/auth/login");
    await page.fill("input[name='email'], input#email", "admin@jordandemo.cm");
    await page.fill("input[name='password'], input#password", "AdminJordan2026!");
    await page.click("button[type='submit']");

    // Tester l'endpoint de rapport CSV
    const response = await page.request.get("/api/admin/reports/orders");
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"];
    expect(contentType).toContain("text/csv");
  });
});
