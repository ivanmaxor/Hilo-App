import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanup, launch, makeState, readSink, ROOT, settle, waitForSink, waitForText } from './helpers';

// Relevo entre agentes sin Claude ni Codex reales: cada uno es un .cmd que arranca la shell de prueba.

const A = randomUUID();

test('continuar en Codex pide el relevo en el origen, y el destino lo recibe sin Enter', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'hilo-relevo-'));
  const bin = join(tmp, 'bin');
  mkdirSync(bin);
  const fake = (name: string, sink: string) => {
    const path = join(bin, `${name}.cmd`);
    writeFileSync(path, `@echo off\r\n"${process.execPath}" "${join(ROOT, 'tests', 'fixtures', 'sink.cjs')}" "${join(tmp, sink)}" --bracket\r\n`);
    return path;
  };
  const claudeSink = join(tmp, 'claude.bin');
  const codexSink = join(tmp, 'codex.bin');
  const state = makeState([{ id: A, kind: 'claude', name: 'Origen' }], ROOT);
  state.settings.claudePath = fake('claude', 'claude.bin');
  state.settings.codexBeta = true;
  const ctx = await launch({ state, env: { HILO_CODEX_PATH: fake('codex', 'codex.bin') }, width: 1400, height: 800 });
  const { page } = ctx;
  // Por el nombre exacto: la fila también muestra la rama, que puede contener «codex».
  const row = (name: string) => page.locator('.sidebar .row').filter({ has: page.getByText(name, { exact: true }) });
  const menu = async (name: string, action: string) => {
    await row(name).click({ button: 'right' });
    await page.locator(`[data-action="${action}"]`).click();
  };
  const activeName = () =>
    page.evaluate(() => {
      const { state } = (window as any).__hiloTest.app.get();
      return state.projects.flatMap((p: any) => p.sessions).find((s: any) => s.id === state.ui.activeSessionId)?.name;
    });
  // Lo pegado llega envuelto, y detrás del cierre no puede venir un Enter.
  const pasted = async (sink: string, expected: string) => {
    await waitForSink(sink, (b) => b.toString('utf8').includes('\x1b[201~'));
    await settle(400);
    const text = readSink(sink).toString('utf8');
    expect(text).toContain(expected);
    expect(text.slice(text.lastIndexOf('\x1b[201~') + 6)).not.toContain('\r');
  };
  try {
    await page.evaluate((id) => (window as any).__hiloTest.wakeSession(id), A);
    await waitForText(page, A, 'LISTO');

    await menu('Origen', 'handoff-continue');
    await pasted(claudeSink, 'Voy a seguir este trabajo en Codex');
    expect(await activeName()).toBe('Origen');
    // La nueva sigue la numeración, sea del agente que sea.
    await expect(row('Sesión 1')).toHaveCount(1);
    expect(readSink(codexSink).toString('utf8')).not.toContain('relevo');

    await menu('Sesión 1', 'handoff-paste');
    await pasted(codexSink, 'Lee relevo-hilo.md');
    expect(await activeName()).toBe('Sesión 1');

    await menu('Origen', 'handoff-without');
    await pasted(codexSink, 'no pudo dejar un relevo');
    expect(await activeName()).toBe('Sesión 2');
  } finally {
    await ctx.close();
    cleanup(ctx.dataDir);
    rmSync(tmp, { recursive: true, force: true, maxRetries: 3 });
  }
});
