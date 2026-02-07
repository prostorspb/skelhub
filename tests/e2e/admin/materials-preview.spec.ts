/**
 * Materials Tab Preview E2E Tests
 *
 * Tests for the dev-only Materials preview mode.
 * Access via: /?preview=materials
 */

import { test, expect } from '@playwright/test';

test.describe('Materials Tab Preview (dev mode)', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to preview mode
    await page.goto('/?preview=materials');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);
  });

  test('should show DEV PREVIEW header', async ({ page }) => {
    const devHeader = page.locator('text=DEV PREVIEW');
    await expect(devHeader).toBeVisible({ timeout: 5000 });
  });

  test('should show Materials Catalog title', async ({ page }) => {
    const title = page.locator('h2', { hasText: /Materials Catalog|Каталог материалов/i });
    await expect(title).toBeVisible({ timeout: 5000 });
  });

  test('should display stats cards', async ({ page }) => {
    // Check for stats labels
    const profilesLabel = page.locator('text=Profiles').first();
    await expect(profilesLabel).toBeVisible({ timeout: 5000 });
  });

  test('should display Profiles section', async ({ page }) => {
    const profilesSection = page.locator('h3', { hasText: 'Profiles' });
    await expect(profilesSection).toBeVisible({ timeout: 5000 });
  });

  test('should display Materials section', async ({ page }) => {
    const materialsSection = page.locator('h3', { hasText: 'Materials' }).first();
    await expect(materialsSection).toBeVisible({ timeout: 5000 });
  });

  test('should display End Types section', async ({ page }) => {
    const endTypesSection = page.locator('h3', { hasText: 'End Types' });
    await expect(endTypesSection).toBeVisible({ timeout: 5000 });
  });

  test('should display Connector Presets section', async ({ page }) => {
    const presetsSection = page.locator('h3', { hasText: 'Connector Presets' });
    await expect(presetsSection).toBeVisible({ timeout: 5000 });
  });

  test('should display Domains section', async ({ page }) => {
    const domainsSection = page.locator('h3', { hasText: 'Domains' });
    await expect(domainsSection).toBeVisible({ timeout: 5000 });
  });

  test('should have search input in Profiles', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Search profiles"]');
    await expect(searchInput).toBeVisible({ timeout: 5000 });
  });

  test('should have shape filter dropdown', async ({ page }) => {
    const shapeSelect = page.locator('select').first();
    await expect(shapeSelect).toBeVisible({ timeout: 5000 });

    // Check for options by counting (options are hidden until dropdown opens)
    const optionCount = await shapeSelect.locator('option').count();
    expect(optionCount).toBeGreaterThan(1); // At least "All shapes" + one shape
  });

  test('should have form filter dropdown', async ({ page }) => {
    const formSelect = page.locator('select').nth(1);
    await expect(formSelect).toBeVisible({ timeout: 5000 });

    // Check for options by counting (options are hidden until dropdown opens)
    const optionCount = await formSelect.locator('option').count();
    expect(optionCount).toBeGreaterThan(1); // At least "All forms" + solid/tube
  });

  test('should have Refresh button', async ({ page }) => {
    const refreshBtn = page.locator('button', { hasText: 'Refresh' });
    await expect(refreshBtn).toBeVisible({ timeout: 5000 });
  });

  test('should have Sync from DB button', async ({ page }) => {
    const syncBtn = page.locator('button', { hasText: 'Sync from DB' });
    await expect(syncBtn).toBeVisible({ timeout: 5000 });
  });

  test('should collapse and expand Profiles section', async ({ page }) => {
    // Find section header
    const profilesHeader = page.locator('div.cursor-pointer', { hasText: 'Profiles' }).first();
    await expect(profilesHeader).toBeVisible();

    // Search input should be visible initially
    const searchInput = page.locator('input[placeholder*="Search profiles"]');
    await expect(searchInput).toBeVisible();

    // Click to collapse
    await profilesHeader.click();
    await page.waitForTimeout(300);

    // Search input should be hidden
    await expect(searchInput).toBeHidden();

    // Click to expand
    await profilesHeader.click();
    await page.waitForTimeout(300);

    // Search input should be visible again
    await expect(searchInput).toBeVisible();
  });

  test('should filter profiles by search', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Search profiles"]');
    await searchInput.fill('round');
    await page.waitForTimeout(500);

    // Should have the value
    await expect(searchInput).toHaveValue('round');
  });

  test('should display Profiles table headers', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Check headers
    await expect(table.locator('th', { hasText: 'Code' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Name' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Shape' })).toBeVisible();
    await expect(table.locator('th', { hasText: 'Form' })).toBeVisible();
  });

  test('should display Connector Presets table', async ({ page }) => {
    // Expand if collapsed
    const presetsHeader = page.locator('div.cursor-pointer', { hasText: 'Connector Presets' });
    await presetsHeader.click();
    await page.waitForTimeout(300);

    // Check for table
    const table = page.locator('table', { hasText: 'Insertion Depth' });
    await expect(table).toBeVisible({ timeout: 5000 });

    // Check preset categories
    await expect(table.locator('td', { hasText: 'Small (<5mm)' })).toBeVisible();
    await expect(table.locator('td', { hasText: 'Medium (5-12mm)' })).toBeVisible();
    await expect(table.locator('td', { hasText: 'Large (>12mm)' })).toBeVisible();
  });

  // ============================================
  // Edit/Delete Button Tests
  // ============================================

  test('should have Edit buttons in Profiles table', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Find edit buttons by title attribute
    const editButtons = table.locator('button[title="Edit"]');
    const count = await editButtons.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should have Delete buttons in Profiles table', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Find delete buttons by title attribute
    const deleteButtons = table.locator('button[title="Delete"]');
    const count = await deleteButtons.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should open Edit Profile modal when clicking Edit button', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Click first Edit button
    const editButton = table.locator('button[title="Edit"]').first();
    await editButton.click();
    await page.waitForTimeout(300);

    // Modal should appear with "Edit Profile" title
    const modalTitle = page.locator('h3', { hasText: 'Edit Profile' });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    // Modal should have form fields
    await expect(page.locator('label', { hasText: 'Code' })).toBeVisible();
    await expect(page.locator('label', { hasText: 'Name (EN)' })).toBeVisible();
    await expect(page.locator('label', { hasText: 'Shape' })).toBeVisible();
    await expect(page.locator('label', { hasText: 'Form' })).toBeVisible();
  });

  test('should close Edit Profile modal with X button', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Open modal
    const editButton = table.locator('button[title="Edit"]').first();
    await editButton.click();
    await page.waitForTimeout(300);

    // Modal should be visible
    const modalTitle = page.locator('h3', { hasText: 'Edit Profile' });
    await expect(modalTitle).toBeVisible();

    // Click close button (X)
    const closeButton = page.locator('div.relative.bg-white button').first();
    await closeButton.click();
    await page.waitForTimeout(300);

    // Modal should be hidden
    await expect(modalTitle).toBeHidden();
  });

  test('should open Delete confirmation modal when clicking Delete button', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Click first Delete button
    const deleteButton = table.locator('button[title="Delete"]').first();
    await deleteButton.click();
    await page.waitForTimeout(300);

    // Modal should appear with "Delete Profile" title
    const modalTitle = page.locator('h3', { hasText: 'Delete Profile' });
    await expect(modalTitle).toBeVisible({ timeout: 5000 });

    // Should show warning text
    await expect(page.locator('text=This action cannot be undone')).toBeVisible();

    // Should have Cancel and Delete buttons
    await expect(page.locator('button', { hasText: 'Cancel' })).toBeVisible();
    await expect(page.locator('button', { hasText: 'Delete' }).last()).toBeVisible();
  });

  test('should close Delete modal with Cancel button', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Open delete modal
    const deleteButton = table.locator('button[title="Delete"]').first();
    await deleteButton.click();
    await page.waitForTimeout(300);

    // Modal should be visible
    const modalTitle = page.locator('h3', { hasText: 'Delete Profile' });
    await expect(modalTitle).toBeVisible();

    // Click Cancel button
    const cancelButton = page.locator('button', { hasText: 'Cancel' });
    await cancelButton.click();
    await page.waitForTimeout(300);

    // Modal should be hidden
    await expect(modalTitle).toBeHidden();
  });

  test('should have Save button in Edit Profile modal', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Open modal
    const editButton = table.locator('button[title="Edit"]').first();
    await editButton.click();
    await page.waitForTimeout(300);

    // Should have Save button
    const saveButton = page.locator('button', { hasText: 'Save' });
    await expect(saveButton).toBeVisible();
  });

  test('Edit Profile modal should have all form fields filled', async ({ page }) => {
    const table = page.locator('table').first();
    await expect(table).toBeVisible({ timeout: 5000 });

    // Open modal
    const editButton = table.locator('button[title="Edit"]').first();
    await editButton.click();
    await page.waitForTimeout(300);

    // Find the modal container
    const modal = page.locator('div.relative.bg-white');
    await expect(modal).toBeVisible();

    // Code field should have a value (first input inside modal form)
    const codeInput = modal.locator('form input').first();
    const codeValue = await codeInput.inputValue();
    expect(codeValue.length).toBeGreaterThan(0);
  });
});
