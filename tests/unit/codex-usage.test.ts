import { describe, expect, it } from 'vitest';
import { parseCodexTitle } from '../../src/shared/codexUsage';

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
