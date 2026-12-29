import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR =
  'C:\\Users\\Shayan Chakraborty\\.gemini\\antigravity\\brain\\497394c7-cc8a-456b-b95e-41af60d0efd3';

function attachErrorGuards(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return {
    assertNoErrors: () => {
      expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
      expect(pageErrors, `Uncaught page errors: ${pageErrors.join('; ')}`).toEqual([]);
    },
  };
}

async function assertNoHorizontalOverflow(page: Page) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    dims.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${dims.scrollWidth} > innerWidth=${dims.innerWidth}`
  ).toBeLessThanOrEqual(dims.innerWidth);
}

async function completeOnboardingFlow(page: Page) {
  await page.getByRole('button', { name: /Start my island/i }).click();

  // Step 1: Name
  await expect(page.getByText('STEP 1 • NAME')).toBeVisible();
  await page.getByLabel('Your name').fill('Shayan');
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 2: Identity
  await expect(page.getByText('STEP 2 • IDENTITY')).toBeVisible();
  await page.getByRole('button', { name: 'Career growth' }).click();
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 3: Obstacles
  await expect(page.getByText('STEP 3 • OBSTACLES (OPTIONAL)')).toBeVisible();
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 4: Main Goal
  await expect(page.getByText('STEP 4 • LIGHTHOUSE GOAL (OPTIONAL)')).toBeVisible();
  await page.getByLabel('Main 2027 lighthouse goal').fill('Finish MSc Forensics & SQLiteVerify');
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 5: Habits
  await expect(page.getByText('STEP 5 • DAILY HABITS')).toBeVisible();
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 6: Pet
  await expect(page.getByText('STEP 6 • COMPANION PET')).toBeVisible();
  await page.getByRole('button', { name: /Fox/i }).click();
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 7: Avatar
  await expect(page.getByText('STEP 7 • AVATAR')).toBeVisible();
  await page.getByRole('button', { name: /Continue/i }).click();

  // Step 8: Summary -> Finish
  await expect(page.getByText('STEP 8 • READY TO LAUNCH')).toBeVisible();
  await page.getByRole('button', { name: /Step onto the island/i }).click();

  // How Your Island Works modal -> dismiss
  await expect(page.getByText(/Welcome to your island, Shayan/i)).toBeVisible();
  await page.getByRole('button', { name: /Step onto Today Dashboard/i }).click();
}

test.describe('My Tiny Island 2027 E2E Suite', () => {
  test('Desktop: Landing scrubber, 8-step Onboarding, Today persistence, 7 tabs, Workbench & Building Drawer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const guard = attachErrorGuards(page);

    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // 1. Landing Page Day 1 -> Day 365 & zero paywall
    await expect(page.getByRole('heading', { name: 'This is you on Day 1' })).toBeVisible();
    await expect(page.getByText(/Day 1 of 365/i)).toBeVisible();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/\$4\.99|Subscribe|Paywall|Pro plan/i);
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-landing-day1.png'),
      fullPage: false,
    });

    // Drag #yr slider to Day 365
    await page.locator('#yr').fill('365');
    await page.locator('#yr').dispatchEvent('change');
    await expect(page.getByRole('heading', { name: 'You are not the same person' })).toBeVisible();
    await expect(page.getByText(/Day 365 of 365/i)).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-landing-day365.png'),
      fullPage: false,
    });

    // 2. Complete 8-step Onboarding -> How It Works -> Today Dashboard
    await completeOnboardingFlow(page);
    await expect(page.getByLabel('Today dashboard')).toBeVisible();

    // 3. Today Dashboard mutations & reload persistence
    // Complete all 4 habits (+80 XP)
    await page.getByRole('button', { name: 'Complete Make my bed' }).click();
    await page.getByRole('button', { name: 'Complete Phone down by 11' }).click();
    await page.getByRole('button', { name: 'Complete Go for a walk' }).click();
    await page.getByRole('button', { name: 'Complete Cook at home' }).click();

    // Pour 8 glasses of water (+40 XP) -> total 120 XP
    const pourBtn = page.getByRole('button', { name: 'Pour one glass of water' });
    for (let i = 0; i < 8; i++) {
      await pourBtn.click();
    }
    await expect(page.getByText('8/8 glasses')).toBeVisible();

    // Complete 2 Top 3 tasks (+30 XP) -> total 150 XP -> unlocks Home (150 XP)!
    await page.getByPlaceholder('Priority #1 for today...').fill('Review SQLiteVerify WAL');
    await page.getByRole('button', { name: 'Complete priority 1' }).click();
    await page.getByPlaceholder('Priority #2 for today...').fill('Banking Quant 60m');
    await page.getByRole('button', { name: 'Complete priority 2' }).click();
    await expect(page.getByText('2/3 done')).toBeVisible();

    // Dismiss level-up celebration modal if visible
    const awesomeBtn = page.getByRole('button', { name: 'Awesome!' });
    if (await awesomeBtn.isVisible().catch(() => false)) {
      await awesomeBtn.click();
    }

    // Mood + Sleep (+5 +10 = 165 XP)
    await page.getByRole('button', { name: /Good/i }).click();
    await page.getByRole('button', { name: '8h', exact: true }).click();
    await expect(page.getByText('8 hrs')).toBeVisible();

    // Focus timer start -> pause -> reset
    await page.getByRole('button', { name: /Start 25m/i }).click();
    await expect(page.getByRole('button', { name: /Pause/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /Pause/i }).first().click();
    await page.getByRole('button', { name: /Reset/i }).first().click();

    // Reload and verify persistence
    await page.reload();
    await expect(page.getByLabel('Today dashboard')).toBeVisible();
    await expect(page.getByText('8/8 glasses')).toBeVisible();
    await expect(page.getByText('2/3 done')).toBeVisible();
    await expect(page.getByText('8 hrs')).toBeVisible();
    await expect(page.getByText(/165 XP/)).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-today-dashboard.png'),
      fullPage: false,
    });

    // 4. Test Building Drawer (Your home unlocked at 150 XP -> open -> close with Escape)
    await page.locator('main').getByRole('button', { name: 'Your home' }).first().click();
    await expect(page.locator('#draw')).toBeVisible();
    await expect(page.locator('#draw').getByText('7-Day Sleep Log')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#draw')).toBeHidden();

    // 5. Navigate all 7 tabs
    const sideNav = page.getByRole('navigation', { name: 'Primary navigation' });

    // Tab 2: Calendar (Month/Week + NLP quick add)
    await sideNav.getByRole('button', { name: 'Calendar' }).click();
    await expect(page.getByRole('button', { name: 'Week', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Week', exact: true }).click();
    await page.getByRole('button', { name: 'Month', exact: true }).click();
    const nlpInput = page.getByPlaceholder(/Natural add:/i);
    await nlpInput.fill('Study Banking tomorrow at 6pm');
    await page.locator('main').getByRole('button', { name: /Quick add/i }).click();
    await expect(page.getByText('Study Banking').first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Tab 3: Goals
    await sideNav.getByRole('button', { name: 'Goals' }).click();
    await expect(page.getByText(/Life Wheel/i).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Tab 4: My Island
    await sideNav.getByRole('button', { name: 'My Island' }).click();
    await expect(page.getByText(/Town Development/i)).toBeVisible();
    await expect(page.getByText(/Trophies/i).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Tab 5: Friends
    await sideNav.getByRole('button', { name: 'Friends' }).click();
    await expect(page.getByText(/SHY-/i).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Tab 6: My 2027
    await sideNav.getByRole('button', { name: 'My 2027' }).click();
    await expect(page.getByText('My 2027 in 365 Days')).toBeVisible();
    await expect(page.getByText(/Letter/i).first()).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Tab 7: My Workbench (all 6 modules)
    await sideNav.getByRole('button', { name: 'My Workbench' }).click();
    const wbNav = page.getByRole('navigation', { name: 'Workbench sections' });

    await expect(page.getByText(/MSc Forensic Science/i).first()).toBeVisible();
    await wbNav.getByRole('button', { name: 'Banking' }).click();
    await expect(page.getByText('Banking Subject 1').first()).toBeVisible();
    await expect(page.getByText('Banking Subject 5').first()).toBeVisible();

    await wbNav.getByRole('button', { name: 'Research' }).click();
    await expect(page.getByText(/SQLiteVerify/i).first()).toBeVisible();

    await wbNav.getByRole('button', { name: 'Career' }).click();
    await page.getByRole('button', { name: /Cybersecurity Skills/i }).click();
    const careerText = await page.locator('main').innerText();
    expect(careerText).toContain('CyberChef');
    expect(careerText).toContain('Wazuh');
    expect(careerText).not.toMatch(/\bVolatility\b|\bEnCase\b/i);

    await wbNav.getByRole('button', { name: 'Routine' }).click();
    await expect(page.getByText(/Stage A/i).first()).toBeVisible();

    await wbNav.getByRole('button', { name: 'Journal & Notes' }).click();
    await expect(page.getByText(/Journal/i).first()).toBeVisible();

    // Switch back to Academic overview for clean Workbench screenshot
    await wbNav.getByRole('button', { name: 'Academic' }).click();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'desktop-workbench.png'),
      fullPage: false,
    });

    guard.assertNoErrors();
  });

  test('Tablet (820x1180) and Mobile (390x844): Zero overflow, >=16px mobile inputs & navigation', async ({
    page,
  }) => {
    const guard = attachErrorGuards(page);

    // Pre-seed completed onboarding so we inspect the full app directly
    await page.setViewportSize({ width: 820, height: 1180 });
    await page.goto('/');
    await page.getByRole('button', { name: /Start my island/i }).click();
    for (let i = 1; i <= 7; i++) {
      await page.getByRole('button', { name: /Continue/i }).click();
    }
    await page.getByRole('button', { name: /Step onto the island/i }).click();
    await page.getByRole('button', { name: /Step onto Today Dashboard/i }).click();

    await assertNoHorizontalOverflow(page);

    // Switch to Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Verify top-left greeting (#hi / #gd) and top-right #chips do not overlap on mobile
    const headerOverlap = await page.evaluate(() => {
      const hi = document.getElementById('hi')?.getBoundingClientRect();
      const gd = document.getElementById('gd')?.getBoundingClientRect();
      const chips = document.getElementById('chips')?.getBoundingClientRect();
      if (!hi || !gd || !chips) return null;
      const intersects = (a: DOMRect, b: DOMRect) =>
        !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      return {
        hiOverlapsChips: intersects(hi, chips),
        gdOverlapsChips: intersects(gd, chips),
      };
    });
    expect(headerOverlap).toEqual({ hiOverlapsChips: false, gdOverlapsChips: false });

    // Verify all visible inputs/selects/textareas on mobile have >= 16px font-size
    const smallInputs = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('input, select, textarea'));
      const issues: Array<{ tag: string; type: string; fontSize: number }> = [];
      for (const el of els) {
        const htmlEl = el as HTMLElement;
        const rect = htmlEl.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const inputType = (el as HTMLInputElement).type;
        if (inputType === 'range' || inputType === 'checkbox' || inputType === 'radio') continue;
        const fs = parseFloat(window.getComputedStyle(htmlEl).fontSize || '0');
        if (fs < 16) {
          issues.push({ tag: el.tagName, type: inputType || 'text', fontSize: fs });
        }
      }
      return issues;
    });
    expect(smallInputs, `Mobile inputs < 16px: ${JSON.stringify(smallInputs)}`).toEqual([]);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'mobile-today-390x844.png'),
      fullPage: false,
    });

    // Navigate mobile tabs & check overflow
    const mobNav = page.getByRole('navigation', { name: 'Mobile navigation' });
    await mobNav.getByRole('button', { name: 'Calendar' }).click();
    await assertNoHorizontalOverflow(page);

    await mobNav.getByRole('button', { name: 'Workbench' }).click();
    await assertNoHorizontalOverflow(page);

    await mobNav.getByRole('button', { name: 'Island' }).click();
    await assertNoHorizontalOverflow(page);

    guard.assertNoErrors();
  });

  test('WebGL-disabled fallback renders static SVG island cleanly with zero errors or overlapping banner', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    await context.addInitScript(() => {
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        contextId: string,
        ...args: unknown[]
      ) {
        if (
          contextId === 'webgl' ||
          contextId === 'webgl2' ||
          contextId === 'experimental-webgl'
        ) {
          return null;
        }
        return origGetContext.apply(this, [contextId, ...args] as Parameters<typeof origGetContext>);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });

    const page = await context.newPage();
    const guard = attachErrorGuards(page);

    await page.goto('/');
    await expect(page.locator('#stage svg[viewBox="0 0 600 380"]')).toBeVisible();
    await expect(page.getByText(/2D.*WebGL off/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'This is you on Day 1' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    guard.assertNoErrors();
    await context.close();
  });
});
