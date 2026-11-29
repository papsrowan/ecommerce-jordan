import { test, expect } from "@playwright/test";

test.describe("E2E - Tunnel Panier, Code Promo et Commande", () => {
  test("ajoute un article au panier et consulte le panier dynamique", async ({ page }) => {
    // 1. Ouvrir la fiche produit
    await page.goto("/products/air-jordan-1-retro-high-og-chicago");

    // 2. Sélectionner une pointure disponible
    const sizeButton = page.locator("button:has-text('EU 42')").first();
    if (await sizeButton.isVisible()) {
      await sizeButton.click();
    }

    // 3. Cliquer sur Ajouter au panier
    const addBtn = page.locator("button:has-text('Ajouter au panier')");
    await addBtn.click();

    // 4. Notification Toast ou redirection
    await expect(page.locator("text=/Ajouté au panier/i").first()).toBeVisible({ timeout: 5000 });

    // 5. Naviguer vers la page panier
    await page.goto("/cart");
    await expect(page.locator("h1")).toContainText(/Panier/i);
    await expect(page.locator("text=/Air Jordan 1/i").first()).toBeVisible();

    // Bouton de passage à la caisse actif
    const checkoutLink = page.locator("a[href='/checkout'], button:has-text('Commander')").first();
    await expect(checkoutLink).toBeVisible();
  });

  test("complète le tunnel de commande avec paiement à la livraison (COD)", async ({ page }) => {
    // 1. Ajouter au préalable un article
    await page.goto("/products/air-jordan-4-retro-military-black");
    const sizeBtn = page.locator("button:has-text('EU 42')").first();
    if (await sizeBtn.isVisible()) {
      await sizeBtn.click();
    }
    await page.locator("button:has-text('Ajouter au panier')").click();
    await page.waitForTimeout(1000);

    // 2. Aller au Checkout
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/checkout/);

    // 3. Remplir les informations de livraison
    await page.fill("input[name='fullName'], input#fullName", "Samuel Eto'o");
    await page.fill("input[name='phone'], input#phone", "+237699112233");
    await page.fill("input[name='streetLine1'], input#streetLine1", "Avenue de l'Indépendance, Bonanjo");
    await page.fill("input[name='city'], input#city", "Douala");

    // 4. Sélectionner le paiement à la livraison (COD)
    const codRadio = page.locator("label:has-text('Paiement à la livraison'), input[value='CASH_ON_DELIVERY']").first();
    await codRadio.click();

    // 5. Valider la commande
    const submitBtn = page.locator("button:has-text('Confirmer la commande'), button:has-text('Payer')").first();
    await submitBtn.click();

    // 6. Vérifier la confirmation de la commande
    await expect(page).toHaveURL(/\/checkout\/status\//, { timeout: 20000 });
    await expect(page.locator("text=/Commande confirmée|Merci pour votre commande/i").first()).toBeVisible();
    await expect(page.locator("text=/ORD-/i").first()).toBeVisible();
  });
});
