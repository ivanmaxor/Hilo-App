/**
 * Uso del plan de ChatGPT, tal como Codex lo pone en el título de la terminal cuando se le pide
 * (`tui.terminal_title` con `five-hour-limit` y `weekly-limit`, ver `buildCodexArgs`). Lógica pura.
 * Codex solo dice cuánto queda, no cuándo se renueva.
 */
export interface CodexUsage {
  /** Cuándo llegó el dato, en milisegundos. */
  at: number;
  /** Porcentaje usado de la ventana de 5 horas. */
  session?: number;
  /** Porcentaje usado de la semana. */
  week?: number;
}

function used(title: string, label: string): number | undefined {
  // El elemento ocupa un tramo entero entre barras: el nombre del proyecto no puede hacerse pasar por él a medias.
  const m = new RegExp(`(?:^|\\|)\\s*${label} (\\d{1,3})% left\\s*(?=\\||$)`).exec(title);
  if (!m) return undefined;
  const left = Number(m[1]);
  return left <= 100 ? 100 - left : undefined;
}

/** null si el título no trae ningún límite (al arrancar Codex tarda en tenerlos). */
export function parseCodexTitle(title: string, now: number): CodexUsage | null {
  const session = used(title, '5h');
  const week = used(title, 'weekly');
  if (session === undefined && week === undefined) return null;
  const out: CodexUsage = { at: now };
  if (session !== undefined) out.session = session;
  if (week !== undefined) out.week = week;
  return out;
}
