import { expect, test } from '@playwright/test';

const landscape = { width: 1180, height: 820 };
test.use({ viewport: landscape, hasTouch: true, isMobile: true });

async function open(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.truck?.inspect().tick > 0);
}

// Playwright's touchscreen.tap can't hold multiple contacts across frames.
async function fingers(page) {
  const session = await page.context().newCDPSession(page);
  return async (type, ...names) => {
    const touchPoints = await Promise.all(names.map(async (name, id) => {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox();
      return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    }));
    await session.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
}

test('iPad: steer while powering, brake, reverse and release all contacts on interruption', async ({ page }) => {
  await open(page);
  const touch = await fingers(page);
  const start = await page.evaluate(() => window.truck.inspect());
  await touch('touchStart', 'Gas', 'Steer right');
  await page.waitForFunction(heading => window.truck.inspect().heading < heading - 0.05, start.heading);
  await touch('touchEnd');
  await touch('touchStart', 'Brake');
  await page.waitForFunction(() => window.truck.inspect().speed === 0);
  await touch('touchEnd');
  await touch('touchStart', 'Reverse', 'Steer left');
  await page.waitForFunction(() => {
    const { speed, steering } = window.truck.inspect();
    return speed < -0.3 && steering < 0;
  });
  await touch('touchCancel');
  await page.waitForFunction(() => {
    const { speed, steering } = window.truck.inspect();
    return speed === 0 && steering === 0;
  });
  await touch('touchStart', 'Gas');
  await page.waitForFunction(() => window.truck.inspect().speed > 0.3);
  const tick = await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    return window.truck.inspect().tick;
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await page.evaluate(() => window.truck.inspect().tick)).toBe(tick);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(() => window.truck.inspect().speed === 0);
  await touch('touchEnd');
  await page.locator('#reset').tap();
  expect(await page.evaluate(() => window.truck.inspect().x)).toBe(start.x);
});

test('iPad: turn on frame rate, rotate while driving and switch views in portrait', async ({ page }) => {
  await open(page);
  await expect(page.locator('#fps')).toBeHidden();
  await page.locator('#modes-open').tap();
  await page.locator('#show-fps').tap();
  await page.locator('#modes-close').tap();
  await expect(page.locator('#fps')).toHaveText(/^\d+ FPS$/);
  const touch = await fingers(page);
  await touch('touchStart', 'Gas');
  await page.waitForFunction(() => window.truck.inspect().speed > 0.3);
  await page.setViewportSize({ width: 744, height: 1133 });
  await page.waitForFunction(() => window.truck.inspect().speed === 0);
  await touch('touchEnd');
  await page.getByRole('button', { name: 'Cab' }).tap();
  await expect(page.getByRole('button', { name: 'Cab', pressed: true })).toBeVisible();
  await touch('touchStart', 'Gas', 'Steer left');
  await page.waitForFunction(() => window.truck.inspect().steering < 0 && window.truck.inspect().speed > 0);
  await touch('touchEnd');
});

test('iPhone: rotate to drive, accept a call and use both thumbs on a short screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await expect(page.locator('.rotate-hint')).toBeVisible();
  await page.setViewportSize({ width: 667, height: 320 });
  await expect(page.locator('.rotate-hint')).toBeHidden();
  await page.locator('#dispatch-call-open').tap();
  await page.locator('#mission-accept').tap();
  await expect(page.locator('#mission-guidance')).toBeInViewport();
  const touch = await fingers(page);
  await touch('touchStart', 'Gas', 'Steer right');
  await page.waitForFunction(() => window.truck.inspect().steering > 0 && window.truck.inspect().speed > 0);
  await touch('touchEnd');
  await page.locator('#reset').tap();
  await expect(page.locator('#dispatch-call-open')).toBeVisible();
});
