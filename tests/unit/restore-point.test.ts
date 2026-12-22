import { describe, expect, it } from 'vitest';
import { defaultState } from '../../src/shared/defaults';
import { restorePoint } from '../../src/shared/restorePoint';
import type { SessionRecord } from '../../src/shared/types';

describe('punto de restauración', () => {
  it('quita las sesiones de Codex y deja el original como estaba', () => {
    const state = defaultState();
    const session = (id: string, kind: SessionRecord['kind']): SessionRecord => ({ id, claudeId: id, kind, name: id, color: null, cwd: 'C:\\Users\\dev', createdAt: 1 });
    state.projects = [{ id: 'p', name: 'p', path: 'C:\\Users\\dev', color: null, collapsed: false, sessions: [session('a', 'claude'), session('b', 'codex'), session('c', 'shell')] }];
    state.settings.codexBeta = true;
    const copy = restorePoint(state);
    expect(copy.projects[0]!.sessions.map((s) => s.id)).toEqual(['a', 'c']);
    expect(copy.settings.codexBeta).toBe(false);
    expect(state.projects[0]!.sessions).toHaveLength(3);
  });

  it('Codex viene apagado', () => expect(defaultState().settings.codexBeta).toBe(false));
});
