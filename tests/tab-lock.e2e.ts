import { expect, test } from "@playwright/test";

/**
 * Solo first 5: one tab at a time. Two tabs of the game in one browser: the second is told the game is
 * open in another tab and stops saving; F there (Play here) reloads it holding the save, and the first tab
 * then shows the same card. A jump beside them plays, since its save is a throwaway.
 */

test("a second tab stops; Play here takes the save over", async ({ context }) => {
  const first = await context.newPage();
  await first.goto("/");
  // The first tab's game starts at once and holds the save.
  await first.waitForFunction(() => (window as unknown as { game?: unknown }).game !== undefined);
  await first.waitForTimeout(300);
  await expect(first.locator(".other-tab-card")).toBeHidden();

  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator(".other-tab-card")).toBeVisible();
  await expect(second.getByRole("button", { name: /Play here/ })).toBeFocused();
  await second.screenshot({ path: "test-results/tab-lock-card.png" });
  // The second tab writes nothing while the first holds the save.
  const before = await second.evaluate(() => localStorage.getItem("hearthgate.profile.v2"));
  await second.waitForTimeout(300);
  expect(await second.evaluate(() => localStorage.getItem("hearthgate.profile.v2"))).toBe(before);

  // F takes the save over: the second reloads holding it and the first stops.
  await Promise.all([second.waitForEvent("load"), second.keyboard.press("KeyF")]);
  await second.waitForTimeout(300);
  await expect(second.locator(".other-tab-card")).toBeHidden();
  await expect(first.locator(".other-tab-card")).toBeVisible();

  // A jump never asks for the save.
  const jump = await context.newPage();
  await jump.goto("/?jump=crypt-first-room");
  await jump.waitForTimeout(500);
  await expect(jump.locator(".other-tab-card")).toBeHidden();
});
