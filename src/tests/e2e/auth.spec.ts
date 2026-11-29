import { test, expect } from "@playwright/test";

test.describe("E2E - Authentification et Sécurité des Sessions", () => {
  const timestamp = Date.now();
  const testEmail = `e2e_user_${timestamp}@jordandemo.cm`;
  const testPassword = "Password123!";

  test("affiche la page de connexion avec les champs requis", async ({ page }) => {
    await page.goto("/auth/login");
    await expect(page).toHaveTitle(/Connexion|Jordan Store/i);
    await expect(page.locator("input[name='email'], input#email")).toBeVisible();
    await expect(page.locator("input[name='password'], input#password")).toBeVisible();
    await expect(page.locator("button[type='submit']")).toBeVisible();
  });

  test("échoue proprement avec des identifiants invalides", async ({ page }) => {
    await page.goto("/auth/login");
    await page.fill("input[name='email'], input#email", "inconnu@jordandemo.cm");
    await page.fill("input[name='password'], input#password", "FauxMotDePasse123!");
    await page.click("button[type='submit']");

    // Message d'erreur visible dans l'alerte ou le toast
    await expect(
      page.locator("text=/Identifiants invalides|Erreur de connexion|invalide/i").first()
    ).toBeVisible({ timeout: 10000 });
  });

  test("permet l'inscription d'un nouvel utilisateur", async ({ page }) => {
    await page.goto("/auth/register");
    await page.fill("input[name='firstName'], input#firstName", "Kylian");
    await page.fill("input[name='lastName'], input#lastName", "Mbappe");
    await page.fill("input[name='email'], input#email", testEmail);
    await page.fill("input[name='password'], input#password", testPassword);
    await page.fill("input[name='confirmPassword'], input#confirmPassword", testPassword);
    await page.click("button[type='submit']");

    // Redirection vers /account ou accueil après inscription réussie
    await expect(page).toHaveURL(/\/(account|auth\/login)/, { timeout: 15000 });
  });

  test("connecte l'administrateur de test et vérifie la session", async ({ page }) => {
    await page.goto("/auth/login");
    await page.fill("input[name='email'], input#email", "admin@jordandemo.cm");
    await page.fill("input[name='password'], input#password", "AdminJordan2026!");
    await page.click("button[type='submit']");

    // Redirection vers le profil ou l'administration
    await page.waitForURL(/\/(admin|account)/, { timeout: 15000 });
    expect(page.url()).toMatch(/\/(admin|account)/);
  });
});
