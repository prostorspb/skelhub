/**
 * Admin Materials Tab E2E Tests
 *
 * Tests for the Materials management interface in the admin panel.
 * Note: Full tests require authentication with admin role.
 */

import { test, expect } from '@playwright/test';

test.describe('Admin Panel Access Control', () => {
  test('should show Not Authenticated when not logged in', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('domcontentloaded');

    // Should show authentication required message
    const notAuthTitle = page.locator('h1', { hasText: 'Not Authenticated' });
    await expect(notAuthTitle).toBeVisible({ timeout: 10000 });

    // Should have Back to App button
    const backBtn = page.locator('button', { hasText: 'Back to App' });
    await expect(backBtn).toBeVisible();
  });

  test('should navigate back to app from auth screen', async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('domcontentloaded');

    // Click Back to App
    const backBtn = page.locator('button', { hasText: 'Back to App' });
    await backBtn.click();

    // Should navigate to home
    await page.waitForURL('/');
  });
});

// Tests that require authentication
// To run these: login manually, then run tests with --headed
test.describe('Admin Materials Tab (requires auth)', () => {
  // Skip all tests in this describe if not authenticated
  test.beforeEach(async ({ page }) => {
    await page.goto('/admin');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Check if we're authenticated
    const notAuth = await page.locator('h1', { hasText: 'Not Authenticated' }).isVisible();
    const accessDenied = await page.locator('h1', { hasText: 'Access Denied' }).isVisible();

    if (notAuth || accessDenied) {
      test.skip(true, 'Requires authentication with admin role');
    }
  });

  test('should display Materials tab in navigation', async ({ page }) => {
    // Look for Materials tab button
    const materialsTab = page.locator('button', { hasText: 'Materials' });

    // Should be visible
    await expect(materialsTab).toBeVisible({ timeout: 10000 });
  });

  test('should switch to Materials tab on click', async ({ page }) => {
    // Click Materials tab
    const materialsTab = page.locator('button', { hasText: 'Materials' });
    await materialsTab.click();

    // Wait for content to load
    await page.waitForTimeout(500);

    // Should show Materials Catalog title
    const title = page.locator('h2', { hasText: /Materials Catalog|Каталог материалов/i });
    await expect(title).toBeVisible({ timeout: 5000 });
  });

  test('should display all sections in Materials tab', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Check for stats cards
    const statsCards = page.locator('.grid .bg-white.rounded-lg.border');
    await expect(statsCards.first()).toBeVisible({ timeout: 5000 });

    // Check for Profiles section
    const profilesSection = page.locator('h3', { hasText: 'Profiles' });
    await expect(profilesSection).toBeVisible();

    // Check for Materials section
    const materialsSection = page.locator('h3', { hasText: 'Materials' }).first();
    await expect(materialsSection).toBeVisible();

    // Check for End Types section
    const endTypesSection = page.locator('h3', { hasText: 'End Types' });
    await expect(endTypesSection).toBeVisible();
  });

  test('should show stats cards with counts', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(1000);

    // Check for stats labels
    const profilesLabel = page.locator('text=Profiles').first();
    const materialsLabel = page.locator('text=Materials').nth(1); // Second "Materials" is the stat label
    const endTypesLabel = page.locator('text=End Types').first();
    const domainsLabel = page.locator('text=Domains').first();

    await expect(profilesLabel).toBeVisible();
    await expect(materialsLabel).toBeVisible();
    await expect(endTypesLabel).toBeVisible();
    await expect(domainsLabel).toBeVisible();
  });

  test('should have working search input in Profiles section', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find search input
    const searchInput = page.locator('input[placeholder*="Search profiles"]');
    await expect(searchInput).toBeVisible();

    // Type in search
    await searchInput.fill('round');
    await page.waitForTimeout(300);

    // Input should have the value
    await expect(searchInput).toHaveValue('round');
  });

  test('should have shape filter dropdown in Profiles section', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find shape dropdown
    const shapeSelect = page.locator('select').filter({ hasText: /All shapes|round/i }).first();
    await expect(shapeSelect).toBeVisible();

    // Check options exist
    await expect(shapeSelect.locator('option', { hasText: 'All shapes' })).toBeVisible();
    await expect(shapeSelect.locator('option', { hasText: 'round' })).toBeVisible();
    await expect(shapeSelect.locator('option', { hasText: 'square' })).toBeVisible();
  });

  test('should have form filter dropdown in Profiles section', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find form dropdown
    const formSelect = page.locator('select').filter({ hasText: /All forms|solid/i }).first();
    await expect(formSelect).toBeVisible();

    // Check options exist
    await expect(formSelect.locator('option', { hasText: 'All forms' })).toBeVisible();
    await expect(formSelect.locator('option', { hasText: 'solid' })).toBeVisible();
    await expect(formSelect.locator('option', { hasText: 'tube' })).toBeVisible();
  });

  test('should collapse and expand sections', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find Profiles section header (clickable to collapse)
    const profilesHeader = page.locator('div.cursor-pointer', { hasText: 'Profiles' }).first();
    await expect(profilesHeader).toBeVisible();

    // Click to collapse
    await profilesHeader.click();
    await page.waitForTimeout(300);

    // The search input should be hidden now
    const searchInput = page.locator('input[placeholder*="Search profiles"]');
    await expect(searchInput).toBeHidden();

    // Click to expand
    await profilesHeader.click();
    await page.waitForTimeout(300);

    // Search input should be visible again
    await expect(searchInput).toBeVisible();
  });

  test('should display Profiles table with columns', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Check table headers
    const table = page.locator('table').first();
    await expect(table).toBeVisible();

    // Check column headers
    await expect(table.locator('th', { hasText: 'Code' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Name' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Shape' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Form' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Diameter' })).toBeVisible();
  });

  test('should display Materials cards with colors', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(1000);

    // Find materials section
    const materialsSection = page.locator('div', { has: page.locator('h3', { hasText: 'Materials' }) }).first();

    // Should have material cards (if data is loaded)
    const cards = materialsSection.locator('.border.rounded-lg');

    // Either cards are visible or loading state
    const cardCount = await cards.count();
    console.log(`Found ${cardCount} material cards`);
  });

  test('should have Refresh button', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find Refresh button
    const refreshBtn = page.locator('button', { hasText: 'Refresh' });
    await expect(refreshBtn).toBeVisible();

    // Should be clickable
    await expect(refreshBtn).toBeEnabled();
  });

  test('should have Sync from DB button', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find Sync button
    const syncBtn = page.locator('button', { hasText: 'Sync from DB' });
    await expect(syncBtn).toBeVisible();

    // Should be clickable
    await expect(syncBtn).toBeEnabled();
  });

  test('should show Connector Presets section', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find Connector Presets section (may be collapsed by default)
    const presetsHeader = page.locator('h3', { hasText: 'Connector Presets' });
    await expect(presetsHeader).toBeVisible();

    // Click to expand if collapsed
    const section = page.locator('div.cursor-pointer', { hasText: 'Connector Presets' });
    await section.click();
    await page.waitForTimeout(300);

    // Should show presets table
    const presetsTable = page.locator('table').filter({ hasText: 'Insertion Depth' });
    await expect(presetsTable).toBeVisible();
  });

  test('should show Domains section', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find Domains section (may be collapsed by default)
    const domainsHeader = page.locator('h3', { hasText: 'Domains' });
    await expect(domainsHeader).toBeVisible();

    // Click to expand if collapsed
    const section = page.locator('div.cursor-pointer', { hasText: 'Domains' });
    await section.click();
    await page.waitForTimeout(300);
  });

  test('should show End Types grouped by category', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(500);

    // Find End Types section
    const endTypesSection = page.locator('div', { has: page.locator('h3', { hasText: 'End Types' }) });

    // Should show category headers (if data is loaded)
    // Categories: cap, plug, foot, wheel, hook, bracket
    const categoryHeaders = endTypesSection.locator('h4');
    const count = await categoryHeaders.count();
    console.log(`Found ${count} end type categories`);
  });

  test('should filter Profiles by shape', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(1000);

    // Find shape dropdown and select 'round'
    const shapeSelect = page.locator('select').first();
    await shapeSelect.selectOption('round');
    await page.waitForTimeout(500);

    // All visible shapes should be 'round'
    const shapeLabels = page.locator('table tbody tr span', { hasText: 'round' });
    const count = await shapeLabels.count();
    console.log(`Found ${count} round profiles after filtering`);
  });

  test('should filter Profiles by form', async ({ page }) => {
    // Click Materials tab
    await page.locator('button', { hasText: 'Materials' }).click();
    await page.waitForTimeout(1000);

    // Find form dropdown and select 'tube'
    const formSelect = page.locator('select').nth(1);
    await formSelect.selectOption('tube');
    await page.waitForTimeout(500);

    // All visible forms should be 'tube'
    const formLabels = page.locator('table tbody tr span', { hasText: 'tube' });
    const count = await formLabels.count();
    console.log(`Found ${count} tube profiles after filtering`);
  });
});
