import { expect, test } from '@playwright/test';
import { openWorkflow, run, select, step } from './helpers';

/**
 * Regenerates the README screenshots: `npm run screenshots`.
 * Run against a fresh database so the sample workflows are untouched.
 */
const out = (name: string) => `../docs/screenshots/${name}.png`;

test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

test('editor after a run', async ({ page }) => {
  await page.goto('/');
  await openWorkflow(page, 'Order approval routing');
  await run(page);
  await expect(step(page, 'end-review')).toHaveAttribute('data-status', 'SUCCEEDED');
  await expect(page.getByRole('region', { name: 'Run' }).getByRole('status')).toBeVisible();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: out('run-trace') });
});

test('step settings', async ({ page }) => {
  await page.goto('/');
  await openWorkflow(page, 'Support ticket triage');
  await run(page);
  await expect(step(page, 'end-account')).toHaveAttribute('data-status', 'SUCCEEDED');
  await select(page, 'enterprise');
  await page.getByRole('region', { name: 'Run' }).getByRole('tab', { name: 'Log' }).click();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: out('step-settings') });
});

test('validation', async ({ page }) => {
  await page.goto('/');
  await openWorkflow(page, 'Support ticket triage');
  await select(page, 'log-queue');
  await page.getByRole('button', { name: 'Remove step' }).click();
  await select(page, 'urgent');
  await page.getByLabel('Field', { exact: true }).fill('');
  await page.getByRole('button', { name: /problems/ }).click();
  await expect(page.getByRole('dialog', { name: 'Workflow problems' })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: out('validation') });
});

test('failed run', async ({ page }) => {
  await page.goto('/');
  await openWorkflow(page, 'Cold chain temperature alert');
  await select(page, 'start');
  await page.getByLabel('Test input', { exact: true }).fill('{\n  "sensor": {\n    "id": "FRIDGE-07",\n    "location": "Ward 4",\n    "celsius": "sensor offline"\n  }\n}');
  await run(page);
  await expect(step(page, 'too-warm')).toHaveAttribute('data-status', 'FAILED');
  await page.mouse.move(0, 0);
  await page.screenshot({ path: out('failed-run') });
});

test('mobile', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Show workflows' }).click();
  await openWorkflow(page, 'Order approval routing');
  await run(page);
  await expect(step(page, 'end-review')).toHaveAttribute('data-status', 'SUCCEEDED');
  await page.screenshot({ path: out('mobile') });
  await context.close();
});
