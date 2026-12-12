import { expect, test } from '@playwright/test';

const inspect = page => page.evaluate(() => window.truck.inspect());

async function openGame(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.truck?.inspect().tick > 0);
  await expect(page.getByRole('heading', { name: 'Pine Ridge' })).toBeVisible();
}

test('drive, steer, brake, switch cameras, reset, and reverse from the keyboard', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openGame(page);
  const spawn = await inspect(page);
  const marker = page.locator('#map-truck');
  const startMarker = await marker.getAttribute('transform');

  await page.keyboard.down('w');
  await page.waitForFunction(start => window.truck.inspect().x > start + 0.3, spawn.x);
  await page.keyboard.down('d');
  await page.waitForFunction(start => window.truck.inspect().heading < start - 0.08, spawn.heading);
  await expect(page.locator('#speed')).not.toHaveText('00');
  await expect(marker).not.toHaveAttribute('transform', startMarker);

  await page.keyboard.up('d');
  await page.keyboard.up('w');
  await page.keyboard.down('Space');
  await expect(page.locator('#speed')).toHaveText('00');
  await page.keyboard.up('Space');

  await page.keyboard.press('c');
  await expect(page.getByRole('button', { name: 'Cab', pressed: true })).toBeVisible();
  await page.keyboard.press('r');
  await expect(marker).toHaveAttribute('transform', startMarker);
  await expect(page.getByRole('button', { name: 'Cab', pressed: true })).toBeVisible();
  await page.getByRole('button', { name: 'Chase' }).click();
  await expect(page.getByRole('button', { name: 'Chase', pressed: true })).toBeVisible();

  await page.keyboard.down('s');
  await page.waitForFunction(start => window.truck.inspect().x < start - 0.3, spawn.x);
  await page.keyboard.up('s');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(marker).toHaveAttribute('transform', startMarker);
  expect(errors).toEqual([]);
});

test('live hook can step the paused game and update the displayed state', async ({ page }) => {
  await openGame(page);
  const stepped = await page.evaluate(() => {
    window.truck.pause();
    window.truck.reset();
    window.truck.setCamera('cab');
    return window.truck.step(120, { throttle: 1 });
  });
  expect(stepped.tick).toBe(120);
  await expect(page.locator('#speed')).toHaveText(String(Math.round(stepped.speed * 3.6)));
  await expect(page.getByRole('button', { name: 'Cab', pressed: true })).toBeVisible();
  await page.keyboard.down('w');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await inspect(page)).toEqual(stepped);
  await page.keyboard.up('w');
  await page.evaluate(() => window.truck.resume());
  await expect.poll(async () => (await inspect(page)).tick).toBeGreaterThan(stepped.tick);
});
