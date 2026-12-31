import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR =
  'C:\\Users\\Shayan Chakraborty\\.gemini\\antigravity\\brain\\74643d93-80e7-4616-a820-01155fac3f61';

const STORAGE_KEY = 'locked-in-island-v2';

const LEGACY_STAGE_B_BLOCKS = [
  {
    id: 'rb-1',
    title: 'MSc Digital Forensics Classes & Practicals',
    startTime: '10:00',
    endTime: '15:00',
    category: 'college',
    editable: true,
    daysOfWeek: [1, 2, 3, 4, 5],
  },
  {
    id: 'rb-2',
    title: 'Afternoon Rest & Decompress',
    startTime: '15:30',
    endTime: '17:00',
    category: 'rest',
    editable: true,
  },
  {
    id: 'rb-3',
    title: 'SQLiteVerify Research Session',
    startTime: '17:15',
    endTime: '18:30',
    category: 'research',
    editable: true,
  },
  {
    id: 'rb-4',
    title: 'Banking Exam Study (60m Target)',
    startTime: '18:30',
    endTime: '19:30',
    category: 'banking',
    editable: true,
  },
  {
    id: 'rb-5',
    title: 'Dinner Break',
    startTime: '19:30',
    endTime: '20:00',
    category: 'dinner',
    editable: true,
  },
  {
    id: 'rb-6',
    title: 'Career Prep / Job Pipeline / Lab Practice',
    startTime: '20:30',
    endTime: '21:30',
    category: 'career',
    editable: true,
  },
];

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

async function seedCompletedApp(
  page: Page,
  overrides: {
    xp?: number;
    stageBBlocks?: typeof LEGACY_STAGE_B_BLOCKS;
    stageBTemplateVersion?: number;
    habitName?: string;
    journalText?: string;
  } = {}
) {
  await page.evaluate(
    ({ key, opts }) => {
      localStorage.clear();
      const payload: Record<string, unknown> = {
        schemaVersion: 2,
        profile: {
          name: 'Shayan',
          timezone: 'Asia/Kolkata',
          currency: 'INR',
          identities: ['Research excellence'],
          obstacles: [],
        },
        onboarding: {
          completed: true,
          step: 8,
          introSeen: true,
        },
        progression: {
          xp: opts.xp ?? 0,
          level: 1,
          log: {},
          trophies: {},
          unlockedItems: [],
          collectedGifts: [],
        },
        today: {
          dateKey: '2026-12-31',
          habitProgress: {},
          water: 0,
          top3: [
            { id: 'top-1', text: '', done: false },
            { id: 'top-2', text: '', done: false },
            { id: 'top-3', text: '', done: false },
          ],
          mood: 4,
          sleep: 7.5,
          focusTimer: {
            running: false,
            endTimestamp: null,
            remainingSeconds: 1500,
            durationSeconds: 1500,
            completedCount: 0,
            history: [],
          },
        },
        habits: opts.habitName
          ? [
              {
                id: 'hab-seed',
                name: opts.habitName,
                icon: '✨',
                color: '#4fc1b2',
                rewardIcon: '🌟',
                buildingId: 'home',
                mode: 'check',
                target: 1,
                unit: 'done',
                step: 1,
                streak: 5,
              },
            ]
          : undefined,
        journal: opts.journalText
          ? [
              {
                id: 'jrn-seed',
                dateKey: '2026-12-31',
                title: 'Seeded Journal',
                body: opts.journalText,
                mood: 4,
                tags: ['seed'],
                createdAt: Date.now(),
                updatedAt: Date.now(),
              },
            ]
          : [],
        routine: {
          stageAEndDate: '2027-01-18',
          ...(opts.stageBBlocks ? { stageBBlocks: opts.stageBBlocks } : {}),
          ...(opts.stageBTemplateVersion !== undefined
            ? { stageBTemplateVersion: opts.stageBTemplateVersion }
            : {}),
          overridesByDate: {},
        },
      };
      localStorage.setItem(key, JSON.stringify(payload));
    },
    { key: STORAGE_KEY, opts: overrides }
  );
  await page.reload();
}

async function openRoutineTab(page: Page, isMobile = false) {
  if (isMobile) {
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('button', { name: 'Workbench' }).click();
  } else {
    await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('button', { name: 'My Workbench' }).click();
  }
  await page.getByRole('navigation', { name: 'Workbench sections' }).getByRole('button', { name: 'Routine' }).click();
  await expect(page.getByRole('heading', { name: 'Two-Stage Annual Routine' })).toBeVisible();
}

test.describe('Updated Stage B College Routine E2E Suite', () => {
  test('Desktop (1280x800): Stage A->B transition, Mon/Tue/Wed/Fri/Sat verification, styling, editing & reload persistence', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const guard = attachErrorGuards(page);

    await page.goto('/');
    await seedCompletedApp(page);
    await openRoutineTab(page);

    // 1. Stage A (2027-01-18) -> Stage B (2027-01-19) transition
    await page.getByRole('button', { name: 'Jan 18 (A)' }).click();
    await expect(page.getByText(/Active:\s*Stage A/i)).toBeVisible();
    await expect(page.getByText('Monday Template').first()).toBeVisible();
    await expect(page.getByText('Banking Prep Deep Block (Quant / Reasoning / GA)')).toBeVisible();
    await expect(page.locator('.routine-block.is-college')).toHaveCount(0);

    // Click Stage B (Jan 19+) -> jumps to Tuesday 2027-01-19
    await page.getByRole('button', { name: 'Stage B (Jan 19+)' }).click();
    await expect(page.getByText('Tue, Jan 19, 2027', { exact: true })).toBeVisible();
    await expect(page.getByText(/Active:\s*Stage B/i)).toBeVisible();
    await expect(page.getByText('Tuesday Template').first()).toBeVisible();

    // 2. Verify Tuesday 2027-01-19 content, blue COLLEGE styling, attendance reminder, night anchors & 4 banking subjects
    const bankingStrip = page.getByLabel('Stage B Banking Subjects');
    await expect(bankingStrip).toBeVisible();
    const stripText = await bankingStrip.innerText();
    expect(stripText).toContain('Quantitative Aptitude');
    expect(stripText).toContain('Reasoning');
    expect(stripText).toContain('English');
    expect(stripText).toContain('Banking Awareness');
    expect(stripText).not.toMatch(/General Awareness/i);

    const collegeCards = page.locator('.routine-block.is-college');
    await expect(collegeCards).toHaveCount(5); // 4 SQLiteVerify Research + 1 FAO/CRCAI Class

    const researchReminders = page.locator('.research-reminder');
    await expect(researchReminders).toHaveCount(4);
    await expect(researchReminders.first()).toContainText(
      'Mark attendance within 15 minutes of the scheduled research start.'
    );

    // Check blue styling on college card & bold title & COLLEGE badge
    const collegeStyle = await collegeCards.first().evaluate((el) => {
      const cs = window.getComputedStyle(el);
      const badge = el.querySelector('.college-badge');
      const title = el.querySelector('.routine-block-title');
      return {
        bg: cs.backgroundColor,
        badgeText: badge?.textContent?.trim(),
        titleWeight: title ? Number(window.getComputedStyle(title).fontWeight) : 0,
      };
    });
    expect(collegeStyle.badgeText).toBe('COLLEGE');
    expect(collegeStyle.titleWeight).toBeGreaterThanOrEqual(600);
    expect(collegeStyle.bg).not.toBe('rgba(0, 0, 0, 0)');

    await expect(page.getByText('3:40 PM – 4:30 PM')).toBeVisible();
    await expect(page.getByText('Cybersecurity Preparation')).toBeVisible();
    await expect(page.getByText('TryHackMe Lab')).toBeVisible();
    await expect(page.getByText('11:00 PM – 12:00 AM')).toBeVisible();
    await expect(page.getByText('Partner Call')).toBeVisible();

    const lastBlock = page.locator('.routine-block').last();
    await expect(lastBlock).toContainText('Sleep');
    await expect(lastBlock).toContainText('12:00 AM');
    await expect(lastBlock).not.toContainText('12:00 AM – 12:00 AM');

    // No conflict warning banner
    await expect(page.getByText(/Schedule Conflict Detected/i)).toHaveCount(0);
    await assertNoHorizontalOverflow(page);

    await collegeCards.first().scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'stageb-desktop-tue-jan19.png'),
      fullPage: false,
    });

    // 3. Monday (2027-01-25): 9:00–9:50 AM FAO/CRCAI Class (blue COLLEGE) & separate 9:50–10:45 AM Gap (NOT blue COLLEGE)
    await page.getByRole('button', { name: 'Mon 25' }).click();
    await expect(page.getByText('Monday Template').first()).toBeVisible();

    const monClassCard = page.locator('.routine-block', { hasText: 'FAO/CRCAI Class' });
    await expect(monClassCard).toHaveClass(/is-college/);
    await expect(monClassCard).toContainText('9:00 AM – 9:50 AM');
    await expect(monClassCard).toContainText('COLLEGE');

    const monGapCard = page.locator('.routine-block', {
      hasText: 'College Gap — Break / Independent Study',
    });
    await expect(monGapCard).not.toHaveClass(/is-college/);
    await expect(monGapCard).toContainText('9:50 AM – 10:45 AM');
    await expect(monGapCard.locator('.college-badge')).toHaveCount(0);

    const monBufferCard = page.locator('.routine-block', { hasText: 'Research Attendance Buffer' });
    await expect(monBufferCard).not.toHaveClass(/is-college/);
    await expect(monBufferCard.locator('.college-badge')).toHaveCount(0);

    await monClassCard.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'stageb-desktop-mon-jan25.png'),
      fullPage: false,
    });

    // 4. Wednesday (2027-01-20)
    await page.getByRole('button', { name: 'Wed 20' }).click();
    await expect(page.getByText('Wednesday Template').first()).toBeVisible();
    await expect(page.locator('.routine-block.is-college')).toHaveCount(4); // 3 research + 1 class
    await expect(page.locator('.routine-block', { hasText: 'FAO/CRCAI Class' })).toContainText(
      '12:00 PM – 12:50 PM'
    );

    // 5. Friday (2027-01-22)
    await page.getByRole('button', { name: 'Fri 22' }).click();
    await expect(page.getByText('Friday Template').first()).toBeVisible();
    await expect(page.locator('.routine-block.is-college')).toHaveCount(3); // 2 research + 1 class
    await expect(page.locator('.routine-block', { hasText: '10:00 AM – 11:25 AM' })).toBeVisible();

    // 6. Saturday (2027-01-23): 3 Seminar blocks
    await page.getByRole('button', { name: 'Sat 23' }).click();
    await expect(page.getByText('Saturday Template').first()).toBeVisible();
    const satSeminars = page.locator('.routine-block.is-college', { hasText: 'COLLEGE — Seminar' });
    await expect(satSeminars).toHaveCount(3);

    await satSeminars.first().scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'stageb-desktop-sat-jan23.png'),
      fullPage: false,
    });

    // 7. Edit a block (including on Jan 26 Tuesday) & verify persistence across reload
    await page.getByRole('button', { name: 'Tue 26' }).click();
    await expect(page.getByText('Tuesday Template').first()).toBeVisible();
    await page.getByRole('button', { name: 'Edit Banking Mock Test' }).click();
    await page.getByPlaceholder(/Block notes/i).fill('Focused speed drill');
    await page.getByRole('button', { name: 'Update Block' }).click();
    await expect(page.getByText('Focused speed drill')).toBeVisible();

    await page.reload();
    await openRoutineTab(page);
    await page.getByRole('button', { name: 'Tue 26' }).click();
    await expect(page.getByText('Focused speed drill')).toBeVisible();

    guard.assertNoErrors();
  });

  test('Safe migration: legacy default Stage B upgrades while preserving XP/habit/journal; customised Stage B preserves edits & shows banner', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const guard = attachErrorGuards(page);

    // Case A: Legacy default 6-block Stage B + user data
    await page.goto('/');
    await seedCompletedApp(page, {
      xp: 1234,
      habitName: 'Morning Forensic Reading',
      journalText: 'Legacy journal preserved!',
      stageBBlocks: LEGACY_STAGE_B_BLOCKS,
    });

    await expect(page.getByText(/1,?234 XP/)).toBeVisible();
    await expect(page.getByText('Morning Forensic Reading')).toBeVisible();
    const persistedJournal = await page.evaluate((key) => {
      const raw = JSON.parse(localStorage.getItem(key) || '{}');
      return raw?.journal?.[0]?.body;
    }, STORAGE_KEY);
    expect(persistedJournal).toBe('Legacy journal preserved!');

    await openRoutineTab(page);
    await page.getByRole('button', { name: 'Stage B (Jan 19+)' }).click();
    // Banner should NOT show for unmodified legacy default
    await expect(page.locator('.routine-update-banner')).toHaveCount(0);
    await expect(page.locator('.routine-block.is-college')).toHaveCount(5);
    await expect(page.getByText('Partner Call')).toBeVisible();

    // Case B: Customised Stage B -> preserved + explicit banner shown
    const customStageB = [
      ...LEGACY_STAGE_B_BLOCKS.slice(0, 5),
      {
        id: 'rb-6',
        title: 'Custom Robotics Study Block',
        startTime: '20:30',
        endTime: '22:00',
        category: 'career' as const,
        editable: true,
      },
    ];
    await seedCompletedApp(page, {
      xp: 2222,
      stageBBlocks: customStageB,
    });
    await openRoutineTab(page);
    await page.getByRole('button', { name: 'Stage B (Jan 19+)' }).click();

    await expect(page.locator('.routine-update-banner')).toBeVisible();
    await page.getByRole('button', { name: 'All Days' }).click();
    await expect(page.getByText('Custom Robotics Study Block')).toBeVisible();

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'stageb-desktop-migration-banner.png'),
      fullPage: false,
    });

    // Click explicit apply button
    await page.getByRole('button', { name: 'Apply Updated Stage B Timetable' }).click();
    await expect(page.locator('.routine-update-banner')).toHaveCount(0);
    await expect(page.getByText('Custom Robotics Study Block')).toHaveCount(0);
    await expect(page.getByText('TryHackMe Lab').first()).toBeVisible();

    guard.assertNoErrors();
  });

  test('Mobile (390x844): Stage B Tuesday layout has 0 console errors, 0 page errors, and 0 horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const guard = attachErrorGuards(page);

    await page.goto('/');
    await seedCompletedApp(page);
    await openRoutineTab(page, true);
    await page.getByRole('button', { name: 'Stage B (Jan 19+)' }).click();

    await expect(page.getByText('Tuesday Template').first()).toBeVisible();
    await expect(page.locator('.routine-block.is-college').first()).toBeVisible();
    await page.locator('.routine-block.is-college').first().scrollIntoViewIfNeeded();
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'stageb-mobile-tue-jan19.png'),
      fullPage: false,
    });

    guard.assertNoErrors();
  });
});
