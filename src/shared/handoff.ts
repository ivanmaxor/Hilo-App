import type { SessionKind } from './types';

/**
 * Relevo entre agentes (idea 52 y 56): seguir en una sesión nueva, del mismo agente o de otro, el trabajo de una
 * sesión. Hilo solo pega texto, sin Enter. El resumen lo escribe el propio agente en un archivo del proyecto y el
 * otro lo lee: Hilo no lee ninguna conversación ni el archivo.
 */
export type AgentKind = Exclude<SessionKind, 'shell'>;

export const AGENT_NAME: Record<AgentKind, string> = { claude: 'Claude', codex: 'Codex' };

export const HANDOFF_FILE = 'relevo-hilo.md';

export const otherAgent = (kind: AgentKind): AgentKind => (kind === 'claude' ? 'codex' : 'claude');

/**
 * A Codex le llega siempre en una sola línea: pegado mientras arranca, un salto se pierde o actúa como Enter y
 * envía el mensaje solo (probado con Codex 0.179.0). A Claude le llega en varias, que además hace que Hilo espere
 * a que atienda.
 */
export const handoffFor = (to: AgentKind, text: string): string => (to === 'codex' ? text.replace(/\n+/g, ' ') : text);

/** Se pega en la sesión que deja el trabajo. */
export function handoffRequest(to: AgentKind): string {
  return [
    `Voy a seguir este trabajo en ${AGENT_NAME[to]}. Escribe un relevo en ${HANDOFF_FILE}, en la raíz del proyecto (reemplaza el que haya):`,
    'objetivo, qué se hizo, qué se decidió, archivos tocados, qué quedó pendiente o sin verificar y cuál es el primer paso.',
    'Sin claves ni datos personales, y no lo incluyas en ningún commit.',
  ].join('\n');
}

/** Se pega en la sesión que recibe, cuando el relevo ya está escrito. */
export function handoffContinue(): string {
  return [`Lee ${HANDOFF_FILE}, en la raíz del proyecto, y continúa desde su primer paso.`, 'Si el archivo no existe, dímelo antes de hacer nada.'].join('\n');
}

/** El de origen se quedó sin uso y no puede escribir el relevo: el que recibe lo reconstruye. */
export function handoffWithoutNotes(from: AgentKind): string {
  return [
    `Vas a continuar un trabajo que llevaba ${AGENT_NAME[from]} y que no pudo dejar un relevo.`,
    'Revisa las notas y la memoria del proyecto, `git status`, `git diff` y los últimos commits.',
    'Resume en qué estaba y qué falta, y pregúntame antes de cambiar nada.',
  ].join('\n');
}
