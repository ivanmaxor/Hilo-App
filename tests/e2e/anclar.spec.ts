import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { uuid } from './claude-helpers';
import { cleanup, launch, makeState, newDataDir, ROOT } from './helpers';

/** El medidor de uso se minimiza a una línea y se ancla en una ventanita siempre encima. No necesita Claude ni Codex. */
test('minimizar, anclar el uso en una ventanita y devolverlo a la barra', async () => {
  const dataDir = newDataDir();
  const state = makeState([{ id: uuid(), kind: 'claude', name: 'Una' }]);
  state.settings.codexBeta = true;
  const ctx = await launch({ dataDir, state, width: 1100, height: 520 });
  const shots = join(ROOT, 'test-results', 'capturas');
  mkdirSync(shots, { recursive: true });
  try {
    const { page, app } = ctx;
    const card = page.locator('.sidebar [data-model="claude"]');
    await expect(card).toBeVisible();

    await card.locator('[data-act="mini"]').click();
    await expect(card).toHaveClass(/is-mini/);
    await card.locator('[data-act="mini"]').click();
    await expect(card).not.toHaveClass(/is-mini/);

    const opened = app.waitForEvent('window');
    await card.locator('[data-act="pin"]').click();
    const float = await opened;
    await expect(float.locator('[data-model="claude"]')).toBeVisible();
    await expect(card).toHaveCount(0);
    const onTop = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.getTitle() !== '' && w.isAlwaysOnTop()) !== undefined);
    expect(onTop).toBe(true);
    // La ventana mide lo que su contenido, también al encogerse.
    const height = () => float.evaluate(() => window.innerHeight - (document.querySelector('.float-box') as HTMLElement).offsetHeight);
    await expect.poll(height).toBeLessThanOrEqual(6);
    await float.locator('[data-act="mini"]').click();
    await expect(float.locator('.usage.is-mini')).toBeVisible();
    await expect.poll(height).toBeLessThanOrEqual(6);
    await float.locator('[data-act="mini"]').click();
    // La ventanita no tiene la API de la app, solo la suya.
    expect(await float.evaluate(() => typeof (window as any).hilo)).toBe('undefined');
    await float.screenshot({ path: join(shots, 'anclar-ventanita.png') });
    await page.screenshot({ path: join(shots, 'anclar-barra.png') });

    const closed = float.waitForEvent('close');
    await float.locator('[data-act="close"]').click();
    await closed;
    await expect(card).toBeVisible();
    await page.screenshot({ path: join(shots, 'anclar-devuelto.png') });
  } finally {
    await ctx.close();
    cleanup(dataDir);
  }
});

test('arranca con un dato de uso guardado y el medidor anclado', async () => {
  const dataDir = newDataDir();
  mkdirSync(join(dataDir, 'hooks'), { recursive: true });
  const resets = Math.floor(Date.now() / 1000) + 3600;
  writeFileSync(join(dataDir, 'hooks', `usage-${uuid()}.json`), JSON.stringify({ five_hour: { used: 11, resets_at: resets } }));
  const state = makeState([{ id: uuid(), kind: 'claude', name: 'Una' }]);
  state.settings.codexBeta = true;
  state.ui.usagePanel = { pinned: { claude: true, codex: false }, mini: { claude: false, codex: false } };
  const ctx = await launch({ dataDir, state });
  try {
    await expect.poll(() => ctx.app.windows().length, { timeout: 15_000 }).toBe(2);
    const float = ctx.app.windows().find((w) => w.url().endsWith('float.html'))!;
    await expect(float.locator('.usage-row[data-window="session"] .usage-pct')).toHaveText('11 %');
    await expect(ctx.page.locator('.sidebar [data-model="claude"]')).toHaveCount(0);
    await expect(float.locator('.usage-in')).toHaveText(/^(1 h|59 min)/);
    mkdirSync(join(ROOT, 'test-results', 'capturas'), { recursive: true });
    await float.screenshot({ path: join(ROOT, 'test-results', 'capturas', 'anclar-reset.png') });
  } finally {
    await ctx.close();
    cleanup(dataDir);
  }
});
