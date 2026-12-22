import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { uuid } from './claude-helpers';
import { cleanup, launch, makeState, newDataDir, ROOT } from './helpers';

/**
 * El ícono del agente (Claude Code o Codex) va a la izquierda del estado, en la barra lateral y en las pestañas.
 * Sesiones dormidas: no gasta nada ni necesita ninguno de los dos instalado.
 */
test('cada sesión muestra el ícono de su agente a la izquierda del estado, y la PowerShell no', async () => {
  const dataDir = newDataDir();
  const [c, x, s] = [uuid(), uuid(), uuid()];
  const state = makeState([
    { id: c, kind: 'claude', name: 'Con Claude' },
    { id: x, kind: 'codex', name: 'Con Codex' },
    { id: s, kind: 'shell', name: 'Terminal' },
  ]);
  state.settings.codexBeta = true;
  const ctx = await launch({ dataDir, state, width: 1100, height: 520 });
  const shots = join(ROOT, 'test-results', 'capturas');
  mkdirSync(shots, { recursive: true });
  try {
    const { page } = ctx;
    const expected: [string, 'claude' | 'codex' | null][] = [
      [c, 'claude'],
      [x, 'codex'],
      [s, null],
    ];
    for (const [id, agent] of expected) {
      for (const where of [`.row[data-session="${id}"]`, `.tab[data-tab="${id}"]`]) {
        const el = page.locator(where);
        await expect(el, where).toBeVisible();
        const icons = el.locator('.agent-icon');
        await expect(icons, where).toHaveCount(agent ? 1 : 0);
        if (!agent) continue;
        await expect(icons.first()).toHaveAttribute('data-agent', agent);
        // Orden: ícono del agente, luego el estado, luego el nombre.
        const order = await el.evaluate((node) => {
          const kids = [...node.querySelectorAll('svg')].map((v) => v.getAttribute('class') ?? '');
          return { agent: kids.findIndex((k) => k.includes('agent-icon')), status: kids.findIndex((k) => k.split(' ').includes('st')) };
        });
        expect(order.agent, where).toBeGreaterThanOrEqual(0);
        expect(order.agent, where).toBeLessThan(order.status);
      }
    }
    // Una sola tecla de color por agente, y distintas entre sí.
    const colors = await page.evaluate(
      ([a, b]) => [a, b].map((id) => getComputedStyle(document.querySelector(`.row[data-session="${id}"] .agent-icon`)!).color),
      [c, x],
    );
    expect(colors[0]).not.toBe(colors[1]);

    await page.screenshot({ path: join(shots, 'agente-iconos-oscuro.png') });
    await page.evaluate(() => (window as any).hilo.dispatch({ type: 'settings/set', patch: { theme: 'light' } }));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.screenshot({ path: join(shots, 'agente-iconos-claro.png') });
  } finally {
    await ctx.close();
    cleanup(dataDir);
  }
});
