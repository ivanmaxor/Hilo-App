import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCodexArgs } from '../../src/main/codex';
import { OscAgentScanner, OscTitleScanner, type AgentSignal } from '../../src/shared/oscScanner';
import { initialState, transition, type MachineEvent, type MachineState } from '../../src/shared/statusMachine';

// Un turno corto de Codex CLI 0.179.0 (idea 56): solo sus OSC 0 y 7501, sin pantalla ni rutas.
const FIXTURE = join(__dirname, '..', '..', 'docs', 'investigacion', 'fixtures', 'codex-turno-osc.jsonl');

interface Line {
  data?: string;
  exit?: number;
}

function chunks(): string[] {
  return readFileSync(FIXTURE, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Line)
    .flatMap((l) => (l.data !== undefined ? [l.data] : []));
}

const BEL = '\x07';
const osc7501 = (body: string) => `\x1b]7501;${body}${BEL}`;

function states(signals: AgentSignal[]): string[] {
  return signals.map((s) => s.state);
}

describe('OscAgentScanner con la grabación real de Codex', () => {
  it('saca los cinco estados en el orden en que Codex los anunció', () => {
    const scanner = new OscAgentScanner();
    const all = chunks().flatMap((c) => scanner.feed(c));
    expect(states(all)).toEqual(['blocked', 'clear', 'idle', 'working', 'done', 'idle', 'clear']);
    expect(all[0]).toEqual({ state: 'blocked', app: 'codex', kind: 'permission', id: 'startup/hooks' });
    expect(all[3]).toEqual({ state: 'working', app: 'codex' });
  });

  it('da lo mismo con la salida partida en trozos de 1 byte', () => {
    const whole = new OscAgentScanner();
    const split = new OscAgentScanner();
    const joined = chunks().join('');
    const a = states(whole.feed(joined));
    const b: AgentSignal[] = [];
    for (const ch of joined) b.push(...split.feed(ch));
    expect(states(b)).toEqual(a);
  });

  it('el escáner de títulos sigue viendo los títulos de Codex y no confunde 7501 con un título', () => {
    const titles = new OscTitleScanner();
    const seen = chunks().flatMap((c) => titles.feed(c));
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((t) => !t.startsWith('7501'))).toBe(true);
  });
});

describe('OscAgentScanner: lo que descarta', () => {
  it('la consulta de Claude Code (7501;?) no es un estado', () => {
    expect(new OscAgentScanner().feed(osc7501('?'))).toEqual([]);
  });

  it('un estado desconocido, un OSC de otro número y un título no cuentan', () => {
    const scanner = new OscAgentScanner();
    expect(scanner.feed(osc7501('state=dormido:app=codex'))).toEqual([]);
    expect(scanner.feed('\x1b]0;state=working' + BEL)).toEqual([]);
    expect(scanner.feed('\x1b]7502;state=working' + BEL)).toEqual([]);
  });

  it('acepta el estado con el terminador ST (ESC \\) y descarta un OSC abortado', () => {
    const scanner = new OscAgentScanner();
    expect(states(scanner.feed('\x1b]7501;state=working:app=codex\x1b\\'))).toEqual(['working']);
    expect(scanner.feed('\x1b]7501;state=idle\x1bX')).toEqual([]);
  });

  it('recorta un valor larguísimo y no se rompe con una secuencia sin cerrar', () => {
    const scanner = new OscAgentScanner();
    const [one] = scanner.feed(osc7501(`state=blocked:id=${'x'.repeat(3000)}`));
    expect(one?.state).toBe('blocked');
    expect(one?.id).toHaveLength(64);
    // Sin cerrar y más larga que el máximo de un OSC: se descarta y no atasca lo que sigue.
    expect(scanner.feed(`\x1b]7501;state=blocked:id=${'x'.repeat(5000)}`)).toEqual([]);
    expect(scanner.feed(osc7501('state=idle:app=codex'))).toHaveLength(1);
    expect(scanner.feed('\x1b]7501;state=working')).toEqual([]);
  });
});

function run(events: MachineEvent[], kind: 'codex' | 'shell' | 'claude' = 'codex'): { seen: string[]; last: MachineState } {
  let s = initialState(kind);
  const seen: string[] = [];
  let t = 0;
  for (const ev of events) {
    s = transition(s, ev, (t += 1000));
    if (seen[seen.length - 1] !== s.status) seen.push(s.status);
  }
  return { seen, last: s };
}

const agent = (state: 'idle' | 'working' | 'done' | 'blocked' | 'clear'): MachineEvent => ({ t: 'agent', state });

describe('máquina de estados con Codex', () => {
  it('el turno real: arrancando, espera la revisión de hooks, lista, trabaja y termina sin leer', () => {
    const scanner = new OscAgentScanner();
    const events: MachineEvent[] = [{ t: 'spawn' }];
    for (const c of chunks()) for (const sig of scanner.feed(c)) events.push(agent(sig.state));
    expect(run(events).seen).toEqual(['starting', 'waiting', 'idle', 'working', 'done']);
  });

  it('el `idle` que sigue a `done` no borra el "sin leer", y mirarla sí', () => {
    const { last } = run([{ t: 'spawn' }, agent('idle'), agent('working'), agent('done'), agent('idle')]);
    expect(last.status).toBe('done');
    expect(transition(last, { t: 'viewed' }, 9000).status).toBe('idle');
  });

  it('un permiso a mitad de turno la deja esperando, y `clear` la suelta', () => {
    const { seen, last } = run([{ t: 'spawn' }, agent('idle'), agent('working'), agent('blocked'), agent('clear')]);
    expect(seen).toEqual(['starting', 'idle', 'working', 'waiting', 'idle']);
    expect(last.status).toBe('idle');
  });

  it('Esc mientras trabaja: Codex anuncia `idle` sin `done` y queda como terminada', () => {
    expect(run([{ t: 'spawn' }, agent('idle'), agent('working'), agent('idle')]).last.status).toBe('done');
  });

  it('un `clear` o un `done` sueltos no inventan estados', () => {
    expect(run([{ t: 'spawn' }, agent('idle'), agent('clear')]).last.status).toBe('idle');
    expect(run([{ t: 'spawn' }, agent('idle'), agent('done')]).last.status).toBe('idle');
  });

  it('sin proceso vivo, una señal tardía no cambia nada', () => {
    const { last } = run([{ t: 'spawn' }, agent('idle'), { t: 'exit', code: 0, requested: true }, agent('working')]);
    expect(last.status).toBe('asleep');
  });

  it('una salida limpia la duerme y un código distinto de 0 la marca con error', () => {
    expect(run([{ t: 'spawn' }, { t: 'exit', code: 0, requested: false }]).last.status).toBe('asleep');
    expect(run([{ t: 'spawn' }, { t: 'exit', code: 2, requested: false }]).last.status).toBe('error');
  });

  it('si Codex no anuncia nada en el arranque (diálogo de confianza), el temporizador la pone en espera', () => {
    const { seen, last } = run([{ t: 'spawn' }, { t: 'startTimeout' }, agent('idle')]);
    expect(seen).toEqual(['starting', 'waiting', 'idle']);
    expect(last.blockedAtStart).toBe(false);
  });

  it('las señales de agente no tocan una PowerShell ni cambian cómo trabaja Claude', () => {
    expect(run([{ t: 'spawn' }, agent('working')], 'shell').last.status).toBe('idle');
    const claude = run([{ t: 'spawn' }, { t: 'title', kind: 'ready' }, { t: 'hook', name: 'UserPromptSubmit' }, { t: 'hook', name: 'Stop' }], 'claude');
    expect(claude.seen).toEqual(['starting', 'idle', 'working', 'done']);
  });
});

describe('opciones con las que Hilo abre Codex', () => {
  const args = buildCodexArgs({ id: 'x', kind: 'codex', name: 'c' } as never);

  it('sin servidor compartido y sin pantalla alterna', () => {
    expect(args).toContain('--no-daemon');
    expect(args).toContain('--no-alt-screen');
  });

  it('nunca se saltan los permisos ni la confianza de los hooks', () => {
    expect(args.some((a) => a.includes('dangerously'))).toBe(false);
  });
});
