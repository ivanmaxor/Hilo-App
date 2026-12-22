import type { PlanUsage } from './usage';
import type { CodexUsage } from './codexUsage';
import type { ThemeName } from './types';

/** Los dos medidores de la barra lateral: cada uno se puede anclar en una ventanita o dejar en una línea. */
export type UsageModel = 'claude' | 'codex';

export interface UsagePanel {
  pinned: Record<UsageModel, boolean>;
  mini: Record<UsageModel, boolean>;
  /** Dónde quedó la ventanita. */
  pos?: { x: number; y: number };
}

/** Lo que recibe la ventanita: nada más que esto. */
export interface FloatState {
  theme: ThemeName;
  claude: PlanUsage | null;
  codex: CodexUsage | null;
  panel: UsagePanel;
}

export const isUsageModel = (v: unknown): v is UsageModel => v === 'claude' || v === 'codex';

/** De lo guardado en disco (o de un archivo anterior a esto) a un estado válido. */
export function usagePanel(raw: unknown): UsagePanel {
  const r = (raw && typeof raw === 'object' ? raw : {}) as { pinned?: Record<string, unknown>; mini?: Record<string, unknown>; pos?: { x?: unknown; y?: unknown } };
  const out: UsagePanel = {
    pinned: { claude: r.pinned?.claude === true, codex: r.pinned?.codex === true },
    mini: { claude: r.mini?.claude === true, codex: r.mini?.codex === true },
  };
  const { x, y } = r.pos ?? {};
  if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) out.pos = { x, y };
  return out;
}
