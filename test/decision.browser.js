import { expect, test } from '@playwright/test';

test('worksheet presets and custom priorities change the recommendation without inventing a winner', async ({ page }) => {
  await page.goto('/tow-game-decision.html');
  const winner = page.locator('#winner-name');
  await expect(winner).toHaveText('Schema-validated JSON');
  await page.locator('[data-preset=shared]').click();
  await expect(winner).toHaveText('Sheets → offline JSON');
  await page.locator('[data-preset=godot]').click();
  await expect(winner).toHaveText('Godot custom Resources');
  await page.locator('#reset').click();
  await expect(winner).toHaveText('No priorities selected');
  await page.locator('#weight-git').press('ArrowRight');
  await page.locator('#weight-authoring').press('ArrowRight');
  await expect(page.locator('#winner-label')).toHaveText('Tie for the lead');
  await page.setViewportSize({ width: 375, height: 720 });
  await expect(winner).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
