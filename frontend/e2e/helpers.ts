import { expect, type Locator, type Page } from '@playwright/test';

export function step(page: Page, id: string): Locator {
  return page.getByTestId(`step-${id}`);
}

/** Drags a connection from a step's exit to another step's entry. */
export async function connect(page: Page, from: string, to: string, exit?: 'true' | 'false') {
  const source = exit
    ? step(page, from).locator(`.react-flow__handle.source[data-handleid="${exit}"]`)
    : step(page, from).locator('.react-flow__handle.source');
  const target = step(page, to).locator('.react-flow__handle.target');
  await source.dragTo(target);
}

export async function openWorkflow(page: Page, name: string) {
  await page.getByRole('complementary', { name: 'Workflows and steps' }).getByRole('button', { name: new RegExp(name) }).click();
  await expect(page.getByLabel('Workflow name')).toHaveValue(name);
}

export async function run(page: Page) {
  await page.getByRole('button', { name: 'Run', exact: true }).click();
}

/** Selects a step by clicking its title so a drag isn't mistaken for a move. */
export async function select(page: Page, id: string) {
  await step(page, id).locator('span.truncate').first().click();
}
