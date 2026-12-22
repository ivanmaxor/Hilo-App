import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import type { SessionRecord } from '../shared/types';

/**
 * Busca `codex` (Codex CLI de OpenAI) en el PATH y en la carpeta global de npm.
 * Prototipo (idea 56): sin ruta en Ajustes. `HILO_CODEX_PATH` sirve para probar con una instalación aparte.
 * Hilo nunca abre ni lee `~/.codex`: el login y las sesiones los maneja Codex.
 */
export function resolveCodex(): string | null {
  const forced = process.env.HILO_CODEX_PATH;
  if (forced) return existsSync(forced) ? forced : null;
  const dirs = (process.env.PATH ?? process.env.Path ?? '').split(delimiter).filter(Boolean);
  if (process.env.APPDATA) dirs.push(join(process.env.APPDATA, 'npm'));
  for (const dir of dirs) {
    for (const ext of ['.exe', '.cmd', '.bat']) {
      const candidate = join(dir, `codex${ext}`);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

/**
 * Lo que no se elija lo hereda de la configuración del usuario. Nunca se pasa
 * `--dangerously-bypass-approvals-and-sandbox` ni `--dangerously-bypass-hook-trust`.
 * El modelo y el esfuerzo de una sesión son nombres de Claude: no se traducen a Codex.
 *
 * - `--no-daemon`: sin él, Codex lanza un servidor compartido que sobrevive a la sesión y deja que unas sesiones
 *   hereden el entorno de otras. Con él todo corre en el proceso de la sesión y se cierra con su árbol.
 * - `--no-alt-screen`: sin él dibuja en la pantalla alterna, que no tiene historial y la rueda y la barra de Hilo
 *   no pueden desplazar (D31, lo mismo que Claude Code con su pantalla completa).
 * - `-c tui.terminal_title`: Codex pone en el título cuánto queda del plan, y así Hilo lo muestra sin leer nada.
 * - `-c tui.keymap.global.toggle_fast_mode`: Alt+O, el mismo atajo del modo rápido de Claude Code.
 * Las comillas son simples a propósito: así no se rompen al pasar por `codex.cmd`.
 * Probado con Codex 0.179.0 real (R7): `--no-daemon` deja 1 proceso en vez de 3, y `--no-alt-screen` quita `?1049h`.
 */
export function buildCodexArgs(_session: SessionRecord): string[] {
  return [
    '--no-daemon',
    '--no-alt-screen',
    '-c',
    "tui.terminal_title=['activity','project','five-hour-limit','weekly-limit']",
    '-c',
    "tui.keymap.global.toggle_fast_mode='alt-o'",
  ];
}
