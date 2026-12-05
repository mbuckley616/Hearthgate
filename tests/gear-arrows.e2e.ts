import { expect, test } from "@playwright/test";

/**
 * Better or worse as an arrow (menus 4's gate): with a bronze sword worn, a steel sword shows an up arrow
 * in the bag on the hero screen, on the store's shelf and in the bag at Marta's stash; a rare shows its gem.
 */
test("a steel sword shows an up arrow beside a worn bronze one, everywhere it appears", async ({ page }) => {
  await page.goto("/?play");
  await page.waitForFunction(() => (window as any).game?.session?.playing && (window as any).game.session.village, null, { timeout: 30_000 });
  await page.evaluate(() => {
    const g = (window as any).game;
    const bag = g.profile.data.bag;
    for (let i = 0; i < bag.length; i++) bag[i] = null;
    g.profile.data.worn.weapon = { uid: "t-bronze", id: "bronze-sword", rarity: "common", perk: null, bonus: null };
    bag[8] = { uid: "t-steel", id: "steel-sword", rarity: "rare", perk: null, bonus: null };
    bag[9] = { uid: "t-old", id: "bronze-sword", rarity: "common", perk: null, bonus: null };
    g.equip.toggleBag();
  });
  const hero = page.locator(".equip:not(.bank):not(.store) .gear-cell.bag");
  await expect(hero.nth(8).locator(".gear-cmp.up svg")).toBeVisible();
  await expect(hero.nth(8).locator(".gear-gem.rare")).toBeVisible();
  await expect(hero.nth(9).locator(".gear-cmp")).toHaveCount(0);
  await page.evaluate(() => {
    const g = (window as any).game;
    g.equip.toggleBag();
    g.store.setStock([{ uid: "", id: "steel-sword", rarity: "common", perk: null, bonus: null }, { uid: "", id: "iron-sword", rarity: "common", perk: null, bonus: null }]);
    g.store.setVisible(true);
  });
  const shelf = page.locator(".store .store-row[data-col=shelf]");
  await expect(shelf.nth(0).locator(".gear-cmp.up")).toBeVisible();
  await expect(shelf.nth(1).locator(".gear-cmp.up")).toBeVisible();
  await page.evaluate(() => {
    const g = (window as any).game;
    g.store.setVisible(false);
    g.profile.data.worn.weapon = { uid: "t-steel2", id: "steel-sword", rarity: "rare", perk: null, bonus: null };
    g.profile.village.tiers.storehouse = Math.max(2, g.profile.village.tiers.storehouse);
    g.bank.setVisible(true);
  });
  // Against a worn rare steel sword the bag's bronze reads worse, at the stash as everywhere.
  const bank = page.locator(".bank [data-area=bag]");
  await expect(bank.nth(9).locator(".gear-cmp.down")).toBeVisible();
  await expect(bank.nth(8).locator(".gear-cmp")).toHaveCount(0);
});
