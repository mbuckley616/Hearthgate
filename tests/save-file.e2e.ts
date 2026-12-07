import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

/**
 * Solo first 5's gate: Settings exports the save as one file, storage is cleared, the file is imported (after
 * its confirm, reached by keys), and the same hero, bag and village are back after the reload. A file that is
 * not a save is turned down in words and changes nothing.
 */
const hero = {
  version: 2,
  xp: { sword: 0, bow: 1200, staff: 0 },
  bag: [{ uid: "b-1", id: "ash-staff", rarity: "rare", perk: null, bonus: null }],
  worn: { weapon: { uid: "w-1", id: "oak-bow", rarity: "common", perk: null, bonus: null } },
  runs: 3,
  wins: 1,
  coin: 456,
  name: "Fenwick",
  heroClass: "ranger",
};

test("export, clear, import: the same hero, bag and village", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((h) => {
    localStorage.clear();
    localStorage.setItem("hearthgate.profile.v2", JSON.stringify(h));
  }, hero);
  await page.reload();
  const before = await page.evaluate(() => ({ hero: localStorage.getItem("hearthgate.profile.v2"), village: localStorage.getItem("hearthgate.village.v1") }));
  expect(JSON.parse(before.hero!).name).toBe("Fenwick");

  await page.getByRole("button", { name: "Settings" }).first().click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export save" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^hearthgate-Fenwick-\d{4}-\d\d-\d\d\.json$/);
  const path = await file.path();
  const text = readFileSync(path, "utf8");
  expect(JSON.parse(text).keys["hearthgate.profile.v2"]).toBeTruthy();

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem("hearthgate.profile.v2") ?? "")).not.toContain("Fenwick");

  // Not a save: refused in words, nothing changed.
  await page.getByRole("button", { name: "Settings" }).first().click();
  const stored = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  let chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import save" }).click();
  await (await chooser).setFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from('{"hello":1}') });
  await expect(page.locator(".settings-save-line")).toHaveText("That file is not a Hearthgate save.");
  expect(await page.evaluate(() => JSON.stringify(Object.entries(localStorage)))).toBe(stored);

  // The real file: a confirm, answered by keys, then the reload.
  chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import save" }).click();
  await (await chooser).setFiles(path);
  await expect(page.getByRole("button", { name: "Replace my save" })).toBeFocused();
  await page.screenshot({ path: "test-results/save-file-confirm.png" });
  await Promise.all([page.waitForEvent("load"), page.keyboard.press("Enter")]);
  const after = await page.evaluate(() => ({ hero: localStorage.getItem("hearthgate.profile.v2"), village: localStorage.getItem("hearthgate.village.v1") }));
  expect(after).toEqual(before);
});
