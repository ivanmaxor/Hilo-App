/**
 * Uso del plan de ChatGPT, tal como Codex lo pone en el título de la terminal cuando se le pide
 * (`tui.terminal_title` con `five-hour-limit` y `weekly-limit`, ver `buildCodexArgs`). Lógica pura.
 * El título no dice cuándo se renueva: eso llega de `codex app-server` (main/codexLimits.ts).
 */
export interface CodexUsage {
  /** Cuándo llegó el dato, en milisegundos. */
  at: number;
  /** Porcentaje usado de la ventana de 5 horas. */
  session?: number;
  /** Porcentaje usado de la semana. */
  week?: number;
  /** Cuándo se renueva cada ventana, en milisegundos. */
  sessionResetsAt?: number;
  weekResetsAt?: number;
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

/** La respuesta de `account/rateLimits/read`. Cada ventana se reconoce por su duración: 5 horas o una semana. */
export function parseRateLimits(result: unknown, now: number): CodexUsage | null {
  const limits = (result as { rateLimits?: Record<string, unknown> } | null | undefined)?.rateLimits;
  if (!limits || typeof limits !== 'object') return null;
  const out: CodexUsage = { at: now };
  for (const raw of [limits.primary, limits.secondary]) {
    const w = raw as { usedPercent?: unknown; windowDurationMins?: unknown; resetsAt?: unknown } | null | undefined;
    if (!w || typeof w.usedPercent !== 'number' || !(w.usedPercent >= 0 && w.usedPercent <= 1000)) continue;
    const key = w.windowDurationMins === 300 ? 'session' : w.windowDurationMins === 10_080 ? 'week' : null;
    if (!key) continue;
    out[key] = Math.min(100, Math.round(w.usedPercent));
    // Segundos desde 1970.
    if (typeof w.resetsAt === 'number' && w.resetsAt > 1e9 && w.resetsAt < 1e11) out[`${key}ResetsAt`] = w.resetsAt * 1000;
  }
  return out.session === undefined && out.week === undefined ? null : out;
}

/** El título no dice cuándo se renueva: se conserva la hora que ya se sabía mientras no haya pasado. */
export function mergeCodexUsage(prev: CodexUsage | null, next: CodexUsage): CodexUsage {
  const out: CodexUsage = { ...next };
  for (const key of ['sessionResetsAt', 'weekResetsAt'] as const) {
    const known = prev?.[key];
    if (out[key] === undefined && known !== undefined && known > next.at) out[key] = known;
  }
  return out;
}
