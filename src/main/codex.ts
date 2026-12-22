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
 * Sin opciones por ahora: lo que no se elija lo hereda de la configuración del usuario. Nunca se pasa
 * `--dangerously-bypass-approvals-and-sandbox` ni `--dangerously-bypass-hook-trust`.
 * El modelo y el esfuerzo de una sesión son nombres de Claude: no se traducen a Codex.
 */
export function buildCodexArgs(_session: SessionRecord): string[] {
  return [];
}
