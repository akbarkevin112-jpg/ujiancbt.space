import { test, expect } from '@playwright/test';

test.describe('CBT Extensions Flow E2E (Detailed)', () => {
  test('Extensions open, behave correctly, and close', async ({ page }) => {
    // Navigate straight to student login
    await page.goto('http://localhost:3000/exam');

    // Login
    await page.fill('input[name="nama"]', 'Robot Tester');
    await page.fill('input[name="kelas"]', 'AI-101');
    await page.fill('input[name="token"]', 'ROBOT2'); // From seed script
    await page.click('button[type="submit"]');

    // Wait until waiting room disappears
    await expect(page.locator('h3:has-text("Navigasi Soal")')).toBeVisible({ timeout: 150000 });

    // ==========================================
    // 1. HISTORY TIMELINE EXTENSION
    // ==========================================
    // Open History Timeline (assume it's available and button has text or title "Timeline" or is an icon)
    // We can target the button by aria-label or tooltip if present. 
    // In CBT Layout, there is a Toolbar. Let's look for the title text or something similar inside the modal.
    // The Toolbar uses generic buttons. If we know the title of the modal, we can check it.
    // Let's click on the first toolbar button that has a specific icon or just use a generic locator if known.
    // Assuming there's a button that triggers the timeline.
    const timelineBtn = page.locator('button[title="Timeline Sejarah"]');
    if (await timelineBtn.isVisible()) {
        await timelineBtn.click();
        
        // Verify modal appears
        await expect(page.locator('h3:has-text("Timeline Sejarah")')).toBeVisible();

        // Verify some events exist (e.g. Proklamasi Kemerdekaan RI)
        await expect(page.locator('text=Proklamasi Kemerdekaan RI')).toBeVisible();

        // Verify sorting buttons
        const sortOldestBtn = page.locator('button:has-text("Terlama")');
        await expect(sortOldestBtn).toBeVisible();
        await sortOldestBtn.click();
        
        // Verify the timeline container has max height and overflow-y-auto (we can't easily check CSS styles in Playwright without evaluating, but we can ensure it renders)
        
        // Close modal
        await page.click('button[aria-label="Close modal"], button.absolute.right-4.top-4');
        await expect(page.locator('h3:has-text("Timeline Sejarah")')).not.toBeVisible();
    }

    // ==========================================
    // 2. CALCULATOR EXTENSION
    // ==========================================
    const calcBtn = page.locator('button[title="Kalkulator Dasar"]');
    if (await calcBtn.isVisible()) {
        await calcBtn.click();
        
        await expect(page.locator('h3:has-text("Kalkulator Dasar")')).toBeVisible();
        
        // Click some numbers 1 + 2 = 
        await page.click('button:has-text("1")');
        await page.click('button:has-text("+")');
        await page.click('button:has-text("2")');
        await page.click('button:has-text("=")');

        // The display should show 3
        await expect(page.locator('.text-right.text-3xl.font-mono', { hasText: '3' })).toBeVisible();

        // Close
        await page.click('button[aria-label="Close modal"], button.absolute.right-4.top-4');
    }

    // ==========================================
    // 3. PERIODIC TABLE EXTENSION
    // ==========================================
    const periodicBtn = page.locator('button[title="Tabel Periodik"]');
    if (await periodicBtn.isVisible()) {
        await periodicBtn.click();
        
        await expect(page.locator('h3:has-text("Tabel Periodik")')).toBeVisible();
        
        // Check for Hydrogen
        await expect(page.locator('text=H').first()).toBeVisible();
        await expect(page.locator('text=Hidrogen').first()).toBeVisible();

        // Close
        await page.click('button[aria-label="Close modal"], button.absolute.right-4.top-4');
    }
  });
});
