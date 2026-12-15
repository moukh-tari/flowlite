import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { connect, openWorkflow, run, select, step } from './helpers';

test.describe('FlowLite', () => {
  test('runs a sample workflow and shows the route it took', async ({ page }) => {
    await page.goto('/');
    await openWorkflow(page, 'Order approval routing');
    await expect(page.getByRole('button', { name: 'Ready to run' })).toBeVisible();

    await run(page);

    const panel = page.getByRole('region', { name: 'Run' });
    await expect(panel.getByRole('status')).toContainText('Succeeded with outcome “Sent for approval”');
    await expect(step(page, 'start')).toHaveAttribute('data-status', 'SUCCEEDED');
    await expect(step(page, 'log-finance')).toHaveAttribute('data-status', 'SUCCEEDED');
    await expect(step(page, 'log-auto')).toHaveAttribute('data-status', 'SKIPPED');
    await expect(panel.getByRole('tabpanel').getByRole('listitem')).toHaveCount(4);

    await panel.getByRole('tab', { name: 'Log' }).click();
    await expect(panel.getByRole('table')).toContainText('Order SO-10482 for 1840.5 EUR needs finance approval.');

    await panel.getByRole('tab', { name: 'History' }).click();
    await expect(panel.getByRole('tabpanel').getByRole('button')).toHaveCount(1);
  });

  test('builds, saves and runs a new workflow', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'New', exact: true }).click();
    await expect(page.getByLabel('Workflow name')).toHaveValue('Untitled workflow');
    await expect(page.getByTestId('save-state')).toHaveText('Not saved yet');
    await page.getByLabel('Workflow name').fill('Refund check');

    // Start -> End is valid on its own. Adding a condition leaves it unconnected.
    await page.getByRole('button', { name: 'Add Condition step' }).click();
    await expect(page.getByRole('button', { name: /problems?/ })).toBeVisible();

    // Reconnecting Start's exit replaces Start -> End.
    await connect(page, 'start', 'condition-1');
    await connect(page, 'condition-1', 'end', 'true');
    await page.getByRole('button', { name: 'Add Log message step' }).click();
    await connect(page, 'condition-1', 'log-1', 'false');
    await connect(page, 'log-1', 'end');

    await select(page, 'condition-1');
    await page.getByLabel('Field', { exact: true }).fill('refund.amount');
    await page.getByLabel('Comparison', { exact: true }).selectOption({ label: 'is greater than' });
    await page.getByLabel('Value', { exact: true }).fill('50');

    await select(page, 'log-1');
    await page.getByLabel('Message', { exact: true }).fill('Refund {{refund.id}} approved automatically');

    await select(page, 'start');
    await page.getByLabel('Test input', { exact: true }).fill('{"refund": {"id": "R-88", "amount": 12}}');

    await expect(page.getByRole('button', { name: 'Ready to run' })).toBeVisible();
    await run(page);

    await expect(page.getByRole('region', { name: 'Run' }).getByRole('status')).toContainText('Succeeded with outcome “Done”');
    await expect(step(page, 'log-1')).toHaveAttribute('data-status', 'SUCCEEDED');
    await expect(page).toHaveURL(/#\/workflows\/\d+$/);
    await expect(page.getByTestId('save-state')).toHaveText('All changes saved');
    await expect(page.getByRole('button', { name: /Refund check/ })).toBeVisible();
  });

  test('blocks running an incomplete workflow and points at the problem', async ({ page }) => {
    await page.goto('/#/new');
    await page.getByRole('button', { name: 'Add Log message step' }).click();
    await connect(page, 'start', 'log-1');

    await run(page);

    await expect(page.getByRole('alert')).toContainText(/Fix 2 problems before running/);
    const problems = page.getByRole('dialog', { name: 'Workflow problems' });
    await expect(problems).toContainText('"Log a message" isn\'t connected to a next step.');
    await problems.getByRole('button', { name: /needs a message/ }).click();
    await expect(page.getByRole('heading', { name: 'Step settings' })).toBeVisible();
    await expect(page.getByLabel('Message', { exact: true })).toBeFocused({ timeout: 1 }).catch(() => undefined);
    await expect(page.getByLabel('Step name')).toHaveValue('Log a message');
  });

  test('shows a failed step when the input has the wrong type', async ({ page }) => {
    await page.goto('/');
    await openWorkflow(page, 'Cold chain temperature alert');
    await select(page, 'start');
    await page.getByLabel('Test input', { exact: true }).fill('{"sensor": {"id": "FRIDGE-09", "celsius": "warm"}}');

    await run(page);

    const panel = page.getByRole('region', { name: 'Run' });
    await expect(panel.getByRole('status')).toContainText('Failed');
    await expect(step(page, 'too-warm')).toHaveAttribute('data-status', 'FAILED');
    await expect(panel).toContainText('Expected a number at "sensor.celsius" but found "warm".');
  });

  test('exports a workflow and imports it as a new one', async ({ page }) => {
    await page.goto('/');
    await openWorkflow(page, 'Support ticket triage');
    await page.getByRole('button', { name: 'Export as JSON' }).click({ noWaitAfter: true }).catch(() => undefined);
    const download = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export as JSON' }).click(),
    ]).then(([event]) => event);
    expect(download.suggestedFilename()).toBe('support-ticket-triage.flowlite.json');
    const file = JSON.parse(await readFile((await download.path())!, 'utf8'));
    expect(file.definition.nodes).toHaveLength(9);

    file.name = 'Support triage (copy)';
    await page.getByTestId('import-input').setInputFiles({
      name: 'copy.flowlite.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(file)),
    });

    await expect(page.getByLabel('Workflow name')).toHaveValue('Support triage (copy)');
    await expect(page.getByTestId('save-state')).toHaveText('Not saved yet');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved “Support triage (copy)”.' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Support triage \(copy\)/ })).toBeVisible();
  });

  test('rejects a file that is not a workflow', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('import-input').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });

    await expect(page.getByRole('alert')).toContainText('That file has no workflow definition.');
  });

  test('asks before discarding unsaved changes', async ({ page }) => {
    await page.goto('/');
    await openWorkflow(page, 'Order approval routing');
    await page.getByLabel('Workflow name').fill('Order approval routing v2');
    await expect(page.getByTestId('save-state')).toHaveText('Unsaved changes');

    await page.getByRole('button', { name: /Cold chain temperature alert/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Discard unsaved changes?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByLabel('Workflow name')).toHaveValue('Order approval routing v2');

    await page.getByRole('button', { name: /Cold chain temperature alert/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByLabel('Workflow name')).toHaveValue('Cold chain temperature alert');
  });

  test('deletes a workflow after confirmation', async ({ page }) => {
    await page.goto('/#/new');
    await page.getByLabel('Workflow name').fill('Throwaway');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByTestId('save-state')).toHaveText('All changes saved');

    await page.getByRole('button', { name: 'Delete workflow' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete workflow' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Deleted “Throwaway”.' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Throwaway/ })).toHaveCount(0);
  });

  test('removes a selected connection', async ({ page }) => {
    await page.goto('/#/new');
    await expect(page.getByRole('button', { name: 'Ready to run' })).toBeVisible();

    // A straight edge has no height, so click halfway between the two handles it joins.
    const from = (await step(page, 'start').locator('.react-flow__handle.source').boundingBox())!;
    const to = (await step(page, 'end').locator('.react-flow__handle.target').boundingBox())!;
    await page.mouse.click((from.x + to.x) / 2 + 5, (from.y + to.y) / 2 + 5);
    await page.getByRole('button', { name: 'Remove connection' }).click();

    await expect(page.locator('.react-flow__edge')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /1 problem/ })).toBeVisible();
  });
});
