/**
 * Escáner de OSC para flujos partidos en trozos arbitrarios.
 * Claude termina los OSC con ST (ESC \); ConPTY del sistema los normaliza a BEL.
 * Se aceptan los dos.
 */
const MAX_OSC = 4096;

/** Devuelve lo que `parse` saque de cada OSC completo, en orden. Lo que no sirve se descarta. */
class OscScanner<T> {
  private pending = '';

  constructor(private readonly parse: (body: string) => T | null) {}

  feed(chunk: string): T[] {
    const found: T[] = [];
    let data = this.pending ? this.pending + chunk : chunk;
    this.pending = '';
    let pos = 0;
    for (;;) {
      const start = data.indexOf('\x1b]', pos);
      if (start < 0) {
        // Un ESC al final puede ser el inicio de un OSC partido.
        if (data.endsWith('\x1b')) this.pending = '\x1b';
        return found;
      }
      const end = findTerminator(data, start + 2);
      if (end === null) {
        const rest = data.slice(start);
        // Secuencia demasiado larga: no es lo que se busca, se descarta.
        if (rest.length <= MAX_OSC) this.pending = rest;
        return found;
      }
      const item = end.aborted ? null : this.parse(data.slice(start + 2, end.index));
      if (item !== null) found.push(item);
      pos = end.next;
    }
  }
}

/** Títulos OSC 0 y 2. */
export class OscTitleScanner extends OscScanner<string> {
  constructor() {
    super(parseTitle);
  }
}

/** Estados que anuncia Codex (OSC 7501). `done` llega al acabar el turno, antes de `idle`; `clear` quita un bloqueo anunciado antes. */
export type AgentState = 'idle' | 'working' | 'done' | 'blocked' | 'clear';

export interface AgentSignal {
  state: AgentState;
  app?: string;
  /** Con `blocked`: `permission`, entre otros. */
  kind?: string;
  id?: string;
}

/**
 * OSC 7501, observado en Codex 0.179.0: `7501;state=working:app=codex`, y `blocked` con `kind=permission`.
 * Claude Code solo lo consulta (`7501;?`): eso no es un estado y se descarta. Ver docs/investigacion/R7-señales-codex.md.
 */
export class OscAgentScanner extends OscScanner<AgentSignal> {
  constructor() {
    super(parseAgentState);
  }
}

function findTerminator(data: string, from: number): { index: number; next: number; aborted?: boolean } | null {
  for (let i = from; i < data.length; i++) {
    const c = data.charCodeAt(i);
    if (c === 0x07) return { index: i, next: i + 1 };
    if (c === 0x1b) {
      if (i + 1 >= data.length) return null;
      if (data.charCodeAt(i + 1) === 0x5c) return { index: i, next: i + 2 };
      // ESC seguido de otra cosa: OSC abortado, el contenido no sirve.
      return { index: i, next: i, aborted: true };
    }
  }
  return null;
}

function parseTitle(body: string): string | null {
  const semi = body.indexOf(';');
  if (semi < 0) return null;
  const code = body.slice(0, semi);
  return code === '0' || code === '2' ? body.slice(semi + 1) : null;
}

const AGENT_STATES: readonly string[] = ['idle', 'working', 'done', 'blocked', 'clear'];
const MAX_FIELD = 64;

function parseAgentState(body: string): AgentSignal | null {
  if (!body.startsWith('7501;')) return null;
  let state: AgentState | null = null;
  const signal: Omit<AgentSignal, 'state'> = {};
  for (const field of body.slice(5).split(':')) {
    const eq = field.indexOf('=');
    if (eq < 0) continue;
    const key = field.slice(0, eq);
    const value = field.slice(eq + 1, eq + 1 + MAX_FIELD);
    if (key === 'state' && AGENT_STATES.includes(value)) state = value as AgentState;
    else if (key === 'app') signal.app = value;
    else if (key === 'kind') signal.kind = value;
    else if (key === 'id') signal.id = value;
  }
  return state === null ? null : { state, ...signal };
}

export type TitleKind = 'working' | 'ready' | 'other';

/**
 * Observado en Claude Code 2.1.316: `◐ ◑` (U+25D0, U+25D1) mientras trabaja y
 * `✳` (U+2733) sin trabajar. Se tolera braille por si vuelve en otra versión.
 */
export function classifyTitle(title: string): TitleKind {
  const first = title.codePointAt(0);
  if (first === undefined) return 'other';
  if (first === 0x25d0 || first === 0x25d1) return 'working';
  if (first >= 0x2801 && first <= 0x28ff) return 'working';
  if (first === 0x2733) return 'ready';
  return 'other';
}

/**
 * ¿El título dice que Claude corre en esa terminal? Desde Claude Code 2.1.330, al arrancar pone `claude` y
 * el ✳ llega recién con la primera respuesta (#14). Solo dispara la búsqueda del proceso en una PowerShell:
 * la confirmación es la foto de procesos y el archivo de sesión, así que un título parecido no basta.
 */
export function isClaudeTitle(title: string): boolean {
  return classifyTitle(title) !== 'other' || /^\s*claude(\s|$)/i.test(title);
}
