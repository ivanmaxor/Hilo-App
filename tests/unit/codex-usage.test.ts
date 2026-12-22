import { describe, expect, it } from 'vitest';
import { mergeCodexUsage, parseCodexTitle, parseRateLimits } from '../../src/shared/codexUsage';

describe('uso de Codex en el título', () => {
  it('lee lo que queda y lo convierte en usado (título real de Codex 0.179.0)', () => {
    expect(parseCodexTitle('⠧ trabajo | 5h 27% left | weekly 37% left', 7)).toEqual({ at: 7, session: 73, week: 63 });
  });
  it('acepta una sola ventana', () => {
    expect(parseCodexTitle('trabajo | weekly 100% left', 1)).toEqual({ at: 1, week: 0 });
  });
  it('sin límites, o con porcentajes imposibles, no inventa nada', () => {
    expect(parseCodexTitle('trabajo', 1)).toBeNull();
    expect(parseCodexTitle('proyecto 5h 27% left', 1)).toBeNull();
    expect(parseCodexTitle('trabajo | 5h 270% left', 1)).toBeNull();
  });
});

describe('límites de app-server', () => {
  const window = (usedPercent: number, windowDurationMins: number, resetsAt: number) => ({ usedPercent, windowDurationMins, resetsAt });
  // Forma real de Codex 0.179.0.
  const result = { accountId: 'no-se-guarda', rateLimits: { primary: window(73, 300, 1797990311), secondary: window(63, 10080, 1798325076) } };

  it('lee porcentajes y horas, y nada más', () => {
    expect(parseRateLimits(result, 5)).toEqual({ at: 5, session: 73, sessionResetsAt: 1797990311000, week: 63, weekResetsAt: 1798325076000 });
  });
  it('una respuesta que no entiende, o con otra duración, no inventa nada', () => {
    expect(parseRateLimits(undefined, 1)).toBeNull();
    expect(parseRateLimits({ rateLimits: { primary: window(10, 43200, 1797990311) } }, 1)).toBeNull();
  });
  it('el título conserva la hora conocida mientras no haya pasado', () => {
    const prev = { at: 1, session: 70, sessionResetsAt: 100, weekResetsAt: 5 };
    expect(mergeCodexUsage(prev, { at: 10, session: 73, week: 63 })).toEqual({ at: 10, session: 73, week: 63, sessionResetsAt: 100 });
  });
});
