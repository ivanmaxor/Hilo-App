import { spawn, spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseRateLimits, type CodexUsage } from '../shared/codexUsage';

const TIMEOUT_MS = 15_000;

/**
 * Pregunta los límites del plan a `codex app-server` (experimental en Codex 0.179.0) y lo cierra: el título de la
 * terminal trae el porcentaje pero no cuándo se renueva. El login lo maneja Codex; Hilo no lee ~/.codex y de la
 * respuesta se queda solo con porcentajes y horas (trae también el id de la cuenta, que se descarta).
 * Devuelve null si algo falla: el medidor sigue con lo del título.
 */
export function fetchCodexLimits(codex: string, env: Record<string, string>): { done: Promise<CodexUsage | null>; stop: () => void } {
  let stop = () => {};
  const done = new Promise<CodexUsage | null>((resolve) => {
    // Un `codex.cmd` de npm no se puede lanzar sin cmd.exe. La carpeta es la del usuario: ninguna de un proyecto.
    const script = /\.(cmd|bat)$/i.test(codex);
    const file = script ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'cmd.exe') : codex;
    const args = script ? ['/d', '/s', '/c', `""${codex}" app-server"`] : ['app-server'];
    const child = spawn(file, args, { cwd: homedir(), env, windowsHide: true, windowsVerbatimArguments: script, stdio: ['pipe', 'pipe', 'ignore'] });
    let buffer = '';
    let finished = false;
    const finish = (usage: CodexUsage | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      // Con cmd.exe en medio, matarlo a él dejaría vivo a codex: se cierra el árbol.
      if (script && child.pid && child.exitCode === null) {
        spawnSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe'), ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true });
      }
      child.kill();
      resolve(usage);
    };
    stop = () => finish(null);
    const timer = setTimeout(() => finish(null), TIMEOUT_MS);
    const send = (message: unknown) => child.stdin.write(`${JSON.stringify(message)}\n`);
    child.on('error', () => finish(null));
    child.on('exit', () => finish(null));
    child.stdin.on('error', () => finish(null));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      buffer += chunk;
      if (buffer.length > 1_000_000) return finish(null);
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        let message: { id?: unknown; result?: unknown };
        try {
          message = JSON.parse(line);
        } catch {
          continue;
        }
        if (message.id === 1) {
          send({ method: 'initialized' });
          send({ id: 2, method: 'account/rateLimits/read' });
        } else if (message.id === 2) {
          finish(parseRateLimits(message.result, Date.now()));
        }
      }
    });
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'hilo', version: '1' } } });
  });
  return { done, stop: () => stop() };
}
