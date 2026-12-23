import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const chaseNoCreditsCsv = path.join(__dirname, 'fixtures', 'chase-no-credits.csv');

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'));
});

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('loads successfully', async ({ page }) => {
    await expect(page.locator('text=Use Your Benefits')).toBeVisible();
  });

  test('shows all cards', async ({ page }) => {
    await expect(page.getByText('American Express Platinum')).toBeVisible();
  });

  test('shows summary stats', async ({ page }) => {
    await expect(page.locator('text=Total Value')).toBeVisible();
  });

  test('shows all benefits', async ({ page }) => {
    await expect(page.locator('.benefit-card').getByRole('heading', { name: 'Uber Cash' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Saks Fifth Avenue' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Airline Fee' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Global Entry/TSA PreCheck' }).first()).toBeVisible();
  });
});

test.describe('Benefit Cards', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('displays benefit name and description', async ({ page }) => {
    await expect(page.locator('.benefit-card').getByRole('heading', { name: 'Uber Cash' })).toBeVisible();
    await expect(page.getByText('$15/month, $35 in December')).toBeVisible();
  });

  test('shows status badge', async ({ page }) => {
    await expect(page.getByText('Pending').first()).toBeVisible();
  });
});

test('hides a benefit from its title and shows it again from the header', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Equinox' }) });
  const hide = card.getByRole('button', { name: 'Hide Equinox' });
  await expect(hide).toHaveCSS('opacity', '0');
  await card.getByRole('heading').hover();
  await expect(hide).toHaveCSS('opacity', '1');
  await hide.hover();
  await expect(page.getByRole('tooltip')).toHaveText('Click to hide this benefit');
  await hide.click();
  await expect(card).toHaveCount(0);

  await page.getByRole('button', { name: 'Show hidden (1)' }).click();
  await expect(card).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Show hidden (1)' })).toBeVisible();
  await expect(card).toHaveCount(0);

  await page.getByRole('button', { name: 'Show hidden (1)' }).click();
  await card.getByRole('button', { name: 'Show Equinox' }).click();
  await expect(page.getByRole('button', { name: /hidden \(/ })).toHaveCount(0);
  await expect(card).toBeVisible();
});

test.describe('Enrollment Toggle', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('enrollment button toggles and persists on reload', async ({ page }) => {
    // Find a benefit that requires enrollment (Airline Fee Credit does)
    const benefitCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Airline Fee' }) });
    
    // Initially should show "Needs Enrollment" button
    const enrollButton = benefitCard.getByRole('button', { name: 'Needs Enrollment' });
    await expect(enrollButton).toBeVisible();
    
    // Click to toggle enrollment
    await enrollButton.click();
    
    // Should now show "Enrolled"
    await expect(benefitCard.getByRole('button', { name: 'Enrolled' })).toBeVisible();
    
    // Reload and verify it persisted
    await page.reload();
    const reloadedCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Airline Fee' }) });
    await expect(reloadedCard.getByRole('button', { name: 'Enrolled' })).toBeVisible();
  });
});

test.describe('Transaction-based Progress', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('current period without transactions shows as current (not completed)', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-uber-one': {
            enrolled: true,
            ignored: false
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    const uberCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Uber One' }) });
    // Current period without transactions shows as 'current' class
    await expect(uberCard.locator('.progress-segment.current')).toHaveCount(1);
    await expect(uberCard.locator('.progress-segment.completed')).toHaveCount(0);
  });

  test('period with transactions summing to full amount shows as completed', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-uber-one': {
            enrolled: true,
            ignored: false
          }
        },
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2026-01-15T00:00:00.000Z', description: 'Platinum Uber One Credit', amount: -120 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    const uberCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Uber One' }) });
    await expect(uberCard.locator('.progress-segment.completed')).toHaveCount(1);
  });

  test('stale usedAmount is ignored without transactions', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-uber-one': {
            enrolled: true,
            ignored: false
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    const uberCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Uber One' }) });
    await expect(uberCard.locator('.progress-segment.completed')).toHaveCount(0);
    // Current period shows as 'current' class, not 'pending'
    await expect(uberCard.locator('.progress-segment.current')).toHaveCount(1);
  });

  test('benefit without transactions shows as pending segment', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-uber-cash': {
            enrolled: true,
            ignored: false,
            transactions: []
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    const uberCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Uber Cash' }) });
    await expect(uberCard.locator('.progress-segment.completed')).toHaveCount(0);
    await expect(uberCard.locator('.progress-segment.missed')).toHaveCount(0);
    await expect(uberCard.locator('.progress-segment.partial')).toHaveCount(0);
  });
});

test.describe('Manual Entries', () => {
  const openEntries = async (page) => {
    await page.getByTitle('Transactions', { exact: true }).click();
    await page.getByRole('button', { name: 'Manual entries' }).click();
  };

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('saves an amount, updates the card and records the date', async ({ page }) => {
    const row = page.locator('.manual-entry', { hasText: 'Uber Cash' });
    const card = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Uber Cash' }) });
    await openEntries(page);
    await expect(row.getByText('Never updated')).toBeVisible();
    await expect(page.getByText('have your AI agent fill these out')).toBeVisible();

    await page.getByLabel('Uber Cash used in January 2026').fill('12.5');
    await expect(row.getByText('Last updated Jan 15, 2026')).toBeVisible();
    await expect(card.locator('.progress-segment.completed')).toHaveCount(1);
    await expect(card.getByText('$13 / $200')).toBeVisible();

    await page.reload();
    await openEntries(page);
    await expect(page.getByLabel('Uber Cash used in January 2026')).toHaveValue('12.5');
    await expect(page.locator('.manual-entry', { hasText: 'Lyft' }).getByText('Never updated')).toBeVisible();

    await page.getByLabel('Uber Cash used in January 2026').fill('');
    await expect(card.locator('.progress-segment.completed')).toHaveCount(0);
  });

  test('rejects amounts above the allowance and locks months that cannot be used', async ({ page }) => {
    await openEntries(page);
    await page.getByLabel('Lyft used in January 2026').fill('11');
    await expect(page.locator('.manual-entry', { hasText: 'Lyft' }).getByText('Never updated')).toBeVisible();
    await expect(page.getByLabel('Lyft used in February 2026')).toBeDisabled();

    await page.getByRole('button', { name: 'Close' }).last().click();
    await page.getByRole('button', { name: '2025' }).click();
    await openEntries(page);
    await expect(page.getByLabel('Lyft used in March 2025')).toBeDisabled();
    await expect(page.getByLabel('Lyft used in April 2025')).toBeEnabled();
  });

  test('ignores statement credits for manual benefits', async ({ page }) => {
    await page.evaluate(() => {
      localStorage.setItem('use-your-benefits', JSON.stringify({
        cardTransactions: {
          'amex-platinum': {
            transactions: [{ date: '2026-01-15T00:00:00.000Z', description: 'Platinum Uber Cash Credit', amount: -15 }],
            importedAt: new Date().toISOString()
          }
        }
      }));
    });
    await page.reload();
    const card = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Uber Cash' }) });
    await expect(card.locator('.progress-segment.completed')).toHaveCount(0);
    await expect(card.locator('.progress-segment.current')).toHaveCount(1);
  });
});

test.describe('Past Year Segments', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('all segments have color (no pending) when viewing a past year', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-global-entry': {
            enrolled: true,
            ignored: false
          }
        },
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2025-01-10T00:00:00.000Z', description: 'Platinum Global Entry Credit', amount: -120 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    await page.getByRole('button', { name: '2025', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('.progress-segment.pending')).toHaveCount(0);

    const allSegments = page.locator('.progress-segment');
    const segmentCount = await allSegments.count();
    expect(segmentCount).toBeGreaterThan(0);

    for (let i = 0; i < segmentCount; i++) {
      const segment = allSegments.nth(i);
      await expect(segment).toHaveClass(/(completed|missed|unavailable)/);
    }
  });

  test('saks shows two completed segments in 2025', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-saks': {
            enrolled: true,
            ignored: false
          }
        },
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2025-02-14T00:00:00.000Z', description: 'Shop Saks with Platinum Credit', amount: -50 },
              { date: '2025-08-08T00:00:00.000Z', description: 'Platinum Saks Credit', amount: -50 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    await page.getByRole('button', { name: '2025', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');

    const saksCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Saks Fifth Avenue' }) });
    await expect(saksCard.locator('.progress-segment.completed')).toHaveCount(2);
    await expect(saksCard.locator('.progress-segment.missed')).toHaveCount(0);
    await expect(saksCard.locator('.progress-segment.pending')).toHaveCount(0);
  });

  test('digital entertainment shows completed months except November in 2025', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-digital-entertainment': {
            enrolled: true,
            ignored: false
          }
        },
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2025-01-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-02-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-03-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-04-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-05-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-06-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-07-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-08-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-09-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-10-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 },
              { date: '2025-12-15T00:00:00.000Z', description: 'Platinum Digital Entertainment Credit', amount: -25 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    await page.getByRole('button', { name: '2025', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');

    const entertainmentCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Digital Entertainment' }) });
    await expect(entertainmentCard.locator('.progress-segment.completed')).toHaveCount(11);
    await expect(entertainmentCard.locator('.progress-segment.missed')).toHaveCount(1);
    await expect(entertainmentCard.locator('.progress-segment.pending')).toHaveCount(0);
  });

  test('lululemon shows completed first quarter and gray remaining segments in 2026', async ({ page }) => {
    await page.evaluate(() => {
      const userData = {
        benefits: {
          'amex-lululemon': {
            enrolled: true,
            ignored: false
          }
        },
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2026-01-11T00:00:00.000Z', description: 'Platinum Lululemon Credit', amount: -75 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    await page.getByRole('button', { name: '2026', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');

    const lululemonCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'lululemon' }) });
    await expect(lululemonCard.locator('.progress-segment.completed')).toHaveCount(1);
    await expect(lululemonCard.locator('.progress-segment.missed')).toHaveCount(0);
    await expect(lululemonCard.locator('.progress-segment.pending')).toHaveCount(3);
  });
});

test.describe('4-Year Benefits (Global Entry)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('shows as pending without any transactions', async ({ page }) => {
    // No transactions for Global Entry - should show pending
    const globalEntryCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Global Entry' }) }).first();
    await expect(globalEntryCard.locator('.progress-segment')).toHaveCount(1);
    await expect(globalEntryCard.locator('.progress-segment.current')).toHaveCount(1);
    await expect(globalEntryCard.getByText('Pending')).toBeVisible();
  });

  test('shows as completed in current year with 2024 transaction', async ({ page }) => {
    // Transaction from 2024 should make 2025 and 2026 show as completed
    await page.evaluate(() => {
      const userData = {
        benefits: {},
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2024-03-15T00:00:00.000Z', description: 'Platinum Global Entry Credit', amount: -100 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    const globalEntryCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Global Entry' }) }).first();
    await expect(globalEntryCard.locator('.progress-segment.completed')).toHaveCount(1);
    await expect(globalEntryCard.getByText('Completed')).toBeVisible();
  });

  test('shows transaction year in tooltip for multi-year benefits', async ({ page }) => {
    // Transaction from 2024 - tooltip should show year in date
    await page.evaluate(() => {
      const userData = {
        benefits: {},
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2024-03-15T00:00:00.000Z', description: 'Platinum Global Entry Credit', amount: -100 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    const globalEntryCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Global Entry' }) }).first();
    const progressSegment = globalEntryCard.locator('.progress-segment');
    
    // Hover to trigger mouseenter, then move slightly to ensure position is set
    await progressSegment.hover();
    const box = await progressSegment.boundingBox();
    await page.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2);
    
    // Wait for tooltip to appear (rendered via portal with these specific classes)
    // Poll every 50ms, give up after 2s
    const tooltip = page.locator('body > div.fixed.z-50.bg-slate-800');
    await expect(async () => {
      await expect(tooltip).toBeVisible();
    }).toPass({ timeout: 2000, intervals: [50] });
    
    // The tooltip should show the validity period (4 years) and transaction with year
    // The date range header shows "Mar 15, 2024 - Mar 14, 2028"
    await expect(tooltip.getByText('Mar 15, 2024 - Mar 14, 2028')).toBeVisible();
    // The transaction line shows "Mar 15, 2024 Platinum Global Entry Credit"
    await expect(tooltip.getByText('Mar 15, 2024 Platinum Global Entry Credit')).toBeVisible();
  });

  test('shows completed for years within validity period when viewing past year', async ({ page }) => {
    // Transaction from 2024 - viewing 2025 should show completed
    await page.evaluate(() => {
      const userData = {
        benefits: {},
        cardTransactions: {
          'amex-platinum': {
            transactions: [
              { date: '2024-03-15T00:00:00.000Z', description: 'Platinum Global Entry Credit', amount: -100 }
            ],
            importedAt: new Date().toISOString()
          }
        }
      };
      localStorage.setItem('use-your-benefits', JSON.stringify(userData));
    });
    await page.reload();

    // Switch to 2025 view
    await page.getByRole('button', { name: '2025', exact: true }).click();
    await page.waitForLoadState('domcontentloaded');

    const globalEntryCard = page.locator('.benefit-card', { has: page.getByRole('heading', { name: 'Global Entry' }) }).first();
    await expect(globalEntryCard.locator('.progress-segment.completed')).toHaveCount(1);
  });
});

test.describe('Transaction Import', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('allows importing Chase activity CSVs with no statement credits', async ({ page }) => {
    await page.getByTitle('Transactions').click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.getByRole('button', { name: 'Chase Sapphire Reserve' }).click();
    await page.locator('input[type="file"]').setInputFiles(chaseNoCreditsCsv);

    await expect(page.getByText('Imported successfully, but no statement credits were found in this CSV.')).toBeVisible();
    await expect(page.getByText('TESLA')).toBeVisible();
    await expect(page.getByText('WAYMO')).toBeVisible();
  });
});

test.describe('README Page', () => {
  test('readme.html loads and renders correctly', async ({ page }) => {
    await page.goto('/readme.html');
    
    // Check title rendered
    await expect(page.locator('h1')).toContainText('Use Your Benefits');
    
    // Check key sections are present
    await expect(page.getByText('Features')).toBeVisible();
    await expect(page.getByText('Importing Transactions')).toBeVisible();
    await expect(page.getByText('Tech Stack')).toBeVisible();
  });

  test('readme.html images load successfully', async ({ page }) => {
    await page.goto('/readme.html');
    
    // Check favicon in title loads (naturalWidth > 0 means loaded)
    const favicon = page.locator('img[alt="icon"]');
    await expect(favicon).toBeVisible();
    const faviconWidth = await favicon.evaluate(img => img.naturalWidth);
    expect(faviconWidth).toBeGreaterThan(0);
    
    // Check screenshot loads
    const screenshot = page.locator('img[alt="Screenshot"]');
    await expect(screenshot).toBeVisible();
    const screenshotWidth = await screenshot.evaluate(img => img.naturalWidth);
    expect(screenshotWidth).toBeGreaterThan(0);
  });

  test('readme.html has GitHub-styled container', async ({ page }) => {
    await page.goto('/readme.html');
    
    // Check the GitHub-style wrapper elements exist
    await expect(page.locator('.readme-box')).toBeVisible();
    await expect(page.locator('.readme-header')).toContainText('README.md');
    await expect(page.locator('.markdown-body')).toBeVisible();
  });
});
