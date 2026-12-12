import { expect, test } from '@playwright/test';
import { depot, driveCourse, pickup } from './drive-course.js';

test.use({ browserName: 'webkit', launchOptions: {}, hasTouch: true, isMobile: true, viewport: { width: 1180, height: 820 } });

test('iPad: accept a call, hook, deliver, and reopen the garage in portrait', async ({ page }) => {
  await page.goto('/');
  await page.locator('#dispatch-call-open').tap();
  await page.locator('#mission-accept').tap();
  await expect(page.locator('#interaction-action')).toBeHidden();
  await driveCourse(page, pickup);
  await page.getByRole('button', { name: 'Hook vehicle' }).tap();
  await expect(page.locator('#mission-guidance')).toContainText('striped bay');
  await driveCourse(page, depot);
  await page.getByRole('button', { name: 'Unload delivery' }).tap();
  await expect(page.locator('#campaign-wallet')).toHaveText('Wallet $160');
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Gas' })).toBeInViewport();
  await page.locator('#garage-open').tap();
  await expect(page.locator('#garage-wallet')).toHaveText('$160');
  await page.locator('#playtest-preview').selectOption('peril');
  await page.locator('#garage-close').tap();
  await expect(page.locator('#dispatch-call-title')).toHaveText('Stranded SUV');
});
