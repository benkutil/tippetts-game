import { expect, test } from '@playwright/test';
import { depot, driveCourse, pickup } from './drive-course.js';

const inspect = page => page.evaluate(() => window.truck.inspect().campaign);

async function completeCall(page, panel) {

  await page.keyboard.press('j');
  await expect(panel.getByText('Dead hatchback', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Accept call' }).click();
  await expect(panel).not.toBeVisible();
  expect((await inspect(page)).mission.phase).toBe('search');
  await page.keyboard.press('g');
  await expect(panel).not.toBeVisible();

  await driveCourse(page, pickup);
  expect((await inspect(page)).interaction).toBe('hook');
  await page.keyboard.press('e');
  expect((await inspect(page)).mission.phase).toBe('towing');
  await driveCourse(page, depot);
  expect((await inspect(page)).interaction).toBe('unload');
  await page.keyboard.press('e');
  await page.keyboard.press('e');
}

test('rescue the hatchback and keep purchased parts and vehicles after a reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.waitForFunction(() => window.truck?.inspect().tick > 0);
  await page.keyboard.press('g');
  const panel = page.getByRole('dialog');
  const currentTruck = panel.getByRole('region', { name: 'Current truck and installed' }).getByRole('heading');
  await expect(currentTruck).toHaveText('Yard Wrecker');
  await expect(panel.getByRole('button', { name: 'Buy $90', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');

  await completeCall(page, panel);
  expect((await inspect(page)).wallet).toBe(160);
  expect((await inspect(page)).deliveries).toBe(1);

  await page.keyboard.press('g');
  await panel.getByRole('button', { name: 'Buy $90', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Installed', exact: true })).toBeDisabled();
  expect((await inspect(page)).wallet).toBe(70);
  await page.keyboard.press('Escape');
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('r');
    await completeCall(page, panel);
  }
  await page.keyboard.press('g');
  await panel.getByRole('button', { name: 'Buy $320', exact: true }).click();
  await expect(currentTruck).toHaveText('Integrated Self-Loader');
  await panel.getByRole('button', { name: 'Switch to Yard Wrecker', exact: true }).click();
  await expect(currentTruck).toHaveText('Yard Wrecker');
  await panel.getByRole('button', { name: 'Switch to Integrated Self-Loader', exact: true }).click();
  await page.reload();
  await page.waitForFunction(() => window.truck?.inspect().tick > 0);
  const restored = await inspect(page);
  expect(restored.wallet).toBe(70);
  expect(restored.ownedComponents).toContain('centering-crossbar');
  expect(restored.truckId).toBe('self-loader');
  expect(restored.deliveries).toBe(3);
  expect(restored.mission.phase).toBe('offered');
  expect(errors).toEqual([]);
});

test('the garage switches the local Peril preview and the SUV call shows real ford conditions', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.truck?.inspect().tick > 0);
  const panel = page.getByRole('dialog');
  const preview = panel.getByLabel('Preview', { exact: true });
  await page.keyboard.press('g');
  await expect(preview).toHaveValue('off');
  await preview.selectOption('peril');
  await page.reload();
  await page.waitForFunction(() => window.truck?.inspect().tick > 0);

  await page.keyboard.press('j');
  await expect(panel.getByText('Stranded SUV', { exact: true })).toBeVisible();
  await expect(panel.locator('#dispatch-peril-briefing')).toContainText(/paved loop.*blue posts.*steep loose gravel/i);
  await panel.getByRole('button', { name: 'Accept call' }).click();
  await expect(page.locator('#peril-condition')).toContainText('100%');
  await driveCourse(page, [[-8, 10, 2], [10, -4, 1.6], [10, -10, 1.5]]);
  await expect(page.locator('#peril-warning')).toContainText('Shallow ford');
  expect((await inspect(page)).peril.fuel).toBeGreaterThan(1);

  await page.keyboard.press('r');
  await page.keyboard.press('g');
  await expect(preview).toHaveValue('peril');
  await preview.selectOption('off');
  await page.keyboard.press('Escape');
  await expect(page.locator('#peril-readout')).toBeHidden();
  await page.keyboard.press('j');
  await expect(panel.getByText('Dead hatchback', { exact: true })).toBeVisible();
  await expect(panel.locator('#dispatch-peril-briefing')).toBeHidden();
});

