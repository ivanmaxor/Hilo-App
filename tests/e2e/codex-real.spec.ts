import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { uuid } from './claude-helpers';
import { bufferText, cleanup, focusTerm, launch, makeState, newDataDir, ROOT, settle, status, waitStatus } from './helpers';

const beta = (state: ReturnType<typeof makeState>) => {
  state.settings.codexBeta = true;
  return state;
};

/**
 * Prototipo de la idea 56: una sesión de Codex CLI dentro de Hilo, con su estado por OSC 7501.
 * Gasta unos pocos mensajes cortos del plan de la persona. Para no tocar `~/.codex`:
 *   HILO_E2E_CODEX=1  HILO_CODEX_PATH=<codex.exe>  CODEX_HOME=<carpeta aparte, con su `codex login`>
 * HILO_E2E_CODEX_CWD: carpeta de trabajo (un repositorio git si se quiere ver Cambios).
 */
test.describe('Codex real (prototipo, idea 56)', () => {
  test.skip(process.env.HILO_E2E_CODEX !== '1' || !process.env.HILO_CODEX_PATH || !process.env.CODEX_HOME, 'Definir HILO_E2E_CODEX=1, HILO_CODEX_PATH y CODEX_HOME');
  test.setTimeout(240_000);

  const cwd = process.env.HILO_E2E_CODEX_CWD ?? join(ROOT, '.test-data', 'codex-cwd');
  if (!existsSync(cwd)) mkdirSync(cwd, { recursive: true });
  const shots = join(ROOT, 'test-results', 'capturas');
  mkdirSync(shots, { recursive: true });

  test('estado por OSC 7501: lista, trabaja, termina, pide permiso; marca en la barra y sin hooks de Claude', async () => {
    const dataDir = newDataDir();
    const a = uuid();
    const ctx = await launch({ dataDir, state: beta(makeState([{ id: a, kind: 'codex', name: 'Codex de prueba' }], cwd)) });
    try {
      const { page } = ctx;
      await page.evaluate((id) => (window as any).__hiloTest.selectSession(id), a);

      // Arranca y anuncia `idle` por sí sola.
      await waitStatus(page, a, 'idle', 60_000).catch(async (err) => {
        console.log('Pantalla al arrancar:\n', (await bufferText(page, a)).trim().slice(-1200));
        throw err;
      });
      await expect(page.locator(`.row[data-session="${a}"] .agent-icon[data-agent="codex"]`)).toBeVisible();
      await page.screenshot({ path: join(shots, 'codex-1-lista.png') });

      // Shift+Enter inserta un salto de línea, no envía (con un Enter común Codex lo enviaría).
      await focusTerm(page, a);
      await page.keyboard.type('delta', { delay: 1 });
      await page.keyboard.press('Shift+Enter');
      await page.keyboard.type('epsilon', { delay: 1 });
      await settle(800);
      const antes = await status(page, a);
      if (antes !== 'idle') console.log(`Tras Shift+Enter el estado es ${antes}. Pantalla:\n`, (await bufferText(page, a)).trim().split('\n').slice(-14).join('\n'));
      expect(antes).toBe('idle');
      const lines = (await bufferText(page, a)).split('\n').map((l) => l.trim());
      const delta = lines.findIndex((l) => l.endsWith('delta'));
      expect(delta).toBeGreaterThanOrEqual(0);
      expect(lines[delta + 1]).toBe('epsilon');
      // Borrar lo escrito sin enviarlo: nada de esto debe llegarle al modelo.
      await page.keyboard.press('Control+C');
      await settle(600);
      expect(await bufferText(page, a)).not.toMatch(/epsilon\s*$/m);

      // El uso del plan llega por el título y sale en la barra lateral.
      await expect(page.locator('[data-usage="codex"] .usage-row').first()).toBeVisible({ timeout: 30_000 });

      // La hora de renovación llega de `codex app-server`.
      await expect(page.locator('.sidebar [data-model="codex"] .usage-in').first()).toBeVisible({ timeout: 20_000 });

      // Anclado, el medidor de Codex sale de la barra y la ventanita trae sus números; en una línea, las 5 horas.
      const card = page.locator('.sidebar [data-model="codex"]');
      const opened = ctx.app.waitForEvent('window');
      await card.locator('[data-act="pin"]').click();
      const float = await opened;
      await expect(float.locator('[data-model="codex"] .usage-row').first()).toBeVisible();
      await expect(card).toHaveCount(0);
      await float.screenshot({ path: join(shots, 'codex-6-ventanita.png') });
      await float.locator('[data-act="mini"]').click();
      await expect(float.locator('[data-model="codex"].is-mini .usage-pct')).toHaveText(/^5 h \d+ %$/);
      // La ventana se encoge con su contenido.
      await expect.poll(() => float.evaluate(() => window.innerHeight), { timeout: 5_000 }).toBeLessThan(50);
      await float.screenshot({ path: join(shots, 'codex-7-ventanita-mini.png') });
      const closed = float.waitForEvent('close');
      await float.locator('[data-act="close"]').click();
      await closed;
      await expect(card).toHaveClass(/is-mini/);
      await card.locator('[data-act="mini"]').click();

      // F2 en la terminal de Codex es de Codex: Hilo no abre el renombrado.
      await focusTerm(page, a);
      await page.keyboard.press('F2');
      await settle(800);
      await expect(page.locator(`.row[data-session="${a}"] input`)).toHaveCount(0);
      await page.keyboard.press('Escape');
      await settle(800);

      // Alt+P abre el selector de modelo; Esc lo cierra sin cambiar nada.
      await focusTerm(page, a);
      await page.keyboard.press('Alt+p');
      await expect.poll(() => bufferText(page, a), { timeout: 15_000 }).toContain('Select Model');
      await page.keyboard.press('Escape');
      await settle(800);

      // Un turno: trabaja y termina sin leer.
      await focusTerm(page, a);
      await page.keyboard.type('Responde solo con la palabra: ok', { delay: 1 });
      await settle(1200);
      await page.keyboard.press('Enter');
      await waitStatus(page, a, 'working', 30_000).catch(async (err) => {
        const st = await page.evaluate((id) => (window as any).__hiloTest.app.get().runtime[id]?.status, a);
        console.log(`Estado: ${st}. Pantalla:\n`, (await bufferText(page, a)).trim().split('\n').slice(-16).join('\n'));
        await page.screenshot({ path: join(shots, 'codex-2-sin-trabajar.png') });
        throw err;
      });
      await page.screenshot({ path: join(shots, 'codex-2-trabajando.png') });
      await waitStatus(page, a, 'done', 90_000);
      await page.screenshot({ path: join(shots, 'codex-3-termino.png') });

      // Un permiso a mitad de turno: amarillo.
      await page.evaluate((id) => (window as any).__hiloTest.selectSession(id), a);
      await focusTerm(page, a);
      await page.keyboard.type('Crea un archivo hilo-prueba.txt con el texto hola', { delay: 1 });
      await settle(1200);
      await page.keyboard.press('Enter');
      await waitStatus(page, a, 'waiting', 90_000);
      await page.screenshot({ path: join(shots, 'codex-4-permiso.png') });
      console.log('Pantalla pidiendo permiso:\n', (await bufferText(page, a)).trim().split('\n').slice(-14).join('\n'));

      // Esc: Codex no hace lo pedido y vuelve a esperar.
      await page.keyboard.press('Escape');
      await waitStatus(page, a, ['idle', 'done'], 30_000);

      // El panel Cambios lee git de la carpeta, sin saber qué agente escribió: se ve lo que Codex creó antes.
      if (process.env.HILO_E2E_CODEX_CWD) {
        await page.locator('[data-action="toggle-changes"]').click();
        await expect(page.locator('.changes')).toBeVisible();
        await expect(page.locator('.cf-row[data-file="index.html"]')).toBeVisible({ timeout: 15_000 });
        await page.locator('.cf-row[data-file="index.html"]').click();
        await settle(800);
        await page.screenshot({ path: join(shots, 'codex-5-cambios.png') });
      }

      // Hilo no preparó hooks de Claude para esta sesión.
      expect(existsSync(join(dataDir, 'hooks', `${a}.events`))).toBe(false);
    } finally {
      await ctx.close();
      cleanup(dataDir);
    }
  });

  test('relevo: un Codex recién abierto recibe el relevo completo en una línea y no lo envía', async () => {
    const dataDir = newDataDir();
    const a = uuid();
    const ctx = await launch({ dataDir, state: beta(makeState([{ id: a, kind: 'claude', name: 'Origen' }], cwd)) });
    try {
      const { page } = ctx;
      await page.locator(`.row[data-session="${a}"]`).click({ button: 'right' });
      await page.locator('[data-action="handoff-without"]').click();
      const b = await page.evaluate(() => (window as any).__hiloTest.app.get().state.ui.activeSessionId as string);
      expect(b).not.toBe(a);
      await expect.poll(() => bufferText(page, b), { timeout: 60_000 }).toContain('git status');
      await settle(3000);
      const screen = await bufferText(page, b);
      console.log('Pantalla de Codex con el relevo pegado:\n', screen.trim().split('\n').slice(-12).join('\n'));
      expect(screen).toContain('Vas a continuar');
      // La última frase está en la caja: llegó entero.
      expect(screen).toContain('cambiar nada');
      expect(screen).not.toContain('Working');
      expect(await status(page, b)).toBe('idle');
      await page.screenshot({ path: join(shots, 'codex-8-relevo.png') });
    } finally {
      await ctx.close();
      cleanup(dataDir);
    }
  });
});
