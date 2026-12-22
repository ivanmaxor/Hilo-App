import type { PersistedState } from './types';

export const RESTORE_FILE = 'state.antes-de-codex.json';

/**
 * La copia para volver atrás, hecha al encender «Codex (beta)»: el estado sin nada de Codex. Una versión de Hilo
 * anterior tomaría una sesión de Codex por una de Claude, así que no se incluyen.
 */
export function restorePoint(state: PersistedState): PersistedState {
  const copy = structuredClone(state);
  for (const project of copy.projects) project.sessions = project.sessions.filter((s) => s.kind !== 'codex');
  copy.settings.codexBeta = false;
  delete copy.ui.usagePanel;
  return copy;
}
