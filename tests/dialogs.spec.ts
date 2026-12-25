import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("CapacitorStorage.pizzalab-tutorial-v1", "done"));
  await page.goto("/");
});

for (const [trigger, heading] of [
  ["Ricette di casa", "Ricette di casa"],
  ["Pronto soccorso impasto", "Pronto soccorso impasto"],
]) {
  test(`«${trigger}» keeps Tab inside and gives focus back when closed`, async ({ page }) => {
    const button = page.getByRole("button", { name: trigger }).first();
    await button.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: heading });
    await expect(dialog).toBeVisible();
    const inside = () => dialog.evaluate((el) => el.contains(document.activeElement));
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await inside()).toBe(true);
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await inside()).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
  });
}

test("«In cucina» opened before the start says when to begin instead of asking to recalculate", async ({ page }) => {
  await page.getByRole("navigation").getByRole("button", { name: "Nuova pizza", exact: true }).first().click();
  // Tra 10 giorni: il piano parte di sicuro nel futuro.
  const at = new Date(Date.now() + 10 * 86400000);
  const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
  await page.getByLabel("Quando vuoi mangiare?").fill(`${day}T20:00`);
  await page.getByRole("button", { name: "Programma", exact: true }).click();
  await page.getByRole("button", { name: /In cucina/ }).first().click();

  const kitchen = page.getByRole("dialog", { name: "In cucina" });
  await expect(kitchen).toContainText(/Si comincia .+ alle \d\d:\d\d\./);
  await expect(kitchen).toContainText(/tra \d+ giorni/);
  await expect(kitchen).not.toContainText("Sei in anticipo");
  await expect(kitchen.locator(".button.primary")).toHaveCount(1);

  await kitchen.getByText("Vuoi iniziare adesso?").click();
  await expect(kitchen.getByRole("button", { name: "Anticipa l’infornata" })).toBeVisible();
});
