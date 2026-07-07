import { expect, test } from '@playwright/test';

const ADMIN_EMAIL = 'admin@localhost.com';
const ADMIN_PASSWORD = 'changeme123';
const SHORT_CODE = `e2e-${Date.now()}`;
const DESTINATION_URL = 'http://localhost:3000/about';

test.describe('URL Shortener MVP', () => {
  test('supports create, redirect, analytics, and plugin disable/reenable', async ({ page }) => {
    await page.goto('/admin/login');
    await page.getByRole('textbox', { name: /^email$/i }).fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/admin(\/?$|\?)/);

    await page.goto('/admin/url-shortener/links');
    await expect(page.getByRole('heading', { name: /URL Shortener Links/i })).toBeVisible();

    await page.getByLabel(/Custom code/i).fill(SHORT_CODE);
    await page.getByLabel(/Destination URL/i).fill(DESTINATION_URL);
    await page.getByRole('button', { name: /create link/i }).click();

    await expect(page.getByText(`/${SHORT_CODE}`)).toBeVisible();
    await expect(page.getByText('1 clicks')).toBeVisible({ timeout: 10_000 });

    const redirectResponse = await page.goto(`/s/${SHORT_CODE}`);
    expect(redirectResponse?.status()).toBeGreaterThanOrEqual(300);
    expect(redirectResponse?.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByRole('heading', { name: /About/i })).toBeVisible();

    await page.goto('/admin/url-shortener/overview');
    await expect(page.getByText('1')).toBeVisible();

    await page.goto('/admin/plugins');
    const urlShortenerToggle = page.getByLabel(/Toggle URL Shortener/i);
    await expect(urlShortenerToggle).toBeChecked();
    await urlShortenerToggle.uncheck();

    const disabledResponse = await page.goto(`/s/${SHORT_CODE}`);
    expect(disabledResponse?.status()).toBe(404);

    await urlShortenerToggle.check();

    await page.goto('/admin/url-shortener/links');
    await expect(page.getByText(`/${SHORT_CODE}`)).toBeVisible();
  });
});
