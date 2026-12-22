import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { uuid } from './claude-helpers';
import { cleanup, launch, makeState, newDataDir } from './helpers';

test('sin «Codex (beta)» no hay nada de Codex; al encenderla queda una copia para volver atrás', async () => {
  const dataDir = newDataDir();
  const state = makeState([{ id: uuid(), kind: 'claude', name: 'Una' }]);
  const ctx = await launch({ dataDir, state, width: 1100, height: 600 });
  const copy = join(dataDir, 'state.antes-de-codex.json');
  const row = ctx.page.locator('.sidebar .row', { has: ctx.page.getByText('Una', { exact: true }) });
  try {
    const { page } = ctx;
    await expect(page.locator('.sidebar [data-usage="full"]')).toBeVisible();
    await expect(page.locator('.sidebar .usage-head')).toHaveCount(0);
    await expect(row.locator('.agent-icon')).toBeHidden();
    await row.click({ button: 'right' });
    await expect(page.getByRole('menuitem', { name: /Renombrar/ })).toBeVisible();
    await expect(page.locator('[data-action^="handoff"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(existsSync(copy)).toBe(false);

    await page.evaluate(() => (window as any).__hiloTest.app.get() && (window as any).hilo.dispatch({ type: 'settings/set', patch: { codexBeta: true } }));
    await expect(row.locator('.agent-icon')).toBeVisible();
    await expect(page.locator('.sidebar .usage-head')).toBeVisible();
    await row.click({ button: 'right' });
    await expect(page.locator('[data-action^="handoff"]')).toHaveCount(3);
    await page.keyboard.press('Escape');
    const saved = JSON.parse(readFileSync(copy, 'utf8'));
    expect(saved.settings.codexBeta).toBe(false);
    expect(saved.projects[0].sessions).toHaveLength(1);
  } finally {
    await ctx.close();
    cleanup(dataDir);
  }
});
